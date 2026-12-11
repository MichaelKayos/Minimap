#!/usr/bin/env python3
"""Validate a knowledge base and one research run.

Usage:
  python scripts/validate-research.py <kb> [--run RUN-YYYYMMDD-NN]
                                      [--freshness-days N] [--today YYYY-MM-DD]
  python scripts/validate-research.py --self-check

Runs the frontmatter and reference validators over the whole KB, the content
rules of living entities, and the run-level checks of --run (default: the latest
run folder). Lists that depend on the mode, depth or status (status classes,
release-status mapping, required reports, gate IDs, mandatory perspectives)
come from schemas/registry.json.

Entity rules: evidence on open findings; human-only statuses and the priority
classes deferred/rejected need a decided DEC note (the entity's decision field,
or the DEC's related, recommendations or backlog_candidates); PO review and
external_ref of backlog candidates; delivery candidates need a validated
recommendation and confidence medium or high; capability release-status
consistency; a resolved gap's capabilities are released in the baseline named
in resolved_by; evidence dates, duplicate origin_key, independent_sources,
stale evidence.

Run checks: mandatory perspectives planned and not carried forward (from
current_step 7); staging per completed agent and planned agents accounted for
(from 9, review from 14); required reports per mode/depth and the
sequential-disclosed statement in the quality report (from 23); capabilities
touched by the run match the run baseline's Capability status table; one
History line per touched note (from 25); snapshot, gates and open gaps not
reviewed (WARN) once completed; files of earlier completed runs unchanged since
their snapshot.

Options:
  --run RUN             run to check (default: the latest run folder)
  --freshness-days N    evidence with status current whose last_reviewed (at
                        creation the retrieval date) is more than N days before
                        --today is reported as stale (WARN); default 180
  --today YYYY-MM-DD    reference date for staleness (default: the system date)

--self-check compares schemas/registry.json with the '## Fields' table (field,
type, required) and the '## Enums' lists of every schemas/*.md, the human-only
markers of their status tables, the frontmatter keys of every templates/*.md,
the perspective table of SKILL.md and the gate headings of
references/quality-gates.md; no KB is needed.

Output: path:line: LEVEL CODE message. Exit 0 ok, 1 errors, 2 usage error,
3 internal error.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cpi_common as c  # noqa: E402


class _Parser(argparse.ArgumentParser):
    def error(self, message):
        self.print_usage(sys.stderr)
        print("usage error: %s" % message, file=sys.stderr)
        sys.exit(2)


def main(argv) -> int:
    c.setup_stdio()
    ap = _Parser(prog="validate-research.py", description=__doc__,
                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("kb", nargs="?")
    ap.add_argument("--run")
    ap.add_argument("--self-check", action="store_true")
    ap.add_argument("--freshness-days", type=int, default=180)
    ap.add_argument("--today", help="reference date for staleness (default: today)")
    ap.add_argument("--package-root", help=argparse.SUPPRESS)
    args = ap.parse_args(argv)

    issues = []
    if args.self_check:
        root = Path(args.package_root) if args.package_root else c.PACKAGE_ROOT
        registry = c.load_registry(root / "schemas" / "registry.json")
        issues.extend(c.self_check(root, registry))
        if not args.kb:
            return c.print_issues(issues)
    if not args.kb:
        ap.error("a knowledge base folder is required unless --self-check is given")
    kb = Path(args.kb)
    if not kb.is_dir():
        ap.error("knowledge base folder not found: %s" % args.kb)
    if args.run and not c.RUN_ID_RE.match(args.run):
        ap.error("--run must look like RUN-YYYYMMDD-NN")
    try:
        today = c.today_from(args.today)
    except ValueError as exc:
        ap.error(str(exc))

    registry = c.load_registry()
    issues.extend(c.collect_research_issues(kb, registry, args.run, today, args.freshness_days))
    return c.print_issues(issues)


if __name__ == "__main__":
    sys.exit(c.run_main(main, sys.argv[1:]))
