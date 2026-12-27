# Chirpy web release guide

## Hosting decision

Use a restricted preview. Everyone acts as Pip Sparrow and shares one posting quota. Protect the whole origin, including `/api`, with the host’s access controls before inviting testers. Anyone with access can delete Pip’s posts. Public image URLs remain public. A public launch needs a separate decision about access and abuse limits.

## Build and serve

Use Node.js 26 and npm on a host that can run a persistent Node process. Build from the repository checkout so Vite can bundle the shared artwork from `supabase/assets`.

```sh
cd web
npm ci
npx playwright install chromium firefox webkit --only-shell
npm run check
```

Linux runners may need `--with-deps` on the install command. The [web workflow](../.github/workflows/web.yml) runs the same checks with a test key and checks the built assets for that key. Save the successful commit and its matching production bundle for rollback.

Deploy `web/dist/`, `web/server/`, `web/shared/`, `web/package.json` and `web/package-lock.json` together. In the deployed web directory run `npm ci --omit=dev`, then `npm start`. Supply configuration through the host’s runtime environment. Exclude local environment files from the artifact.

| Setting | Runtime value |
| --- | --- |
| `CHIRPY_API_BASE_URL` | Supabase project origin over HTTPS, without a path. Use an isolated local origin for development. |
| `CHIRPY_API_KEY` | Shared demo key from the runtime secret store. Never use the service-role key. |
| `CHIRPY_WEB_ORIGIN` | Exact browser-facing origin behind a reverse proxy, such as `https://preview.example.org`. Omit the trailing slash. |
| `HOST`, `PORT` | Defaults are `127.0.0.1` and `4173`. Bind to `0.0.0.0` only inside a protected host network that requires it. |
| `CHIRPY_READ_ONLY` | Set to `true` to reject all writes. The default allows publishing, likes and deletion. |

Terminate HTTPS at the host, preserve the browser’s Origin header and forward all routes to Express, including POST and DELETE. Allow the server to handle deep links. Avoid caching HTML and API responses at the proxy. Vite’s hashed assets can be cached.

## Release checks

- [ ] Verify unauthenticated access to the preview and its API is blocked. Confirm the authenticated preview loads Home and Profile, and a hard reload of `/search?q=bagel` returns to the same results. Check the browser’s network panel for accidental API keys.
- [ ] Run the write walkthrough below on a disposable database. Keep the hosted demo out of test runs.
- [ ] With a keyboard, visit each tab, open a post, press Escape and check the original button has focus. Use Option-Tab for links on macOS if required. Open the composer, close it and verify the draft survives.
- [ ] With VoiceOver or another screen reader, navigate by headings, landmarks and buttons. Verify the author, post text, like count and pressed state are understandable. Confirm the composer announces its label, counter and validation errors. Check Cancel receives focus first in the deletion dialog and Escape returns to detail.
- [ ] On a physical phone, test portrait and landscape, dark mode, keyboard entry, scrolling and bottom navigation. Verify the keyboard does not hide Publish. On desktop check 200% zoom and reflow down to 320 CSS pixels. The automated suite covers narrow viewports, enlarged text, keyboard focus and axe checks in light and dark modes.
- [ ] Record host, commit, device, browser, assistive technology and any remaining limitations before approving release.

### Isolated write walkthrough

Use a fresh checkout with a unique Supabase project ID, unused ports and no linked project or existing env files. Follow the [local backend guide](https://github.com/samyanez94/Chirpy/wiki/Backend#run-the-backend-locally) with a throwaway API key, seeded demo user and development scenarios disabled. Point the production build only at that local API. Check the origin before writing. Do not reset a shared project.

1. Open Home in two independent browser sessions. In the first, publish a unique short text such as `Release check` plus a UUID. Wait for the composer to close and the new article to appear once.
2. Refresh Home in the second session. Find the same post and like it. Wait for the confirmed count.
3. Search the exact text in the first session. Reload the results URL, open detail and verify the like count.
4. Cancel deletion once. Then delete only the test post and verify search has no matches. Refresh the second session and confirm the post is gone.
5. Stop the temporary application and function servers. Stop only the disposable Supabase project, verifying its ID first.

## Recovery

1. To halt web writes, set `CHIRPY_READ_ONLY=true` and restart every web process. Previously loaded clients may still display controls. The adapter returns HTTP 403 with `read_only` for new writes. Verify reads still work. This switch affects only the web client.
2. If reads or routing are broken, redeploy the previously verified bundle and its matching server, shared files and lockfile. Keep the current runtime secrets and read-only setting. No native client or database rollback is required.
3. Reload Home, Profile and Search through the protected origin. Check logs using request IDs without recording keys or post bodies. Re-enable writes only after the cause is addressed and the isolated walkthrough passes. A deployment rollback cannot restore deleted posts.

## Screenshots

Desktop Home and narrow dark-mode Profile from the production build against seeded local data.

![Desktop Home showing the shared profile and timeline](Images/web-feed.png)

<img src="Images/web-profile.png" alt="Dark mode Profile with Pip Sparrow and bottom navigation" width="390" />
