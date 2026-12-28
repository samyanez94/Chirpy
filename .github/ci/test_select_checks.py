import subprocess
import unittest
from unittest.mock import patch

from select_checks import PLATFORMS, affected, revision_range, should_run


class SelectChecksTests(unittest.TestCase):
    def test_paths(self):
        cases = {
            "README.md": set(),
            "web/README.md": set(),
            "docs/Images/web-feed.png": set(),
            "ios/Chirpy/Feed.swift": {"ios"},
            "android/app/build.gradle.kts": {"android"},
            "web/package-lock.json": {"web"},
            "supabase/tests/feed.sql": {"supabase"},
            "supabase/scripts/test_db.sh": {"supabase"},
            "supabase/functions/feed/index.ts": PLATFORMS,
            "supabase/migrations/schema.sql": PLATFORMS,
            "supabase/assets/avatar.png": PLATFORMS,
            ".github/workflows/changes.yml": PLATFORMS,
            ".github/ci/select_checks.py": PLATFORMS,
            "new-component/config": PLATFORMS,
        }
        for platform in PLATFORMS:
            cases[f".github/workflows/{platform}.yml"] = {platform}
        for path, expected in cases.items():
            with self.subTest(path=path):
                self.assertEqual(affected(path), expected)

    def test_event_ranges(self):
        pr = {"base": {"sha": "base"}, "head": {"sha": "head"}}
        self.assertEqual(revision_range("pull_request", {"pull_request": pr}), "base...head")
        push = {"before": "old", "after": "new"}
        self.assertEqual(revision_range("push", push), "old..new")
        for event, payload in [
            ("workflow_dispatch", {}),
            ("push", {"forced": True}),
            ("push", {"created": True}),
        ]:
            self.assertTrue(should_run("ios", revision_range(event, payload)))

    @patch("select_checks.subprocess.check_output")
    def test_mixed_changes_include_both_sides_of_moves(self, diff):
        diff.return_value = b"web/file name\0ios/file name\0docs/notes.md\0"
        selected = {p for p in PLATFORMS if should_run(p, "base...head")}
        self.assertEqual(selected, {"ios", "web"})
        self.assertIn("--no-renames", diff.call_args[0][0])

    @patch("select_checks.subprocess.check_output")
    def test_unavailable_history_runs_validation(self, diff):
        diff.side_effect = subprocess.CalledProcessError(1, "git")
        with patch("sys.stderr"):
            self.assertTrue(should_run("android", "missing..head"))
