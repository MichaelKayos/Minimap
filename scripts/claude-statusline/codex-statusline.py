"""Render the Minimap statusline in the Codex CLI footer via stdio MCP."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from functools import lru_cache
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
from tempfile import TemporaryFile
import time


URI = "ui://minimap-statusline/footer"
TOOL = {
    "name": "statusline",
    "title": "Minimap statusline",
    "description": "Show repository, review queue, and usage in the Codex footer.",
    "annotations": {"readOnlyHint": True},
    "inputSchema": {"type": "object", "properties": {}},
    "_meta": {
        "openai/ui": {"entrypoints": [{"type": "statusline", "resourceUri": URI}]}
    },
}
count_review = runpy.run_path(str(Path(__file__).with_name("statusline.py")))["count_review"]
pr_worker = ThreadPoolExecutor(max_workers=1)


def text(*children, color=None):
    return {
        "type": "text",
        "props": {"color": color, "preserveWhitespace": True},
        "children": list(children),
    }


def line(fields):
    children = []
    for field in fields:
        if children:
            children.append(text("│", color="status-metadata"))
        children.append(field)
    return {
        "type": "row",
        "props": {"gap": 1, "wrap": "wrap"},
        "children": children,
    }


def command(cwd, *args, timeout=1):
    try:
        # A Git credential helper can inherit stdout on Windows and keep a pipe
        # open after its parent exits. A file keeps the timeout effective.
        with TemporaryFile() as output:
            subprocess.run(
                args, cwd=cwd, stdin=subprocess.DEVNULL, stdout=output,
                stderr=subprocess.DEVNULL, timeout=timeout, check=True,
                env={**os.environ, "GIT_TERMINAL_PROMPT": "0", "GH_PROMPT_DISABLED": "1"},
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            output.seek(0)
            return output.read().decode("utf-8", errors="replace")
    except (OSError, ValueError, subprocess.SubprocessError):
        return ""


@lru_cache(maxsize=32)
def git_status(cwd, refresh_interval):
    git = ("git", "--no-optional-locks")
    paths = command(
        cwd, *git, "rev-parse", "--path-format=absolute",
        "--show-toplevel", "--absolute-git-dir", "--git-common-dir",
    ).splitlines()
    if len(paths) != 3:
        return Path(cwd), "", None, []
    root, git_dir, common_dir = map(Path, paths)
    branch = ""
    changed = 0
    upstream = []
    status = command(root, *git, "status", "--porcelain=v2", "--branch", "-z")
    entries = iter(status.split("\0"))
    for entry in entries:
        if entry.startswith("# branch.oid ") and not branch:
            oid = entry.removeprefix("# branch.oid ")
            branch = "" if oid == "(initial)" else oid[:8]
        elif entry.startswith("# branch.head ") and not entry.endswith(" (detached)"):
            branch = entry.removeprefix("# branch.head ")
        elif entry.startswith("# branch.ab "):
            ahead, behind = map(int, entry.removeprefix("# branch.ab ").split())
            if ahead:
                upstream.append(f"↑{ahead} to push")
            if behind:
                upstream.append(f"↓{-behind} to pull")
        elif entry[:2] in ("1 ", "2 ", "u ", "? "):
            changed += 1
            if entry.startswith("2 "):
                # The next NUL-delimited field is the previous filename.
                next(entries, None)
    changes = [f"{changed} uncommitted" if changed else "clean"] if status else []
    return root, branch, root.name if git_dir != common_dir else None, changes + upstream


@lru_cache(maxsize=32)
def board_count(root, refresh_interval):
    try:
        return count_review(str(root))
    except (OSError, TypeError, ValueError, AttributeError):
        return None


def fetch_pull_request(root):
    raw = command(root, "gh", "pr", "view", "--json", "number,state,reviewDecision,url", timeout=1.5)
    try:
        return json.loads(raw) if raw else {}
    except json.JSONDecodeError:
        return {}


@lru_cache(maxsize=32)
def pull_request(root, branch, refresh_interval):
    return pr_worker.submit(fetch_pull_request, root)


def pr_field(pr):
    decision = pr.get("state") if pr.get("state") != "OPEN" else pr.get("reviewDecision")
    status, color = {
        "APPROVED": ("✓ approved", "green"),
        "CHANGES_REQUESTED": ("✗ changes requested", "red"),
        "REVIEW_REQUIRED": ("awaiting review", "yellow"),
        "MERGED": ("merged", "magenta"),
        "CLOSED": ("closed", "status-metadata"),
    }.get(decision, ("", None))
    number = f"PR #{pr['number']}"
    if (url := pr.get("url", "")).startswith("https://"):
        number = {"type": "link", "props": {"href": url}, "children": [number]}
    return text(number, f" {status}", color=color) if status else text(number)


def duration(seconds):
    minutes = max(0, int(seconds)) // 60
    hours, minutes = divmod(minutes, 60)
    days, hours = divmod(hours, 24)
    if days:
        return f"{days}d {hours}h" if hours else f"{days}d"
    return f"{hours}h {minutes:02}m" if hours else f"{minutes}m"


def limit_note(window, now):
    reset = window.get("resets_at")
    if reset is None:
        return ""
    left = reset - now
    when = datetime.fromtimestamp(reset)
    clock = when.strftime("%H:%M" if when.date() == datetime.fromtimestamp(now).date() else "%a %H:%M")
    note = f"resets {clock} (in {duration(left)})"
    window_seconds = window["window_minutes"] * 60
    elapsed = window_seconds - left
    used = window["used_percent"]
    if left <= 0 or elapsed < window_seconds / 30 or used <= 0:
        return note
    unit, unit_seconds = ("h", 3600) if window_seconds < 86400 else ("day", 86400)
    rate = used / elapsed
    remaining = (100 - used) / rate
    if used >= 100:
        forecast = text("limit reached", color="red")
    elif remaining < left:
        forecast = text(f"⚠ runs out in {duration(remaining)}", color="red")
    else:
        forecast = text("✓ lasts", color="green")
    return text(note, " · ", forecast, f" ({rate * unit_seconds:.0f}%/{unit})")


def gauge(label, used, note):
    percent = round(used)
    eighths = round(max(0, min(100, used)) * 96 / 100)
    full, partial = divmod(eighths, 8)
    bars = "█" * full + (" ▏▎▍▌▋▊▉"[partial] if partial else "")
    color = usage_color(percent)
    return text(
        text(f"{label:15}", color="status-metadata"),
        text(bars, color=color),
        text("░" * (12 - len(bars)), color="status-metadata"),
        text(f" {percent:3}%  ", color=color),
        note,
    )


def usage_color(percent):
    return "red" if percent > 80 else "yellow" if percent >= 50 else "green"


def token_count(value):
    if value >= 1_000_000:
        return f"{value / 1_000_000:.1f}M"
    return f"{value / 1000:.0f}k" if value >= 1000 else str(value)


def render(state):
    """Return the UI tree for the displayed thread."""
    thread = state.get("thread") or {}
    model = thread.get("model") or {}
    cwd = (thread.get("workspace") or {}).get("cwd")
    usage = thread.get("usage") or {}
    summary = []
    details = []
    location = []
    work = []
    now = time.time()
    refresh = int(time.monotonic())
    if name := model.get("display_name"):
        effort = model.get("reasoning_level")
        summary.append(text(f"{name} {effort}" if effort else name, color="status-model"))
    if cwd and Path(cwd).is_absolute():
        root, branch, worktree, changes = git_status(cwd, refresh // 5)
        place = root.name or str(root)
        if branch:
            place += f" on {branch}"
        if changes:
            place += f" ({', '.join(changes)})"
        location.append(text(place, color="status-path"))
        if worktree:
            location.append(text(f"worktree {worktree}", color="magenta"))
        if (root / ".minimap" / "workflow.json").is_file():
            count = board_count(root, refresh // 60)
            if count is not None:
                summary.append(text(f"{count} to review", color="yellow" if count else "green"))
            if branch:
                pending = pull_request(root, branch, refresh // 60)
                if pending.done() and (pr := pending.result()):
                    work.append(pr_field(pr))
    if cost := usage.get("cost"):
        if (usd := cost.get("total_cost_usd")) is not None:
            work.append(text(f"cost ${usd:.2f}"))
    labels = {300: ("5h", "Session limit"), 10080: ("7d", "Weekly limit")}
    windows = {}
    limits = (state.get("account") or {}).get("rate_limits") or []
    for limit in sorted(limits, key=lambda limit: limit.get("limit_id") != "codex"):
        for key in ("primary_limit", "secondary_limit"):
            window = limit.get(key) or {}
            minutes = window.get("window_minutes")
            if minutes in labels and window.get("used_percent") is not None:
                windows.setdefault(minutes, window)
    for minutes, (short, label) in labels.items():
        if window := windows.get(minutes):
            used = window["used_percent"]
            summary.append(text(f"{short} {used:.0f}%", color=usage_color(round(used))))
            details.append(gauge(label, used, limit_note(window, now)))

    context = usage.get("context") or {}
    size = context.get("context_window_size")
    used = context.get("used_tokens")
    percent = context.get("used_percentage")
    if percent is None and size and used is not None:
        percent = used * 100 / size
    if percent is not None:
        summary.append(text(f"ctx {percent:.0f}%", color=usage_color(round(percent))))
        note = f"{token_count(used)} of {token_count(size)} tokens" if size and used is not None else "of the window used"
        if percent > 80:
            note = text(note, " · ", text("nearly full", color="red"), " – try /compact")
        details.append(gauge("Context", percent, note))
    # Inline mode can give the footer only one row. Keep the review count and
    # usage figures visible there, with the longer details below when space allows.
    rows = [line(fields) for fields in (summary, location + work) if fields] + details
    return {"type": "col", "props": {"gap": 0}, "children": rows} if rows else None


def respond(method, params):
    if method == "initialize":
        return {
            "protocolVersion": "2025-06-18",
            "capabilities": {"tools": {}, "resources": {}},
            "serverInfo": {"name": "minimap-statusline", "version": "1.0"},
        }
    if method == "ping":
        return {}
    if method == "tools/list":
        return {"tools": [TOOL]}
    if method == "tools/call":
        if params.get("name") != TOOL["name"]:
            raise ValueError("Unknown tool name")
        return {
            "content": [{"type": "text", "text": f"The statusline resource is {URI}."}]
        }
    if method == "resources/list":
        return {
            "resources": [
                {"name": "footer", "uri": URI, "mimeType": "application/json"}
            ]
        }
    if method == "resources/templates/list":
        return {"resourceTemplates": []}
    if method == "resources/read":
        if params.get("uri") != URI:
            raise ValueError("Unknown resource URI")
        state = params.get("_meta", {}).get("com.openai/codex-statusline-state", {})
        return {
            "contents": [
                {
                    "uri": URI,
                    "mimeType": "application/json",
                    "text": json.dumps(render(state), ensure_ascii=False),
                }
            ]
        }
    raise KeyError(method)


def main():
    for line in sys.stdin.buffer:
        reply = {"jsonrpc": "2.0", "id": None}
        try:
            request = json.loads(line)
            if not isinstance(request, dict) or not isinstance(
                request.get("method"), str
            ):
                reply["error"] = {"code": -32600, "message": "Invalid request"}
            elif "id" not in request:
                continue
            else:
                reply["id"] = request["id"]
                reply["result"] = respond(request["method"], request.get("params", {}))
        except json.JSONDecodeError:
            reply["error"] = {"code": -32700, "message": "Parse error"}
        except KeyError:
            reply["error"] = {"code": -32601, "message": "Method not found"}
        except (TypeError, ValueError, AttributeError):
            reply["error"] = {"code": -32602, "message": "Invalid parameters"}
        print(json.dumps(reply), flush=True)


if __name__ == "__main__":
    main()
