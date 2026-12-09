#!/usr/bin/env python3
"""Claude Code status line.

  1   Where:  model · effort │ session │ project on branch (state) │ worktree │ PR
  2   Work:   limits and context in short │ prompt cache │ board │ cost · time · lines
  3-  Gauges: a full row for each limit or the context only when it needs attention

Reads Claude Code's JSON on stdin; fields it does not send are left out.
Colour means state only: green fine, yellow needs you soon, red now, and
every colour comes with a word or a number. Lines fit $COLUMNS by leaving
out the least important items first.

One Python process and at most one git call per redraw (cached for a few
seconds per session), because every extra process costs a lot on Windows.
`statusline.py --demo` prints sample states without reading stdin.
"""
import glob, hashlib, json, os, re, subprocess, sys, tempfile, time, unicodedata

GREEN, YELLOW, RED = "\033[32m", "\033[33m", "\033[31m"
BOLD, DIM, RST = "\033[1m", "\033[2m", "\033[0m"
BAR = f" {DIM}│{RST} "
MID = f" {DIM}·{RST} "
NOW = int(time.time())
TMP = tempfile.gettempdir()
UID = getattr(os, "getuid", lambda: 0)()
GIT_TTL = 5
BOARD_TTL = 60
GAUGE_AT = 50       # a limit gets its own row from this percentage
CONTEXT_AT = 70     # the context window gets its own row from this percentage
CACHE_COOLING = 60  # seconds before a warm prompt cache expires: say so


# ── Helpers ──────────────────────────────────────────────────────────
def label(s):
    return f"{DIM}{s}{RST}"


def join(sep, parts):
    return sep.join(p for p in parts if p)


def num(v):
    if isinstance(v, bool):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def pct_int(p):
    return min(100, max(0, int(f"{p:.0f}")))


def level_color(n):
    """Green below 50, yellow 50-80, red above 80."""
    return RED if n > 80 else YELLOW if n >= 50 else GREEN


def epoch(v):
    """Epoch seconds from seconds or milliseconds; None if missing."""
    t = num(v)
    if t is None:
        return None
    return int(t / 1000) if t > 1e11 else int(t)


def dur(s):
    """Compact duration from seconds: 3d 4h, 1h 20m, 42m, 30s"""
    s = max(0, int(s))
    d, h, m = s // 86400, s % 86400 // 3600, s % 3600 // 60
    if d:
        return f"{d}d {h}h" if h else f"{d}d"
    if h:
        return f"{h}h {m:02d}m"
    return f"{m}m" if m else f"{s}s"


def clock(at, weekday_only=False):
    """17:40 today, otherwise Sat 09:00 (or just Sat)."""
    t = time.localtime(at)
    if time.strftime("%F", t) == time.strftime("%F", time.localtime(NOW)):
        return time.strftime("%H:%M", t)
    return time.strftime("%a" if weekday_only else "%a %H:%M", t)


def gauge(p):
    """12-cell bar with eighth-block precision, plus the number: ████▊░░░░░░░  42%"""
    n = pct_int(p)
    eighths = (n * 12 * 8 + 50) // 100
    full, part = divmod(eighths, 8)
    fill = "█" * full + ("", "▏", "▎", "▍", "▌", "▋", "▊", "▉")[part]
    empty = "░" * (12 - full - (1 if part else 0))
    c = level_color(n)
    return f"{c}{fill}{RST}{DIM}{empty}{RST} {c}{n:3d}%{RST}"


def tokens(t):
    return f"{t / 1000000:.1f}M" if t >= 1000000 else f"{t / 1000:.0f}k"


def link(url, text):
    """OSC 8 hyperlink; terminals without support show the text."""
    return f"\033]8;;{url}\a{text}\033]8;;\a" if url else text


# ── Width ────────────────────────────────────────────────────────────
ESC_RE = re.compile(r"\033\[[0-9;]*m|\033\]8;;[^\a\033]*(?:\a|\033\\)")


def width(s):
    return sum(2 if unicodedata.east_asian_width(ch) in "WF" else 1 for ch in ESC_RE.sub("", s))


def cut(s, n):
    """Cut s to n visible columns, ending in … and closing colour and link."""
    if width(s) <= n:
        return s
    out, w, i = [], 0, 0
    while i < len(s):
        m = ESC_RE.match(s, i)
        if m:
            out.append(m.group())
            i = m.end()
            continue
        cw = 2 if unicodedata.east_asian_width(s[i]) in "WF" else 1
        if w + cw > n - 1:
            break
        out.append(s[i])
        w += cw
        i += 1
    text = "".join(out)
    # Close a link only when the cut text opened one and did not close it.
    opened = text.count("\033]8;;") % 2 == 1
    return text + f"…{RST}" + ("\033]8;;\a" if opened else "")


TAIL = 3  # items from this priority on are session details, joined by · not │


def fit(items, cols, tail_from=99):
    """items: (priority, text) in display order; 0 is never left out.
    Leaves out the highest priority number first until the line fits.
    Groups are separated by │, the session details at the end by ·."""
    items = [it for it in items if it[1]]
    while True:
        head = [t for p, t in items if p < tail_from]
        tail = join(MID, [t for p, t in items if p >= tail_from])
        line = join(BAR, head + [tail])
        droppable = [it for it in items if it[0] > 0]
        if width(line) <= cols or not droppable:
            return cut(line, cols)
        items.remove(max(droppable, key=lambda it: it[0]))


# ── Small caches in the temp folder ──────────────────────────────────
def cache_path(kind, *parts):
    key = hashlib.sha1("\0".join(parts).encode()).hexdigest()[:12]
    return os.path.join(TMP, f"claude-statusline-{kind}-{UID}-{key}")


def cache_read(path, ttl):
    try:
        if ttl is None or time.time() - os.path.getmtime(path) < ttl:
            with open(path, encoding="utf-8") as f:
                return f.read()
    except OSError:
        pass
    return None


def cache_write(path, text):
    try:
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
    except OSError:
        pass


# ── git: one call for branch, upstream and changed files ─────────────
def git_state(path, session):
    cache = cache_path("git", session, path) if session else None
    if cache:
        hit = cache_read(cache, GIT_TTL)
        if hit:
            try:
                return tuple(json.loads(hit)) or None
            except ValueError:
                pass
    state = None
    try:
        r = subprocess.run(
            ["git", "--no-optional-locks", "-C", path, "status", "--porcelain=v2", "--branch"],
            capture_output=True, timeout=3,
            creationflags=0x08000000 if os.name == "nt" else 0)  # CREATE_NO_WINDOW
        if r.returncode == 0:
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
            state = (branch, changed, ahead, behind) if branch else None
    except (OSError, subprocess.SubprocessError, ValueError):
        pass
    if cache:
        cache_write(cache, json.dumps(state or []))
    return state


# ── Board: tickets a build moved to the review column ────────────────
# Mirrors src/shared/workflow/board.ts (columnOf, isReviewColumn) of Minimap.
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


def board_count(project, session):
    """(count, new since this session started), or None without a board.
    The count is cached for BOARD_TTL seconds; the session's baseline is the
    lowest count it has seen, so reviewed tickets lower it."""
    project = os.path.realpath(project)
    cache = cache_path("review", project)
    hit = cache_read(cache, BOARD_TTL)
    if hit is not None:
        n = int(hit) if hit.strip().isdigit() else None
    else:
        n = count_review(project)
        cache_write(cache, "" if n is None else str(n))
    if n is None:
        return None
    new = 0
    if session:
        base_file = cache_path("board-base", project, session)
        base = cache_read(base_file, None)
        if base is None or not base.strip().isdigit() or n < int(base):
            cache_write(base_file, str(n))
        else:
            new = n - int(base)
    return n, new


# ── Limits ───────────────────────────────────────────────────────────
def forecast(p, reset, window):
    """Usage rate per second and seconds until 100 %, from the window's start.
    None while it is too early to judge (a tenth of the window, unless 10 %
    are used already); eta None when the limit lasts until the reset."""
    if reset is None:
        return None
    elapsed, left = NOW - (reset - window), reset - NOW
    if elapsed <= 0 or (elapsed < window / 10 and p < 10):
        return None
    rate = p / elapsed
    if rate <= 0:
        return None
    eta = (100 - p) / rate
    return rate, (eta if p < 100 and eta < left else None)


class Limit:
    def __init__(self, name, short, p, reset, window, unit, unit_name, extra=""):
        self.name, self.short, self.p, self.reset = name, short, p, reset
        self.unit, self.unit_name, self.extra = unit, unit_name, extra
        self.fc = forecast(p, reset, window)
        self.runs_out = bool(self.fc and self.fc[1] is not None)

    @property
    def expanded(self):
        return self.p >= GAUGE_AT or self.runs_out

    def pace(self, with_rate):
        if not self.fc:
            return ""
        rate, eta = self.fc
        r = f" {DIM}at {rate * self.unit:.0f}%/{self.unit_name}{RST}" if with_rate else ""
        if eta is None:
            return f"{GREEN}lasts{RST}{r}"
        if eta < 1800 or self.p > 80:
            return f"{RED}{BOLD}runs out in {dur(eta)}{RST}{r}"
        return f"{YELLOW}runs out in {dur(eta)}{RST}{r}"

    def row_notes(self):
        """From richest to sparsest; the forecast is the last thing to go."""
        long = f"resets {clock(self.reset)} {DIM}(in {dur(self.reset - NOW)}){RST}" if self.reset else ""
        short = f"resets {clock(self.reset)}" if self.reset else ""
        return [join(MID, [self.extra, long, self.pace(True)]),
                join(MID, [short, self.pace(False)]),
                self.pace(False) if self.runs_out else short]

    def summary(self):
        n = pct_int(self.p)
        until = f" {label('until')} {clock(self.reset, self.unit == 86400)}" if self.reset else ""
        return f"{label(self.short)} {level_color(n)}{n}%{RST}{until}"


# ── Status line ──────────────────────────────────────────────────────
def render(d, cols):
    def g(*path):
        v = d
        for k in path:
            if not isinstance(v, dict):
                return None
            v = v.get(k)
        return v

    def s(*path):
        v = g(*path)
        return "" if v is None or isinstance(v, (dict, list)) else str(v)

    session = s("session_id")
    cwd = s("workspace", "current_dir") or s("cwd")
    project = s("workspace", "project_dir")

    # Line 1: where am I
    l1 = []
    model = s("model", "display_name")
    if model:
        bits = [f"{BOLD}{model}{RST}", s("effort", "level")]
        if g("fast_mode") is True:
            bits.append("fast")
        if g("thinking", "enabled") is False:
            bits.append("no thinking")
        l1.append((0, join(MID, bits)))
    vim = s("vim", "mode")
    if vim:
        l1.append((2, f"{BOLD}{vim}{RST}"))
    name = s("session_name")
    agent = s("agent", "name")
    if name or agent:
        who = join(MID, [cut(name, 28), f"{label('agent')} {agent}" if agent else ""])
        l1.append((5, who))
    if cwd:
        where = f"{BOLD}{os.path.basename(os.path.normpath(cwd))}{RST}"
        st = git_state(cwd, session)
        if st:
            branch, changed, ahead, behind = st
            branch = cut(branch, max(16, min(48, cols // 4)))
            state = [f"{changed} uncommitted" if changed else f"{GREEN}clean{RST}"]
            if ahead:
                state.append(f"↑{ahead} to push")
            if behind:
                state.append(f"{YELLOW}↓{behind} to pull{RST}")
            where += f" {label('on')} {branch} {label('(')}{', '.join(state)}{label(')')}"
        l1.append((0, where))
        wt = s("worktree", "name") or s("workspace", "git_worktree")
        if wt:
            l1.append((4, f"{label('worktree')} {wt}"))
    pr_num = s("pr", "number")
    if pr_num:
        is_mr = s("pr", "kind") == "mr"
        tag = link(s("pr", "url"), f"{'MR !' if is_mr else 'PR #'}{pr_num}")
        state = {
            "approved": f"{GREEN}✓ approved{RST}",
            "changes_requested": f"{YELLOW}✗ changes requested{RST}",
            "pending": "awaiting review",
            "draft": f"{DIM}draft{RST}",
        }.get(s("pr", "review_state").lower(), s("pr", "review_state").replace("_", " "))
        l1.append((1, join(" ", [tag, state])))

    # Limits and context: short on line 2, a full row when they need attention
    limits = []
    for key, nm, short, window, unit, unit_name in (
            ("five_hour", "Session limit", "session", 18000, 3600, "h"),
            ("seven_day", "Weekly limit", "week", 604800, 86400, "day")):
        p = num(g("rate_limits", key, "used_percentage"))
        if p is not None:
            limits.append(Limit(nm, short, p, epoch(g("rate_limits", key, "resets_at")), window, unit, unit_name))
    p = num(g("rate_limits", "spend_limit", "used_percentage"))
    if p is not None:
        period = s("rate_limits", "spend_limit", "period")
        window = {"daily": 86400, "weekly": 604800}.get(period, 2592000)
        used, limit = num(g("rate_limits", "spend_limit", "used_usd")), num(g("rate_limits", "spend_limit", "limit_usd"))
        extra = f"${used:.2f} of ${limit:.2f}" + (f" {period}" if period else "") if used is not None and limit is not None else ""
        limits.append(Limit("Spend limit", "spend", p, epoch(g("rate_limits", "spend_limit", "resets_at")),
                            window, 3600 if window == 86400 else 86400, "h" if window == 86400 else "day", extra))

    ctx = num(g("context_window", "used_percentage"))
    cu = g("context_window", "current_usage")
    ctx_tokens = None
    if isinstance(cu, dict):
        ctx_tokens = sum(int(num(cu.get(k)) or 0) for k in
                         ("input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens")) or None

    # Line 2: what's going on
    l2 = []
    short = []
    if ctx is not None and ctx < CONTEXT_AT:
        n = pct_int(ctx)
        short.append(f"{label('context')} {level_color(n)}{n}%{RST}")
    short += [lim.summary() for lim in limits if not lim.expanded]
    if short:
        l2.append((0, join(MID, short)))

    pc = g("prompt_cache")
    if isinstance(pc, dict):
        exp = epoch(pc.get("expires_at"))
        if pc.get("warm") is True:
            left = exp - NOW if exp else None
            if left is not None and left <= CACHE_COOLING:
                l2.append((2, f"{label('cache')} {YELLOW}cools in {dur(left)}{RST}"))
            else:
                l2.append((2, f"{label('cache')} {GREEN}warm{RST}" + (f" {DIM}{dur(left)} left{RST}" if left else "")))
        elif pc.get("caching_observed") is True:
            l2.append((2, f"{label('cache')} cold"))

    board_dir = project or cwd
    if board_dir and os.path.isfile(os.path.join(board_dir, ".minimap", "workflow.json")):
        b = board_count(board_dir, session)
        if b:
            n, new = b
            if n == 0:
                l2.append((1, f"{label('board')} {GREEN}✓ nothing to review{RST}"))
            else:
                more = f" {YELLOW}+{new} new{RST}" if new else ""
                l2.append((1, f"{label('board')} {n} to review{more}"))

    cost, dur_ms = num(g("cost", "total_cost_usd")), num(g("cost", "total_duration_ms"))
    added, removed = s("cost", "total_lines_added"), s("cost", "total_lines_removed")
    if cost is not None:
        l2.append((3, f"${cost:.2f}"))
    if added or removed:
        l2.append((4, f"+{added or 0} −{removed or 0}"))
    if dur_ms is not None:
        l2.append((5, dur(dur_ms // 1000)))

    # Gauge rows
    def row(nm, p, notes):
        """Label, bar and the richest note that fits."""
        start = f"{DIM}{nm:<15}{RST}{gauge(p)}  "
        room = cols - width(start)
        note = next((n for n in notes if width(n) <= room), notes[-1])
        return cut((start + note).rstrip(), cols)

    rows = [row(lim.name, lim.p, lim.row_notes()) for lim in limits if lim.expanded]
    if ctx is not None and ctx >= CONTEXT_AT:
        used = f"{tokens(ctx_tokens)} tokens" if ctx_tokens else ""
        full = f"{RED}{BOLD}nearly full{RST}" if ctx > 80 else ""
        rows.append(row("Context", ctx, [
            join(MID, [used, f"{DIM}auto-compact at 100%{RST}",
                       f"{full} {DIM}– try /compact{RST}" if full else ""]),
            join(MID, [used, f"{full} {DIM}– /compact{RST}" if full else ""]),
            full or used]))

    return "\n".join(filter(None, [fit(l1, cols), fit(l2, cols, TAIL)] + rows))


def columns():
    try:
        c = int(os.environ.get("COLUMNS", ""))
    except ValueError:
        return 1000
    return max(20, c - 4)  # Claude Code asks for 4 columns of room


# ── Demo ─────────────────────────────────────────────────────────────
def demo():
    here = os.path.dirname(os.path.abspath(__file__))
    base = {
        "session_id": "demo", "model": {"display_name": "Opus 5.5"}, "effort": {"level": "high"},
        "workspace": {"current_dir": here},
        "cost": {"total_cost_usd": 1.23, "total_duration_ms": 2700000,
                 "total_lines_added": 120, "total_lines_removed": 30},
        "pr": {"number": 42, "review_state": "approved", "url": "https://github.com/"},
        "prompt_cache": {"warm": True, "caching_observed": True, "ttl": "5m", "expires_at": NOW + 240},
    }
    calm = dict(base, rate_limits={
        "five_hour": {"used_percentage": 18, "resets_at": NOW + 3 * 3600},
        "seven_day": {"used_percentage": 30, "resets_at": NOW + 3 * 86400}},
        context_window={"used_percentage": 35, "context_window_size": 200000})
    busy = dict(base, session_name="statusline rework",
                pr={"number": 42, "review_state": "changes_requested"},
                prompt_cache={"warm": True, "caching_observed": True, "expires_at": NOW + 40},
                rate_limits={
                    "five_hour": {"used_percentage": 64, "resets_at": NOW + 3 * 3600},
                    "seven_day": {"used_percentage": 30, "resets_at": NOW + 3 * 86400}},
                context_window={"used_percentage": 86, "context_window_size": 200000,
                                "current_usage": {"input_tokens": 2000, "cache_read_input_tokens": 120000,
                                                  "cache_creation_input_tokens": 3000}})
    for title, d, c in (("calm", calm, 160), ("needs attention", busy, 160), ("narrow (80 columns)", busy, 76)):
        sys.stdout.buffer.write(f"{DIM}── {title}{RST}\n{render(d, c)}\n\n".encode("utf-8"))


def main():
    if "--demo" in sys.argv:
        demo()
        return
    try:
        # utf-8-sig: a PowerShell pipe puts a byte order mark first.
        d = json.loads(sys.stdin.buffer.read().decode("utf-8-sig", "replace"))
    except Exception:
        d = {}
    if not isinstance(d, dict):
        d = {}
    try:
        out = render(d, columns())
    except Exception:
        return
    # Bytes, not text: the Windows console encoding cannot print the bars.
    sys.stdout.buffer.write(out.encode("utf-8"))


if __name__ == "__main__":
    main()
