#!/usr/bin/env python3
"""Claude Code status line.

  1   Where:  model · effort │ project on branch (state, push/pull) │ worktree
  2   Work:   pull request │ board review queue │ this session's cost, time, lines
  3-5 Gauges: session limit, weekly limit, context window (aligned bars)

Reads Claude Code's JSON on stdin. Missing fields are left out; nothing is
printed as "null". One process and one git call per redraw, because every
extra process costs a lot of time on Windows.
"""
import glob, hashlib, json, os, re, subprocess, sys, tempfile, time

GREEN, YELLOW, RED, CYAN, MAG = "\033[32m", "\033[33m", "\033[31m", "\033[36m", "\033[35m"
BOLD, DIM, RST = "\033[1m", "\033[2m", "\033[0m"
BAR = f" {DIM}│{RST} "
MID = f" {DIM}·{RST} "
NOW = int(time.time())


def label(s):
    return f"{DIM}{s}{RST}"


def join(sep, parts):
    return sep.join(p for p in parts if p)


def num(s):
    try:
        return float(s)
    except (TypeError, ValueError):
        return None


def level_color(n):
    """Green below 50, yellow 50-80, red above 80."""
    return RED if n > 80 else YELLOW if n >= 50 else GREEN


def gauge(pct):
    """12-cell bar with eighth-block precision, plus the number: ████▊░░░░░░░  42%"""
    n = min(100, max(0, int(f"{pct:.0f}")))
    eighths = (n * 12 * 8 + 50) // 100
    full, part = divmod(eighths, 8)
    fill = "█" * full + ("", "▏", "▎", "▍", "▌", "▋", "▊", "▉")[part]
    empty = "░" * (12 - full - (1 if part else 0))
    c = level_color(n)
    return f"{c}{fill}{RST}{DIM}{empty}{RST} {c}{BOLD}{n:3d}%{RST}"


def dur(s):
    """Compact duration from seconds: 3d 4h, 1h 20m, 42m"""
    s = max(0, int(s))
    d, h, m = s // 86400, s % 86400 // 3600, s % 3600 // 60
    if d:
        return f"{d}d {h}h" if h else f"{d}d"
    return f"{h}h {m:02d}m" if h else f"{m}m"


def reset_note(at):
    """'resets 17:40 (in 3h 00m)'; weekday added when it is not today."""
    if at is None:
        return ""
    t = time.localtime(at)
    same_day = time.strftime("%F", t) == time.strftime("%F", time.localtime(NOW))
    when = time.strftime("%H:%M" if same_day else "%a %H:%M", t)
    return f"resets {when} {DIM}(in {dur(at - NOW)}){RST}"


def pace(pct, reset, window, unit, unit_name):
    """Pace of a limit window, measured since it started (reset - window).
    Says whether it lasts until the reset, or when it runs out."""
    if pct is None or reset is None:
        return ""
    elapsed, left = NOW - (reset - window), reset - NOW
    if elapsed < window // 30:  # too early to judge
        return ""
    rate = pct / elapsed * unit
    if rate <= 0:
        return ""
    eta = (100 - pct) / rate * unit
    if pct < 100 and eta < left:
        return f"{RED}{BOLD}⚠ runs out in {dur(eta)}{RST} {DIM}({rate:.0f}%/{unit_name}){RST}"
    return f"{GREEN}✓ lasts{RST} {DIM}({rate:.0f}%/{unit_name}){RST}"


def tokens(t):
    return f"{t / 1000000:.1f}M" if t >= 1000000 else f"{t / 1000:.0f}k"


# ── git: one call for branch, upstream and changed files ─────────────
def git_state(path):
    try:
        r = subprocess.run(
            ["git", "--no-optional-locks", "-C", path, "status", "--porcelain=v2", "--branch"],
            capture_output=True, timeout=3,
            creationflags=0x08000000 if os.name == "nt" else 0)  # CREATE_NO_WINDOW
    except (OSError, subprocess.SubprocessError):
        return None
    if r.returncode != 0:
        return None
    head = oid = ""
    ahead = behind = changed = 0
    for line in r.stdout.decode("utf-8", "replace").splitlines():
        if line.startswith("# branch.head "):
            head = line[14:]
        elif line.startswith("# branch.oid "):
            oid = line[13:]
        elif line.startswith("# branch.ab "):
            a, b = line[12:].split()
            ahead, behind = int(a), -int(b)
        elif line and not line.startswith("#"):
            changed += 1
    branch = head if head != "(detached)" else oid[:7]
    return branch, changed, ahead, behind


# ── Board: tickets a build moved to the review column ────────────────
# Mirrors src/shared/workflow/board.ts (columnOf, isReviewColumn) of Minimap.
BOARD_TTL = 60


def review_columns(cfg):
    cols = [c.get("id") for c in cfg.get("columns", [])]
    m = cfg.get("mapping", {})
    excluded = {m.get("resolved"), cfg.get("fallback"), m.get("needs-triage"),
                m.get("needs-info"), m.get("ready-for-agent"), m.get("claimed")}
    target = cfg.get("sessionTarget") or ""
    t = cols.index(target) if target in cols else -1
    res = cols.index(m.get("resolved")) if m.get("resolved") in cols else -1
    out = set()
    for i, c in enumerate(cols):
        if c in excluded:
            continue
        if (t >= 0 and i > t) or (t < 0 and i == res - 1):
            out.add(c)
    return out, cols


def parse_ticket(path):
    try:
        with open(path, encoding="utf-8") as f:
            lines = f.read().splitlines()
    except Exception:
        return None, None
    front, body = {}, lines
    if lines and lines[0].strip() == "---":
        for i in range(1, len(lines)):
            if lines[i].strip() == "---":
                for l in lines[1:i]:
                    mm = re.match(r"^(\w+):\s*(.*)$", l)
                    if mm:
                        front[mm.group(1)] = mm.group(2).strip().strip("\"'")
                body = lines[i + 1:]
                break
    status = front.get("status")
    if status is None:
        fence = False
        for l in body:
            if l.startswith("```"):
                fence = not fence
                continue
            if fence:
                continue
            if re.match(r"^##\s+(Comments|Kommentare)\b", l):
                break
            mm = re.match(r"^\*\*Status:\*\*\s*(.*)$", l)
            if mm:
                status = mm.group(1)
                break
    word = re.match(r"^[`*_]*([\w-]+)", status or "")
    return (word.group(1).lower() if word else ""), front.get("stage")


def column_of(status, stage, cfg, cols):
    m = cfg.get("mapping", {})

    def status_col(s):
        mapped = m.get(s)
        return mapped if mapped in cols else cfg.get("fallback")

    if status == "resolved":
        return m.get("resolved")
    if status in ("needs-triage", "needs-info"):
        return status_col(status)
    if stage in cols and stage != m.get("resolved"):
        return stage
    return status_col(status)


def count_review(project):
    try:
        with open(os.path.join(project, ".minimap", "workflow.json"), encoding="utf-8") as f:
            cfg = json.load(f)
    except Exception:
        return None
    review, cols = review_columns(cfg)
    if not review:
        return None
    root = os.path.join(project, cfg.get("root", ".scratch"))
    n = 0
    for p in glob.glob(os.path.join(root, "*", "issues", "*.md")):
        status, stage = parse_ticket(p)
        # Only tickets a build moved to review (via `stage`), not tickets
        # that land there by status, such as `ready-for-human`.
        if status in ("archived", "ready-for-human") or not stage:
            continue
        if column_of(status, stage, cfg, cols) in review:
            n += 1
    return n


def board_count(project):
    """Count of tickets to review, cached for BOARD_TTL seconds; None without a board."""
    project = os.path.realpath(project)
    key = hashlib.sha1(project.encode()).hexdigest()[:12]
    uid = getattr(os, "getuid", lambda: 0)()
    cache = os.path.join(tempfile.gettempdir(), f"claude-statusline-review-{uid}-{key}")
    try:
        if time.time() - os.path.getmtime(cache) < BOARD_TTL:
            with open(cache) as f:
                s = f.read().strip()
            return int(s) if s else None
    except (OSError, ValueError):
        pass
    n = count_review(project)
    try:
        with open(cache, "w") as f:
            f.write("" if n is None else str(n))
    except OSError:
        pass
    return n


# ── Status line ──────────────────────────────────────────────────────
def render(d):
    def g(*path):
        v = d
        for k in path:
            if not isinstance(v, dict):
                return ""
            v = v.get(k)
        return "" if v is None else str(v)

    model, effort = g("model", "display_name"), g("effort", "level")
    cwd = g("workspace", "current_dir") or g("cwd")
    project = g("workspace", "project_dir")
    wt = g("worktree", "name") or g("workspace", "git_worktree")

    # Line 1: where am I
    l1 = []
    if model:
        l1.append(f"{BOLD}{CYAN}{model}{RST}" + (f" {label('effort')} {effort}" if effort else ""))
    if cwd:
        s = f"{BOLD}{os.path.basename(os.path.normpath(cwd))}{RST}"
        st = git_state(cwd)
        if st and st[0]:
            branch, changed, ahead, behind = st
            if len(branch) > 32:
                branch = branch[:31] + "…"
            state = [f"{YELLOW}{changed} uncommitted{RST}" if changed else f"{GREEN}clean{RST}"]
            if ahead:
                state.append(f"{CYAN}↑{ahead} to push{RST}")
            if behind:
                state.append(f"{MAG}↓{behind} to pull{RST}")
            s += f" {label('on')} {branch} {label('(')}{', '.join(state)}{label(')')}"
        l1.append(s)
        if wt:
            l1.append(f"{label('worktree')} {MAG}{wt}{RST}")

    # Line 2: what's going on
    l2 = []
    pr_num, pr_state = g("pr", "number"), g("pr", "review_state")
    if pr_num:
        s = f"{label('PR')} #{pr_num}"
        st = {
            "approved": f"{GREEN}✓ approved{RST}",
            "changes_requested": f"{RED}✗ changes requested{RST}",
            "review_required": f"{YELLOW}awaiting review{RST}",
            "pending": f"{YELLOW}awaiting review{RST}",
            "commented": f"{YELLOW}commented{RST}",
            "merged": f"{MAG}merged{RST}",
        }.get(pr_state.lower(), f"{YELLOW}{pr_state.replace('_', ' ')}{RST}" if pr_state else "")
        l2.append(f"{s} {st}" if st else s)
    board_dir = project or cwd
    if board_dir and os.path.isfile(os.path.join(board_dir, ".minimap", "workflow.json")):
        n = board_count(board_dir)
        if n:
            l2.append(f"{label('board')} {YELLOW}{BOLD}{n}{RST}{YELLOW} tickets to review{RST}")
        elif n == 0:
            l2.append(f"{label('board')} {GREEN}✓ nothing to review{RST}")
    cost, dur_ms = num(g("cost", "total_cost_usd")), num(g("cost", "total_duration_ms"))
    added, removed = g("cost", "total_lines_added"), g("cost", "total_lines_removed")
    sess = []
    if cost is not None:
        sess.append(f"{label('cost')} ${cost:.2f}")
    if dur_ms is not None:
        sess.append(f"{label('time')} {dur(dur_ms // 1000)}")
    if added or removed:
        sess.append(f"{label('lines')} {GREEN}+{added or 0}{RST} {RED}−{removed or 0}{RST}")
    if sess:
        l2.append(MID.join(sess))

    # Lines 3-5: gauges, aligned
    def row(name, pct, note):
        return f"{DIM}{name:<15}{RST}{gauge(pct)}  {note}"

    gauges = []
    for name, key, window, unit, unit_name in (("Session limit", "five_hour", 18000, 3600, "h"),
                                                ("Weekly limit", "seven_day", 604800, 86400, "day")):
        pct = num(g("rate_limits", key, "used_percentage"))
        if pct is None:
            continue
        reset = num(g("rate_limits", key, "resets_at"))
        reset = None if reset is None else int(reset)
        gauges.append(row(name, pct, join(MID, [reset_note(reset), pace(pct, reset, window, unit, unit_name)])))
    ctx = num(g("context_window", "used_percentage"))
    if ctx is not None:
        n = int(f"{ctx:.0f}")
        size = num(g("context_window", "context_window_size"))
        if size:
            note = f"{tokens(int(size) * n // 100)} of {tokens(int(size))} tokens"
        else:
            note = f"{DIM}of the window used{RST}"
        if n > 80:
            note += f"{MID}{RED}{BOLD}nearly full{RST} {DIM}– try /compact{RST}"
        gauges.append(row("Context", ctx, note))

    return "\n".join(filter(None, [join(BAR, l1), join(BAR, l2)] + gauges))


def main():
    try:
        # utf-8-sig: a PowerShell pipe puts a byte order mark first.
        d = json.loads(sys.stdin.buffer.read().decode("utf-8-sig", "replace"))
    except Exception:
        d = {}
    if not isinstance(d, dict):
        d = {}
    try:
        out = render(d)
    except Exception:
        return
    # Bytes, not text: the Windows console encoding cannot print the bars.
    sys.stdout.buffer.write(out.encode("utf-8"))


if __name__ == "__main__":
    main()
