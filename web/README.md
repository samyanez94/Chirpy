# Chirpy for the web

This React and TypeScript preview includes Home, Search and Profile. It uses artwork from the repository’s `supabase/assets` directory. The pages are static and require no API key or running backend.

With Node.js 26 and npm, run from the repository root:

```sh
cd web
npm ci
npm run dev
```

Open the local URL Vite prints. Try `/`, `/search?q=bagel` and `/profile` at narrow and wide widths. Use Tab and Enter to navigate, then try Back and reload. A deployment must serve `index.html` for client routes.

## Validation

From `web/`, install Chromium once and run the complete suite:

```sh
npx playwright install chromium --only-shell
npm run check
```

On Linux, add `--with-deps` to the install command if system libraries are missing.

Run individual checks with `npm run lint`, `npm run typecheck` and `npm test`. Run `npm run build` before `npm run e2e` to test the latest production bundle. Playwright starts a preview on port 4173 and checks phone and desktop layouts in Chromium.
