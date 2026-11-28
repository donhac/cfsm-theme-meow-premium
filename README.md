# CF-Server-Monitor Theme: Meow Light & Premium Black-Gold

Dual-style third-party frontend theme for [CF-Server-Monitor](https://github.com/huilang-me/CF-Server-Monitor), combining **Meow · 浅色** (warm cream canvas, rounded borderless white cards, rose-magenta accents, segmented latency heat strips) and **Premium · 黑金** (obsidian dark canvas, hairline gold frames, brushed-gold gradient meters, interactive 3D wireframe globe, live bandwidth hotspots).

## Features

- One-click switching between **Meow · 浅色** and **Premium · 黑金**, plus Card / Compact / Table layouts and `B/s` / `bps` unit toggle
- Logged-in admins can persist site-wide default style & layout via `POST /api/theme_options`
- Strictly compliant with CF-Server-Monitor D1 quota rules:
  - Single `/api/config` and `/api/servers` fetch on load — zero REST polling
  - Real-time updates via `wss /api/ws` with 1-second throttled batch rendering
  - Automatic WebSocket pause on tab hide (`visibilitychange`) and `frontend_ws_timeout_minutes` handling
  - Single-server detail page (`/#/server/:id`) using `/api/server`, `/api/history/all`, and `wss /api/ws?subscribe=<id>`
- Full support for Public/Private sites and global Turnstile verification

## Usage in CF-Server-Monitor

1. Open your CF-Server-Monitor Admin Panel (`/admin#/admin`) → **Appearance / Theme**.
2. Set the custom theme GitHub tree URL to this repository's `dist` branch:
   ```text
   https://github.com/donhac/cfsm-theme-meow-premium/tree/dist
   ```
3. Preview and save.

## GitHub Pages / Actions Setup

- In repository **Settings → Actions → General**, enable **Read and write permissions** (`contents: write`).
- Push to `main` or manually run `Build and Publish Theme to dist` to update the `dist` branch (commit history preserved without force push).
- For standalone GitHub Pages hosting, configure Secrets (`API_BASE`, `TITLE`, `BACKGROUND_IMAGE`, `CSP_API`, `CSP_STATIC`), set Pages source to the `dist` branch, and add your Pages origin to your Worker's `CORS_ALLOWED_ORIGINS`.

## License

MIT
