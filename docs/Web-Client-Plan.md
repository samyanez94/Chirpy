# Chirpy web client implementation plan

Build a responsive React app in `web/` alongside `ios/`, `android/` and `supabase/`. Ship a read-only preview first, then add writes. Everyone acts as Pip Sparrow (@crumbclub). Make the shared identity and shared posting quota clear before someone publishes or deletes a post.

## Proposed architecture

- Use React, TypeScript, Vite and React Router. Keep Home at `/`, Search at `/search?q=…` and Profile at `/profile`. Use a bottom navigation bar on small screens and a side rail with a centered timeline on wide screens. Reuse the existing bird artwork and post hierarchy.
- Use TanStack Query for remote data. Key pages by feed type and exact trimmed query or profile ID. Keep drafts and dialog state local. Share a post list, post row and pagination behavior across features. Start with an accessible Load more button, then trigger it automatically near the last five posts.
- Serve the built app and a small same-origin `/api` adapter together. Run the same adapter during development. Only forward supported methods and paths to the configured Supabase Edge Functions. Inject `X-Chirpy-API-Key` on the server. Keep public image requests separate.
- The [current handler](../supabase/functions/social-feed/handler.ts) optionally returns an allowed origin but has no OPTIONS preflight branch. The adapter avoids a cross-origin browser request and keeps the shared key out of browser assets. This requires a server or function runtime. No database or native client changes are planned.
- Decide who may use the hosted demo before deployment. Default to a restricted preview. Anyone who can use the adapter can act as Pip. For public access, agree on abuse controls and shared write limits before enabling writes.
- Open details from an already loaded post and support Back to dismiss. The API has no single-post GET route. Defer shareable post permalinks, individual accounts, image uploads, offline writes and live synchronization.

## Pull requests and acceptance tests

Each row is a separately reviewable change. Include its tests in the same pull request. Keep unfinished actions hidden.

| PR | Deliverable | Acceptance test |
| --- | --- | --- |
| 1 | Scaffold the app, responsive navigation, test harness and path-filtered web CI. Document local setup and commit the lockfile. | From a clean install, lint, type-check, test and build. Open each route directly, reload and use Back at phone and desktop widths. Navigate by keyboard. |
| 2 | Connect the adapter and typed HTTP client. Start with GET /profile and GET /feed. Show Pip in the shell. | With a stub upstream, verify key injection, query encoding, error code and request ID propagation. Reject unsupported paths and methods. Missing configuration fails clearly. Check the built assets and browser requests for a sentinel key. Smoke-test against local Supabase. |
| 3 | Ship Home with author, text, optional image, relative date, like count, refresh and incremental loading. | Request 20 posts, pass the opaque cursor unchanged and deduplicate by ID. A duplicate-only page with a fresh cursor can advance. A repeated cursor stops automatic loading. Test empty feed, broken image, first-page retry and failed refresh retaining existing rows. |
| 4 | Add read-only post detail and Pip’s Profile using GET /feed with profile_id. | Verify every page retains the profile filter. Open detail from either list, dismiss with Escape or Back and restore scroll and focus. Test empty profile and a failed profile fetch. |
| 5 | Add GET /search with URL-backed query, 300 ms debounce and independent pagination. | Use fake timers. Only trimmed queries of 2–100 Unicode code points without null characters run. Finish an older request last and verify the new results remain. Preserve query case across pages. Check no matches and browser history. |
| 6 | Add POST and DELETE /posts/{id}/like. Use server-confirmed updates and coordinate pending actions by post ID. | Hold one response open and click twice from different views. Expect one request. Verify all loaded copies show the returned count, a late page cannot revert it and a failed action is retryable. Unrelated posts stay interactive. |
| 7 | Add a text composer and POST /posts. Preserve drafts on failure. | Test whitespace, null characters, emoji and 1, 300 and 301 code points after trimming. Prevent double submit and automatic retries. On 201 show the new post once on Home, refresh Profile and invalidate affected searches. On 429 retain the draft and explain the shared limit. |
| 8 | Add confirmed DELETE /posts/{id} for Pip’s posts. | Hide the action for other authors. Cancel sends no request. Handle 204 and 404 post_not_found as unavailable, remove all cached copies and close detail. Verify stale pages cannot restore the row. Other errors keep the post visible. |
| 9 | Verify release behavior and document hosting, configuration, screenshots and recovery steps. | Run the full browser suite, keyboard and screen reader walkthrough, dark mode, zoom and narrow-screen checks. On an isolated local backend, create, search, like and delete a unique post. Verify another client sees changes on refresh. Reload deep links on the preview host. |

## Test strategy and release gates

- **Every pull request** runs ESLint, TypeScript, Vitest, React Testing Library with Mock Service Worker, a production build and a Playwright smoke test. Use controlled promises for races and a fixed clock for time-dependent behavior.
- **Read-only preview after PR 5** requires Home, detail, Profile and Search to work against local Supabase. Exercise slow responses and failures with mocks. Confirm the adapter still rejects writes.
- **Write-enabled preview after PR 8** requires a restricted test environment. Exercise the adapter against a stub server for each new method, including rejected cross-origin writes. Cancel obsolete reads and guard cache updates against responses started before a confirmed change. Use a fresh isolated database for write tests so the shared demo quota and content are untouched.
- **Release after PR 9** requires Chromium, Firefox and WebKit coverage, plus a manual mobile check. Document the hosting access decision and how to disable writes or roll back the web deployment independently.
- If a future feature requires an API change, review both native clients and run relevant Deno, database, iOS and Android tests alongside web checks.

## References

[App Overview](https://github.com/samyanez94/Chirpy/wiki/App-Overview) · [Architecture](https://github.com/samyanez94/Chirpy/wiki/Architecture) · [Backend](https://github.com/samyanez94/Chirpy/wiki/Backend) · [Design Notes](https://github.com/samyanez94/Chirpy/wiki/Design-Notes) · [Development](https://github.com/samyanez94/Chirpy/wiki/Development)
