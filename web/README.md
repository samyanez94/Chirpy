# Chirpy for the web

This React and TypeScript preview includes Home, Search and Profile. It uses artwork from the repository’s `supabase/assets` directory. The shell loads the shared profile and posts through a same-origin server adapter. Home, Search and Profile share a paginated feed with refresh and automatic or manual loading. Profile shows only the shared author’s posts. Open a post from any list and use Close, Escape or browser Back to return to the same spot. Search waits 300 ms after edits, then saves the trimmed query in the URL. Use 2–100 Unicode code points. Back and Forward restore previous searches.

With Node.js 26 and npm, run from the repository root:

```sh
cd web
npm ci
cp .env.example .env.local
```

Edit `web/.env.local` and run `npm run dev`. Set `CHIRPY_API_BASE_URL` to the Supabase project origin without a path and `CHIRPY_API_KEY` to the shared demo key. For local development use the [local backend instructions](https://github.com/samyanez94/Chirpy/wiki/Backend#run-the-backend-locally) and the same key as the function server. Use HTTPS for a hosted project. Never use a service-role key or a VITE-prefixed variable. Restart the server after changing configuration. Without configuration, Home and Profile show a setup error.

Open the local URL Vite prints. Try `/`, `/search?q=bagel` and `/profile` at narrow and wide widths. Use Tab and Enter to navigate, then try Back and reload. A deployment must serve `index.html` for client routes.

## Running the built app

Run `npm run build` and then `npm start` from `web/`. The Express server defaults to `http://127.0.0.1:4173` (override with `HOST` and `PORT`). Provide the same two settings at runtime via environment variables or .env.local. Serve the app behind restricted access since anyone reaching the adapter can read posts, publish or delete Pip’s posts, and change Pip’s likes. If TLS terminates at a reverse proxy, set `CHIRPY_WEB_ORIGIN` to the exact external origin including scheme and any non-default port, without a trailing slash.

Both servers accept GET requests to `/api/profile`, `/api/feed` and `/api/search`. To smoke-test locally, open Profile, then visit `/api/feed?limit=2` and check for two posts and a cursor. Search for `bagel` and open a result.

To like or unlike a post as Pip, select the heart on a post or in its detail dialog. The count changes when the server confirms it. Both servers accept same-origin POST and DELETE requests to `/api/posts/{id}/like`. Use an isolated local backend for manual write tests.

Choose **Post** from any tab to publish a text update. The composer counts 1–300 Unicode code points after trimming and keeps the draft in memory until you publish or reload. Publishing uses same-origin `POST /api/posts` and shares Pip’s quota across devices. After an ambiguous network failure, check Home before retrying to avoid duplicates.

Open a post by the shared profile and choose **Delete post** to review the confirmation. Deleting permanently removes the post and its likes for everyone. The adapter accepts a same-origin, bodyless `DELETE /api/posts/{id}`. The backend enforces ownership. A successful deletion or `404 post_not_found` removes the post from Home, Profile and Search.

## Validation

Tests use a stub server and require no credentials.

From `web/`, install the Playwright browsers once and run the complete suite:

```sh
npx playwright install chromium firefox webkit --only-shell
npm run check
```

On Linux, add `--with-deps` to the install command if system libraries are missing.

Run `npm run format` from `web/` to apply Prettier. Use `npm run format:check` to verify formatting without editing files. CI runs this check as part of `npm run check`.

Run individual checks with `npm run lint`, `npm run typecheck` and `npm test`. Run `npm run build` before `npm run e2e` to test the latest production bundle. Playwright starts a preview on port 4173 and a stub upstream on 4174. The suite checks phone and desktop layouts in Chromium, Firefox and WebKit. Use `npm run e2e -- --project=chromium-phone` for a focused run.

See the [web release guide](../docs/Web-Release.md) for hosting, verification, screenshots and recovery.
