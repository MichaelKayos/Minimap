#!/usr/bin/env python3
"""Check the links and the reachability of the feature-discovery-research package.

Usage:
    python tests/check-package.py

Python 3.9+ standard library only. Checks:

1. Every relative Markdown link in a package `.md` file resolves to an existing file or
   folder (exact case), and every `#anchor` resolves to a heading of the target file,
   using GitHub-style heading slugs.
2. Every package file is reachable from SKILL.md through relative links, transitively.
   A link to a folder makes every file below it reachable; `.md` files reached that way
   are followed in turn.

Links inside fenced code blocks, inline code and HTML comments are ignored. Exemption:
the file templates (`templates/*.md` except `templates/README.md`) are copied into an
item folder, so their relative links point into that item folder (`stories/STORY-01.md`,
`../opportunity-tree.md`) and are not resolved here; their links still count for
reachability when they resolve.

Output: one line per problem, `path:line: ERROR CODE message` (codes LINK_TARGET,
LINK_ANCHOR, UNREACHABLE). Exit 0 without problems, 1 with problems.
"""

import os
import re
import sys
from urllib.parse import unquote

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
EXCLUDED_DIRS = {".git", "__pycache__"}
LINK_RE = re.compile(r"(!?)\[(?:[^\[\]]|\[[^\[\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
FENCE_RE = re.compile(r"^\s{0,3}(`{3,}|~{3,})")
# CommonMark: a fence closes with the same character, at least as many, and nothing else.
FENCE_CLOSE_RE = re.compile(r"^\s{0,3}(`{3,}|~{3,})\s*$")
HEADING_RE = re.compile(r"^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$")
INLINE_CODE_RE = re.compile(r"(`+)(.+?)\1")
SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")


def rel(path):
    return os.path.relpath(path, ROOT).replace("\\", "/")


def package_files():
    found = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = sorted(d for d in dirnames if d not in EXCLUDED_DIRS)
        for name in sorted(filenames):
            if name.endswith(".pyc"):
                continue
            found.append(os.path.join(dirpath, name))
    return found


INLINE_CODE_SPAN_RE = re.compile(r"(`+)(?:.+?)\1")


def comment_start(text):
    """Index of the first <!-- outside inline code spans, or -1."""
    spans = [m.span() for m in INLINE_CODE_SPAN_RE.finditer(text)]
    pos = text.find("<!--")
    while pos >= 0:
        if not any(a <= pos < b for a, b in spans):
            return pos
        pos = text.find("<!--", pos + 1)
    return -1


def strip_comments(lines):
    """Blank out HTML comments (also multi-line) and fenced code blocks; keep line numbers."""
    out = []
    in_fence = None
    in_comment = False
    for line in lines:
        if in_fence is None and not in_comment:
            match = FENCE_RE.match(line)
            if match and not (match.group(1)[0] == "`" and "`" in line[match.end():]):
                in_fence = match.group(1)
                out.append("")
                continue
        elif in_fence is not None:
            close = FENCE_CLOSE_RE.match(line)
            if close and close.group(1)[0] == in_fence[0] and len(close.group(1)) >= len(in_fence):
                in_fence = None
            out.append("")
            continue
        text = ""
        rest = line
        while rest:
            if in_comment:
                end = rest.find("-->")
                if end < 0:
                    rest = ""
                else:
                    rest = rest[end + 3:]
                    in_comment = False
            else:
                start = comment_start(rest)
                if start < 0:
                    text += rest
                    rest = ""
                else:
                    text += rest[:start]
                    rest = rest[start + 4:]
                    in_comment = True
        out.append(text)
    return out


def slugify(text):
    """GitHub-style heading slug."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", text)  # links -> their text
    text = re.sub(r"<[^>]+>", "", text)  # inline HTML
    text = text.strip().lower()
    text = "".join(ch for ch in text if ch.isalnum() or ch in " -_")
    return text.replace(" ", "-")


def anchors_of(path, cache):
    if path in cache:
        return cache[path]
    with open(path, encoding="utf-8") as handle:
        lines = strip_comments(handle.read().splitlines())
    counts = {}
    anchors = set()
    for line in lines:
        match = HEADING_RE.match(line)
        if not match:
            continue
        base = slugify(match.group(2))
        n = counts.get(base, 0)
        anchors.add(base if n == 0 else "%s-%d" % (base, n))
        counts[base] = n + 1
    cache[path] = anchors
    return anchors


def exists_exact_case(path):
    """os.path.exists, but every path component must match the case on disk."""
    if not os.path.exists(path):
        return False
    parts = os.path.relpath(path, ROOT).split(os.sep)
    current = ROOT
    for part in parts:
        if part in ("", "."):
            continue
        if part == "..":
            current = os.path.dirname(current)
            continue
        try:
            entries = os.listdir(current)
        except OSError:
            return False
        if part not in entries:
            return False
        current = os.path.join(current, part)
    return True


def is_file_template(path):
    r = rel(path)
    return r.startswith("templates/") and r.endswith(".md") and r != "templates/README.md"


def links_of(path):
    """Yield (line_no, target) for every relative link outside code and comments."""
    with open(path, encoding="utf-8") as handle:
        lines = strip_comments(handle.read().splitlines())
    for number, line in enumerate(lines, 1):
        line = INLINE_CODE_RE.sub(lambda m: " " * len(m.group(0)), line)
        for match in LINK_RE.finditer(line):
            target = match.group(2)
            if SCHEME_RE.match(target) or target.startswith("//"):
                continue
            yield number, target


def main():
    problems = []
    anchor_cache = {}
    files = package_files()
    edges = {}
    for path in files:
        if not path.endswith(".md"):
            continue
        exempt = is_file_template(path)
        targets = []
        for number, target in links_of(path):
            file_part, _sep, anchor = target.partition("#")
            file_part = unquote(file_part)
            dest = os.path.normpath(os.path.join(os.path.dirname(path), file_part)) if file_part else path
            if not exists_exact_case(dest):
                if not exempt:
                    problems.append("%s:%d: ERROR LINK_TARGET link target '%s' does not exist" % (rel(path), number, target))
                continue
            targets.append(dest)
            if anchor and os.path.isfile(dest) and dest.endswith(".md"):
                if anchor.lower() not in anchors_of(dest, anchor_cache):
                    problems.append("%s:%d: ERROR LINK_ANCHOR anchor '#%s' not found in %s" % (rel(path), number, anchor, rel(dest)))
            elif anchor and not exempt and os.path.isdir(dest):
                problems.append("%s:%d: ERROR LINK_ANCHOR anchor '#%s' on a folder link" % (rel(path), number, anchor))
        edges[path] = targets

    start = os.path.join(ROOT, "SKILL.md")
    reached = set()
    queue = [start]
    while queue:
        path = queue.pop()
        if path in reached:
            continue
        reached.add(path)
        if os.path.isdir(path):
            for dirpath, dirnames, filenames in os.walk(path):
                dirnames[:] = [d for d in dirnames if d not in EXCLUDED_DIRS]
                for name in filenames:
                    if not name.endswith(".pyc"):
                        queue.append(os.path.join(dirpath, name))
            continue
        queue.extend(edges.get(path, []))
    for path in files:
        if path not in reached:
            problems.append("%s:1: ERROR UNREACHABLE not reachable from SKILL.md through relative links" % rel(path))

    for line in problems:
        print(line)
    print("%d problem(s) in %d file(s)" % (len(problems), len(files)), file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
