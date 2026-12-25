---
title: Movie Recommender
summary: Pick 3 to 10 films you like and get 30 suggestions, each with the reasons it was picked.
dates: Sep 2025 – Present
stack: Node.js, Express, HTML, CSS, Vercel
links:
  - label: Live demo
    href: https://movie-recommender-sigma-wine.vercel.app/
  - label: Code
    href: https://github.com/AndrewPeng138/movie_recommender
---

![Four results in the app. Interstellar scores 86% and lists shared themes: time manipulation, spacecraft and scientist.](../../assets/movie-recommender.png)

*Results for Arrival, Whiplash and Memento. Film data and posters come from TMDB. The app uses the TMDB API but is not endorsed or certified by TMDB.*

## Problem

Given a few films someone likes, find 30 more they would probably like, and show why. My first version gave each film points by hand-written rules, and it ranked badly for three reasons:

- Every film started with 60 points, so most of the score said nothing.
- Sharing a common genre like Drama counted as much as sharing a rare one like Film-Noir.
- Each film was compared only with your closest pick. With nine comedies and one horror film, horror sequels could rank as high as anything else.

In one run, 13 of the 30 results tied at 100%.

## What I built

A web app with an HTML, CSS and JavaScript front end on Vercel and a Node.js and Express API on Render. I built it with Claude Code.

- **Candidates.** The server collects films from The Movie Database's "similar" and "recommendations" lists for each pick.
- **Scoring.** Each film becomes a list of features: genres, keywords, cast, director, writers, decade and language. Rare features count more, using TF-IDF weights from 9,602 films. Each candidate is compared with all of your picks, then the score is blended with audience ratings and awards.
- **Explanations.** Each result lists the features it shares with your picks.
- **Evaluation.** A test script takes real users from the MovieLens dataset, hides some films they rated highly, and counts how many the recommender finds.
- **Tests.** Automated tests run on every pull request.

## One hard decision

I built the evaluation before I changed the scoring. Until then I had been adjusting the points by feel, with no way to tell whether a change helped. The test took work and changed nothing a user could see, but it gave every later change a number.

It also stopped me from shipping a false improvement. One idea, dividing each score by how similar a film is to films in general, looked best on the users I tuned with. It gave no gain on users the model had not seen, so I left it out.

## Result

I tuned the new scoring on one group of users, then measured it once on 300 users it had not seen.

| Measure | Old scoring | New scoring |
|---|---|---|
| Share of the 30 suggestions the user had rated highly (precision@30) | 0.0677 | 0.1000 |
| How near the top the first good one appears (mean reciprocal rank) | 0.2924 | 0.4326 |
| Users with at least one good suggestion | 198 of 300 | 225 of 300 |

Lesser-known films did not clearly improve. The change was within the margin of error.

Moving the work from the browser to the server cut a run from 30–60 seconds to 6.7 seconds with an empty cache, and 0.018 seconds with a full one. The browser now makes one request instead of about 200.

The app has reached 20+ users.

The method and full results are in the [scoring notes](https://github.com/AndrewPeng138/movie_recommender/blob/main/docs/SCORING.md).

## What I'd change

I would move to a larger ratings dataset so I could use collaborative filtering, which suggests films that the same people liked. In an earlier test with the old scoring, it raised precision@30 from 0.074 to 0.233. I left it out of the live app because the dataset I had covered only about 13% of the films people are likely to pick, and nothing released after about 2018.

That should also help with lesser-known films. The Movie Database has about half as many keywords for them, so changing the scoring alone did not fix their ranking.
