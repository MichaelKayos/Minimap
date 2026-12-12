#!/usr/bin/env python3
"""Validate the links and IDs of a knowledge base.

Usage: python scripts/validate-references.py <kb>

Checks: every wikilink in frontmatter and body resolves to a note ID of the KB
(fenced code blocks and inline code are skipped), IDs are unique, notes sit in
the folder of their type, no provisional IDs ([A-Z]+-[FE]NNN) outside
runs/*/staging/ and the merge map of run manifests, superseded_by and duplicate_of targets exist, superseded_by
goes with status superseded or merged (WARN), and notes with a registry type
outside the folders the validators read (WARN REF_UNDISCOVERED; .obsidian, .git
and other dot-folders are skipped).
Output: path:line: LEVEL CODE message. Exit 0 ok, 1 errors, 2 usage error,
3 internal error.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cpi_common as c  # noqa: E402


def main(argv) -> int:
    c.setup_stdio()
    if len(argv) != 1 or argv[0].startswith("-"):
        print(__doc__.strip(), file=sys.stderr)
        return 0 if argv and argv[0] in ("-h", "--help") else 2
    kb = Path(argv[0])
    if not kb.is_dir():
        print("usage error: knowledge base folder not found: %s" % argv[0], file=sys.stderr)
        return 2
    registry = c.load_registry()
    notes = c.load_notes(kb, registry)
    return c.print_issues(c.validate_references(notes, registry, kb))


if __name__ == "__main__":
    sys.exit(c.run_main(main, sys.argv[1:]))
