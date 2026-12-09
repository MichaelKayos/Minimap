#!/usr/bin/env python3
"""Count Minimap board tickets moved to the review column(s) of a project.

Mirrors src/shared/workflow/board.ts (columnOf, isReviewColumn) of Minimap.
Prints the count, or nothing if the project has no board. Cached for 60 s.
Usage: statusline-review.py <project_dir>
"""
import glob, hashlib, json, os, re, sys, tempfile, time

TTL = 60

def load_config(root_dir):
    try:
        with open(os.path.join(root_dir, ".minimap", "workflow.json")) as f:
            return json.load(f)
    except Exception:
        return None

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
        text = open(path, encoding="utf-8").read()
    except Exception:
        return None, None
    lines = text.splitlines()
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

def count(project):
    cfg = load_config(project)
    if not cfg:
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

def main():
    if len(sys.argv) < 2:
        return
    project = os.path.realpath(sys.argv[1])
    key = hashlib.sha1(project.encode()).hexdigest()[:12]
    cache = os.path.join(tempfile.gettempdir(), f"claude-statusline-review-{getattr(os, 'getuid', lambda: 0)()}-{key}")
    try:
        if time.time() - os.path.getmtime(cache) < TTL:
            print(open(cache).read().strip())
            return
    except OSError:
        pass
    n = count(project)
    out = "" if n is None else str(n)
    try:
        with open(cache, "w") as f:
            f.write(out)
    except OSError:
        pass
    print(out)

if __name__ == "__main__":
    main()
