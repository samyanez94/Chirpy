"""Decide whether one Chirpy workflow needs its validation jobs."""

import json
import os
import subprocess
import sys

PLATFORMS = {"android", "ios", "supabase", "web"}


def affected(path):
    if path.startswith("docs/") or path.endswith(".md") or path == "LICENSE":
        return set()
    for platform in PLATFORMS:
        if path == f".github/workflows/{platform}.yml":
            return {platform}
    if path.startswith(("supabase/tests/", "supabase/scripts/")):
        return {"supabase"}
    root = path.split("/", 1)[0]
    if root in {"android", "ios", "web"}:
        return {root}
    # Shared API, assets, CI infrastructure and unknown paths need full coverage.
    return PLATFORMS


def revision_range(event, payload):
    if event == "pull_request":
        pr = payload["pull_request"]
        return pr["base"]["sha"] + "..." + pr["head"]["sha"]
    if event == "push" and not payload.get("forced") and not payload.get("created"):
        return payload["before"] + ".." + payload["after"]
    return None


def should_run(platform, revisions):
    if not revisions or platform not in PLATFORMS:
        return True
    try:
        # Report moves as deletion + addition so both platforms are checked.
        paths = subprocess.check_output(
            ["git", "diff", "--no-renames", "--name-only", "-z", revisions, "--"]
        )
    except subprocess.CalledProcessError:
        print("::warning::Cannot compare revisions, running all checks", file=sys.stderr)
        return True
    return any(platform in affected(os.fsdecode(p)) for p in paths.split(b"\0") if p)


if __name__ == "__main__":
    with open(os.environ["GITHUB_EVENT_PATH"]) as event_file:
        revisions = revision_range(os.environ["GITHUB_EVENT_NAME"], json.load(event_file))
    run = should_run(os.environ["PLATFORM"], revisions)
    print(f"run={str(run).lower()}")
