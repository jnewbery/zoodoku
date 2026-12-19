# ZooDoku

Play it at **https://jnewbery.github.io/zoodoku/**

A logic puzzle: find the hidden animals, one in each row, column and colour, with no two touching. Every puzzle has
one answer and never needs a guess. There's also a 2-player race mode for two devices on the same Wi-Fi.

Originally created by [mbrenig](https://mbrenig.github.io/).

## How it's served

The whole game is one file, `docs/index.html` (HTML, CSS and JavaScript together, with no build step).

GitHub Pages publishes the `docs/` folder of the `main` branch (Settings → Pages → Branch: `main`, folder: `/docs`).
Pushing to `main` updates the live site within a minute or two. Only files inside `docs/` are published; everything
else in the repo stays out of the site.

## Running it locally

```sh
python3 -m http.server 8000 --directory docs
```

Then open http://localhost:8000. To try 2-player, open it in two browser windows.

## 2-player relay server

`server/` holds a small Cloudflare Worker that lets 2-player games connect across networks (for example Wi-Fi to
mobile data) by handing out logins for Cloudflare's relay. It isn't part of the site. See
[server/README.md](server/README.md) for setup.

## Demo video

`video/record.sh` records a short 2-player game, both players side by side, using
[shot-scraper](https://shot-scraper.datasette.io/)'s `video` command. It needs `uv` and `ffmpeg`, and writes
`zoodoku-divorce-ad.mp4` (video files are gitignored).
