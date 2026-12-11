#!/usr/bin/env python3
"""Check that every file of the skill package is reachable from SKILL.md and that all relative links resolve.

Usage: python tests/check-package.py [package-root]

Reachability: start at SKILL.md and follow relative Markdown links ([text](target))
in Markdown files transitively. A link to a folder makes every file under that
folder reachable and its Markdown files are followed in turn. Anchors (#...) are
stripped; links inside fenced code blocks and inline code are ignored; absolute
URLs (scheme:) and pure anchors are skipped.
Excluded from the reachability check: tests/scripts/fixtures/, the content of
examples/example-knowledge-base/, __pycache__/, .git/.
Link check: every relative link in every checked Markdown file must resolve to an
existing file or folder.
Shared brief block: in agents/*.md, the text between <!-- shared:start --> and
<!-- shared:end --> must be identical in every brief that has the markers; a
brief has both markers once, in that order, or neither.
Exit 0 ok, 1 problems, 2 usage error.
"""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path
from urllib.parse import unquote

LINK_RE = re.compile(r"!?\[(?:[^\[\]]|\[[^\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
EXCLUDED_DIRS = ("tests/scripts/fixtures", "examples/example-knowledge-base")
SKIP_PARTS = {"__pycache__", ".git"}


def rel(root: Path, p: Path) -> str:
    return Path(os.path.relpath(p, root)).as_posix()


def excluded(r: str) -> bool:
    if any(part in SKIP_PARTS for part in r.split("/")):
        return True
    return any(r == d or r.startswith(d + "/") for d in EXCLUDED_DIRS)


def package_files(root: Path):
    out = set()
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_PARTS]
        for name in filenames:
            r = rel(root, Path(dirpath) / name)
            if not excluded(r):
                out.add(r)
    return out


def links_of(path: Path):
    """(target, line) of relative links in a Markdown file, code skipped."""
    text = path.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
    result = []
    fence = None
    for i, line in enumerate(text.split("\n"), 1):
        s = line.lstrip()
        if fence is None and (s.startswith("```") or s.startswith("~~~")):
            fence = s[:3]
            continue
        if fence is not None:
            if s.startswith(fence):
                fence = None
            continue
        line = re.sub(r"`[^`]*`", "", line)
        for m in LINK_RE.finditer(line):
            target = m.group(1)
            if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", target) or target.startswith("#"):
                continue
            target = unquote(target.split("#", 1)[0])
            if target:
                result.append((target, i))
    return result


SHARED_START = "<!-- shared:start -->"
SHARED_END = "<!-- shared:end -->"


def shared_block_problems(root: Path):
    """Problems of the shared rules block across agents/*.md (none when no brief has markers)."""
    problems = []
    blocks = {}
    for path in sorted((root / "agents").glob("*.md")):
        r = rel(root, path)
        text = path.read_text(encoding="utf-8-sig").replace("\r\n", "\n")
        starts, ends = text.count(SHARED_START), text.count(SHARED_END)
        if starts == 0 and ends == 0:
            continue
        if starts != 1 or ends != 1 or text.index(SHARED_START) > text.index(SHARED_END):
            problems.append("%s:1: ERROR SHARED_MARKERS needs exactly one %s before one %s" % (r, SHARED_START, SHARED_END))
            continue
        line = text[:text.index(SHARED_START)].count("\n") + 1
        blocks[r] = (text.split(SHARED_START, 1)[1].split(SHARED_END, 1)[0].strip(), line)
    if blocks:
        variants = {}
        for r, (block, _line) in blocks.items():
            variants.setdefault(block, []).append(r)
        if len(variants) > 1:
            reference = max(variants.values(), key=len)
            ref_text = [b for b, rs in variants.items() if rs is reference][0]
            for r, (block, line) in sorted(blocks.items()):
                if block != ref_text:
                    problems.append("%s:%d: ERROR SHARED_DIFFERS shared block differs from the one in %s"
                                    % (r, line, ", ".join(sorted(reference))))
    return problems


def main(argv) -> int:
    if len(argv) > 1 or (argv and argv[0].startswith("-")):
        print(__doc__.strip(), file=sys.stderr)
        return 2
    root = Path(argv[0]).resolve() if argv else Path(__file__).resolve().parent.parent
    skill = root / "SKILL.md"
    if not skill.is_file():
        print("usage error: no SKILL.md in %s" % root, file=sys.stderr)
        return 2
    files = package_files(root)
    problems = []
    reachable = {"SKILL.md"}
    queue = [skill]
    seen_md = set()
    checked_md = set()
    while queue:
        md = queue.pop()
        if md in seen_md:
            continue
        seen_md.add(md)
        for target, line in links_of(md):
            dest = (md.parent / target).resolve()
            if not dest.exists():
                continue  # reported by the link check below
            try:
                r = rel(root, dest)
            except ValueError:
                continue
            if r.startswith("../"):
                continue
            if dest.is_dir():
                for f in files:
                    if r == "." or f.startswith(r + "/"):
                        if f not in reachable:
                            reachable.add(f)
                            if f.endswith(".md"):
                                queue.append(root / f)
            elif r not in reachable:
                reachable.add(r)
                if r.endswith(".md"):
                    queue.append(dest)
    for r in sorted(f for f in files if f.endswith(".md")):
        checked_md.add(r)
        for target, line in links_of(root / r):
            dest = (root / r).parent / target
            if not dest.exists():
                problems.append("%s:%d: ERROR LINK_BROKEN relative link %s does not resolve" % (r, line, target))
    for r in sorted(files - reachable):
        problems.append("%s:1: ERROR UNREACHABLE not reachable from SKILL.md" % r)
    problems.extend(shared_block_problems(root))
    for p in problems:
        print(p)
    print("%d file(s), %d reachable, %d problem(s)" % (len(files), len(reachable & files), len(problems)), file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
