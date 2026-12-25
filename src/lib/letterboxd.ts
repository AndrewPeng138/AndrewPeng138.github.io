// Reads recently watched films from a public Letterboxd RSS feed at build time.

export interface WatchedFilm {
  title: string;
  year: string;
  url: string;
  watched: string; // YYYY-MM-DD
  poster?: string;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity: string) => {
    const code = entity.toLowerCase();
    if (code.startsWith('#x')) return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1)));
    return ENTITIES[code];
  });
}

export function parseFeed(xml: string): WatchedFilm[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  return items
    .map((item) => {
      const field = (tag: string) =>
        decode(item.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1].trim() ?? '');
      return {
        title: field('letterboxd:filmTitle'),
        year: field('letterboxd:filmYear'),
        url: field('link'),
        watched: field('letterboxd:watchedDate'),
        poster: item
          .match(/https:\/\/a\.ltrbxd\.com\/resized\/[^"<>\s]+-crop\.jpg[^"<>\s]*/)?.[0]
          .replace(/-0-\d+-0-\d+-crop/, '-0-300-0-450-crop'),
      };
    })
    // The feed also carries lists and undated reviews, which aren't diary entries.
    .filter(
      ({ title, url, watched }) =>
        title && url.startsWith('https://letterboxd.com/') && /^\d{4}-\d{2}-\d{2}$/.test(watched),
    )
    .sort((a, b) => b.watched.localeCompare(a.watched));
}

/** Returns an empty list if the feed can't be read, so the site still builds. */
export async function recentlyWatched(username: string, count: number): Promise<WatchedFilm[]> {
  try {
    const response = await fetch(`https://letterboxd.com/${username}/rss/`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const films = parseFeed(await response.text());
    if (films.length === 0) throw new Error('no diary entries in the feed');
    return films.slice(0, count);
  } catch (error) {
    console.warn(`Letterboxd: leaving out recently watched films (${error})`);
    return [];
  }
}
