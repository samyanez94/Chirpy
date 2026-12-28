# Selective CI

Each workflow starts a small Linux job to decide whether to run its validation jobs.
Keep the triggers unfiltered. GitHub [accepts skipped jobs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-jobs-with-conditions)
for required checks, but a skipped workflow can leave a required check pending.

| Changed files | Validation |
| --- | --- |
| Markdown, `docs/`, or `LICENSE` only | No platform builds |
| `android/`, `ios/`, or `web/` | The matching platform, including both Android jobs for Android changes |
| A platform's workflow | That platform |
| `supabase/scripts/` or `supabase/tests/` | Supabase |
| Other backend files, shared assets, selector code, or unknown paths | All platforms |

Mixed changes combine their checks. A move counts as deleting the old path and adding the new one.
Pull requests compare against the merge base. Pushes to main compare before and after the push.
Manual runs always validate the selected workflow. If detection fails, validation still runs
unless the workflow was canceled.

Keep the protected job names stable: `Android validation`, `Android UI tests`, `iOS validation`
and `Supabase validation`. Run `python3 -B -m unittest discover -s .github/ci` from the root
to test the rules. The selector runs these tests in CI too.
