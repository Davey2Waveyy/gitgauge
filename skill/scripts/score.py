#!/usr/bin/env python3
"""
GitGauge scoring script — mirrors the Chrome extension algorithm exactly.
Usage: python score.py <owner/repo> [--token YOUR_GITHUB_TOKEN]
"""

import sys
import json
import urllib.request
import urllib.error
import argparse

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")


# --- Piecewise linear interpolation ---

def interpolate(value, breakpoints):
    """Interpolate a score from a sorted list of (threshold, score) pairs."""
    if value <= breakpoints[0][0]:
        return breakpoints[0][1]
    if value >= breakpoints[-1][0]:
        return breakpoints[-1][1]
    for i in range(len(breakpoints) - 1):
        x0, y0 = breakpoints[i]
        x1, y1 = breakpoints[i + 1]
        if x0 <= value <= x1:
            t = (value - x0) / (x1 - x0)
            return y0 + t * (y1 - y0)
    return breakpoints[-1][1]


# --- Sub-score calculators ---

FORK_BREAKPOINTS = [
    (0.00, 1.0),
    (0.02, 1.5),
    (0.05, 2.5),
    (0.10, 4.0),
    (0.20, 5.0),
]

WATCHER_BREAKPOINTS = [
    (0.000, 1.0),
    (0.001, 2.0),
    (0.005, 3.5),
    (0.015, 5.0),
]

ISSUE_BREAKPOINTS = [
    (0.0005, 2.5),
    (0.002,  3.5),
    (0.005,  4.5),
    (0.010,  5.0),
]


def fork_score(forks, stars):
    ratio = forks / stars
    return interpolate(ratio, FORK_BREAKPOINTS)


def watcher_score(watchers, stars):
    ratio = watchers / stars
    return interpolate(ratio, WATCHER_BREAKPOINTS)


def issue_score(issues, stars):
    if issues == 0:
        return 1.5 if stars >= 1000 else 2.5
    ratio = issues / stars
    return interpolate(ratio, ISSUE_BREAKPOINTS)


# --- Label lookup ---

def label(score):
    if score < 1.5:
        return "Likely Fake"
    elif score < 2.5:
        return "Suspicious"
    elif score < 3.5:
        return "Mixed Signals"
    elif score < 4.5:
        return "Likely Authentic"
    else:
        return "Highly Authentic"


# --- Main scoring logic ---

def compute_score(data):
    stars = data.get("stargazers_count", 0)
    forks = data.get("forks_count", 0)
    issues = data.get("open_issues_count", 0)
    watchers = data.get("subscribers_count", 0)  # true watchers, not stars

    if stars < 50:
        return None  # unscoreable — insufficient signal

    fS = fork_score(forks, stars)
    iS = issue_score(issues, stars)

    has_watchers = watchers > 0
    if has_watchers:
        wS = watcher_score(watchers, stars)
        raw = (fS * 0.35) + (wS * 0.35) + (iS * 0.30)
    else:
        raw = (fS * 0.55) + (iS * 0.45)

    final = round(max(1.0, min(5.0, raw)), 1)

    result = {
        "score": final,
        "label": label(final),
        "stars": stars,
        "forks": forks,
        "watchers": watchers,
        "open_issues": issues,
        "fork_ratio": round(forks / stars, 4),
        "watcher_ratio": round(watchers / stars, 4) if stars else 0,
        "issue_ratio": round(issues / stars, 4) if stars else 0,
        "sub_scores": {
            "fork_score": round(fS, 2),
            "issue_score": round(iS, 2),
            "watcher_score": round(wS, 2) if has_watchers else None,
        },
        "scoreable": True,
    }

    # Edge case flags
    flags = []
    if data.get("archived"):
        flags.append("archived")
    if data.get("fork"):
        flags.append("is_fork")
    if stars < 100:
        flags.append("low_stars")
    days_old = None
    created = data.get("created_at", "")
    if created:
        from datetime import datetime, timezone
        created_dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
        days_old = (datetime.now(timezone.utc) - created_dt).days
        if days_old < 30:
            flags.append("new_repo")

    if flags:
        result["flags"] = flags

    result["meta"] = {
        "description": data.get("description", ""),
        "language": data.get("language", ""),
        "topics": data.get("topics", []),
        "is_fork": data.get("fork", False),
        "archived": data.get("archived", False),
        "days_old": days_old,
    }

    return result


# --- GitHub API fetch ---

def fetch_repo(owner_repo, token=None):
    url = f"https://api.github.com/repos/{owner_repo}"
    req = urllib.request.Request(url)
    req.add_header("Accept", "application/vnd.github.v3+json")
    req.add_header("User-Agent", "GitGauge-Skill/1.0")
    if token:
        req.add_header("Authorization", f"token {token}")

    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return {"error": "not_found", "message": "Repo not found or is private."}
        elif e.code == 403:
            remaining = e.headers.get("X-RateLimit-Remaining", "unknown")
            if remaining == "0":
                return {"error": "rate_limited", "message": "GitHub API rate limit hit. Add a personal access token with --token to continue."}
            return {"error": "forbidden", "message": str(e)}
        elif e.code == 401:
            return {"error": "bad_token", "message": "GitHub token is invalid or expired."}
        else:
            return {"error": "http_error", "message": f"HTTP {e.code}"}
    except Exception as e:
        return {"error": "network_error", "message": str(e)}


# --- Entry point ---

def main():
    parser = argparse.ArgumentParser(description="GitGauge repo scorer")
    parser.add_argument("repo", help="owner/repo (e.g. torvalds/linux)")
    parser.add_argument("--token", help="GitHub personal access token", default=None)
    parser.add_argument("--json", action="store_true", help="Output raw JSON")
    args = parser.parse_args()

    owner_repo = args.repo.strip().strip("/")
    # Accept full URLs too
    if "github.com/" in owner_repo:
        owner_repo = owner_repo.split("github.com/")[-1].rstrip("/")

    data = fetch_repo(owner_repo, token=args.token)

    if "error" in data:
        if args.json:
            print(json.dumps(data))
        else:
            err = data["error"]
            msg = data["message"]
            if err == "not_found":
                print(f"GitGauge: ❌ Repo not found or private — {owner_repo}")
            elif err == "rate_limited":
                print(f"GitGauge: ⚠️  Rate limited. Set GITHUB_TOKEN or pass --token.")
            else:
                print(f"GitGauge: ❌ Error — {msg}")
        sys.exit(1)

    result = compute_score(data)

    if result is None:
        if args.json:
            print(json.dumps({"scoreable": False, "stars": data.get("stargazers_count", 0),
                               "reason": "fewer_than_50_stars"}))
        else:
            stars = data.get("stargazers_count", 0)
            print(f"GitGauge: ⚪ Unscoreable — only {stars} stars (minimum 50 required for reliable signal)")
        sys.exit(0)

    if args.json:
        print(json.dumps(result, indent=2))
        return

    # Human-readable output
    score = result["score"]
    lbl = result["label"]
    flags = result.get("flags", [])

    # Emoji by label
    emoji = {"Likely Fake": "🔴", "Suspicious": "🟠", "Mixed Signals": "🟡",
             "Likely Authentic": "🟢", "Highly Authentic": "✅"}.get(lbl, "⚪")

    print(f"\nGitGauge: {emoji} {score}/5.0 — {lbl}")
    print(f"  ⭐ {result['stars']:,} stars  🍴 {result['forks']:,} forks  "
          f"👁 {result['watchers']:,} watchers  🐛 {result['open_issues']:,} issues")
    print(f"  Fork ratio: {result['fork_ratio']:.1%}  "
          f"Watcher ratio: {result['watcher_ratio']:.1%}  "
          f"Issue ratio: {result['issue_ratio']:.1%}")

    ss = result["sub_scores"]
    watcher_part = f"  Watcher: {ss['watcher_score']}" if ss["watcher_score"] is not None else "  Watchers: N/A (omitted)"
    print(f"  Sub-scores → Fork: {ss['fork_score']}  Issue: {ss['issue_score']}{watcher_part}")

    if flags:
        flag_msgs = {
            "archived": "⚠️  Repo is archived",
            "is_fork": "⚠️  This is a fork — metrics may not reflect original activity",
            "low_stars": "⚠️  Under 100 stars — signal may be weak",
            "new_repo": "⚠️  Repo is under 30 days old — insufficient history",
        }
        for f in flags:
            if f in flag_msgs:
                print(f"  {flag_msgs[f]}")

    meta = result["meta"]
    if meta["description"]:
        print(f"  📝 {meta['description'][:100]}")
    if meta["language"]:
        print(f"  💻 {meta['language']}")


if __name__ == "__main__":
    main()
