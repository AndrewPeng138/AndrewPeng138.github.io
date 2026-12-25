// Adds up this year's running distance from the Garmin Connect Personal API at build time.
// The key can read all of the account's health data, so only the total ever leaves this file.

const API = 'https://personal.connectapi.garmin.com';
const PAGE_SIZE = 100;
const MAX_PAGES = 20;
const METERS_PER_MILE = 1609.344;
const RETRY_DELAYS = [3_000, 15_000, 30_000]; // milliseconds

interface Activity {
  activityId: number;
  distance?: number | null; // meters
  startTimeLocal?: string;
}

async function request(path: string, authorization: string, method = 'GET'): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let problem: string;
    try {
      const response = await fetch(API + path, {
        method,
        headers: { Authorization: authorization },
        signal: AbortSignal.timeout(20_000),
      });
      if (response.ok) return response;
      problem = `HTTP ${response.status}`;
      // A bad key or request won't fix itself, so only retry when Garmin is busy or down.
      if (response.status < 500 && response.status !== 429) attempt = RETRY_DELAYS.length;
    } catch (error) {
      problem = String(error);
    }
    if (attempt >= RETRY_DELAYS.length) throw new Error(`${problem} from ${path.split('?')[0]}`);
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS[attempt]));
  }
}

async function runsIn(year: string, apiKey: string): Promise<Activity[]> {
  const tokenPath = '/personalapitoken-service/personal-api/personal-api-key/token';
  const token = (await (await request(tokenPath, `ApiKey ${apiKey}`, 'POST')).text()).trim();

  // Keyed by ID so a run uploaded between pages can't be counted twice.
  const runs = new Map<number, Activity>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({
      activityType: 'running',
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      start: String(page * PAGE_SIZE),
      limit: String(PAGE_SIZE),
    });
    const path = `/activitylist-service/activities/search/activities?${query}`;
    const batch: unknown = await (await request(path, `Bearer ${token}`)).json();
    if (!Array.isArray(batch)) throw new Error('unexpected activity list format');
    for (const run of batch as Activity[]) runs.set(run.activityId, run);
    if (batch.length < PAGE_SIZE) return [...runs.values()];
  }
  throw new Error('too many activities to add up');
}

/** Returns null if there's no key or no usable data, so the site still builds. */
export async function milesThisYear(
  apiKey: string | undefined,
  now = new Date(),
): Promise<{ year: string; miles: number } | null> {
  if (!apiKey) {
    console.warn('Garmin: no key set, leaving out miles');
    return null;
  }
  try {
    const year = now.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'America/Denver' });
    const runs = (await runsIn(year, apiKey)).filter((run) => run.startTimeLocal?.startsWith(year));
    const meters = runs.reduce((sum, run) => sum + (run.distance ?? 0), 0);
    const miles = Math.floor(meters / METERS_PER_MILE);
    if (!(miles > 0)) throw new Error(`no distance found in ${runs.length} runs`);
    return { year, miles };
  } catch (error) {
    console.warn(`Garmin: leaving out miles (${error})`);
    return null;
  }
}
