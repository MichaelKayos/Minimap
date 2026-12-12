#!/usr/bin/env python3
"""Validate the frontmatter of knowledge-base notes.

Usage: python scripts/validate-frontmatter.py <path>...

A path is a note file or a folder. A folder is read as a knowledge base (the
folders of schemas/registry.json and runs/<RUN>/...); a folder without that
layout is searched recursively for *.md files.

Checks: UTF-8 encoding (FM_ENCODING), flat-subset syntax (YAML double-quote
escapes only, '' in single quotes, no null/~, no plain value starting with
'- ' or '? ', one indentation per list, no NUL, U+0085, U+2028, U+2029), known
type, required fields, unknown fields (WARN), field types and enums, status
list, id = filename stem, id format, body tables.
Output: path:line: LEVEL CODE message. Exit 0 ok, 1 errors, 2 usage error,
3 internal error.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cpi_common as c  # noqa: E402


def collect(paths, registry):
    notes = []
    for arg in paths:
        p = Path(arg)
        if p.is_file():
            notes.append(c.Note(p))
        elif p.is_dir():
            found = c.discover_note_paths(p, registry)
            if not found:
                found = sorted(p.rglob("*.md"), key=c.posix)
            notes.extend(c.Note(f, p) for f in found)
        else:
            return None, arg
    return notes, None


def main(argv) -> int:
    c.setup_stdio()
    if not argv or any(a in ("-h", "--help") for a in argv):
        print(__doc__.strip(), file=sys.stderr)
        return 2 if not argv else 0
    registry = c.load_registry()
    notes, missing = collect(argv, registry)
    if notes is None:
        print("usage error: path not found: %s" % missing, file=sys.stderr)
        return 2
    issues = []
    for note in notes:
        issues.extend(c.validate_note_frontmatter(note, registry))
    return c.print_issues(issues)


if __name__ == "__main__":
    sys.exit(c.run_main(main, sys.argv[1:]))
