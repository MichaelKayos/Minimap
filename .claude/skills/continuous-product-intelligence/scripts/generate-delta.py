#!/usr/bin/env python3
"""Write run snapshots and draft the mechanical delta between runs.

Usage:
  python scripts/generate-delta.py snapshot <kb> --run <RUN> [--today YYYY-MM-DD] [--force]
  python scripts/generate-delta.py diff <kb> --run <RUN> [--previous <RUN>] [--out <file>]
                                   [--use-snapshot]

snapshot writes runs/<RUN>/SNAP-<RUN>.md: under ## Entities one row per living
entity (ID, Type, Title, Status, Delta, Confidence, Priority, Attractiveness,
Severity, Evidence, Last reviewed, Hash), under ## Files the sha256-12 of every
file under runs/<RUN>/ (except the snapshot and the run manifest) and of the
run's baseline. It refuses to overwrite the snapshot of a completed run unless
--force is given.

Both commands refuse (DELTA_PARSE, exit 1) when a note in an entity folder has
frontmatter errors, is not UTF-8, or has a type other than its folder's.

diff compares the current KB state (or, with --use-snapshot, the snapshot of
--run) with the snapshot of the previous run: --previous (must sort before
--run), else the latest run folder before --run whose manifest status is
completed or completed-with-limitations. Without a previous run every entity is new.
An entity whose last_run is not --run is listed as "not reviewed this run".
Changes of priority class and attractiveness are named in the Detail column.
Sections: New, Status changes, Strengthened candidates, Weakened candidates,
Content changed, Unchanged, Not reviewed this run, Missing, Declared vs
mechanical. The mechanical class is a draft; the lead assigns the final delta
(references/research-delta-methodology.md).

Exit 0 ok, 1 errors (unreadable notes, missing notes, missing snapshot),
2 usage error, 3 internal error.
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


def load_entities(kb, registry):
    """(rows, ok): entity rows of the KB, or print DELTA_PARSE errors and return ok False."""
    notes = c.load_notes(kb, registry)
    problems = c.entity_parse_issues(notes, registry)
    if problems:
        for issue in sorted(problems, key=lambda i: i.key()):
            print(str(issue))
        print("refusing: %d note(s) in entity folders cannot be read reliably; fix them first "
              "(validate-frontmatter.py)" % len({i.path for i in problems}), file=sys.stderr)
        return None, False
    return c.entity_rows(notes, registry), True


def cmd_snapshot(args, registry) -> int:
    kb = Path(args.kb)
    run_dir = kb / "runs" / args.run
    if not run_dir.is_dir():
        print("%s:1: ERROR DELTA_RUN_MISSING run folder %s does not exist" % (c.posix(run_dir), args.run))
        return 1
    target = run_dir / ("SNAP-%s.md" % args.run)
    status = c.run_manifest_status(kb, args.run)
    if target.exists() and status in c.COMPLETED_RUN_STATUSES and not args.force:
        print("%s:1: ERROR DELTA_IMMUTABLE run %s is %s; its snapshot is immutable (use --force only to repair)"
              % (c.posix(target), args.run, status))
        return 1
    rows, ok = load_entities(kb, registry)
    if not ok:
        return 1
    manifest = run_dir / ("%s.md" % args.run)
    baseline = None
    if manifest.is_file():
        baseline = (c.Note(manifest).links("baseline") or [None])[0]
    files = c.run_files(kb, args.run, baseline)
    c.write_text(target, c.render_snapshot(args.run, rows, args.today_date.isoformat(), files))
    print("wrote %s (%d entities, %d files)" % (c.posix(target), len(rows), len(files)))
    return 0


SECTIONS = [
    ("new", "New"),
    ("status", "Status changes"),
    ("strengthened", "Strengthened candidates"),
    ("weakened", "Weakened candidates"),
    ("changed", "Content changed"),
    ("unchanged", "Unchanged"),
    ("not-reviewed", "Not reviewed this run"),
]
COLUMNS = ["ID", "Type", "Title", "Status", "Declared delta", "Mechanical", "Detail"]


def _table(entries):
    if not entries:
        return ["None."]
    out = ["| " + " | ".join(COLUMNS) + " |", "|" + "---|" * len(COLUMNS)]
    for row, cls, detail in entries:
        cells = ["[[%s]]" % row["id"], row.get("type"), row.get("title"), row.get("status"),
                 row.get("delta"), cls, detail or "-"]
        out.append("| " + " | ".join(c._cell(x) for x in cells) + " |")
    return out


def cmd_diff(args, registry) -> int:
    kb = Path(args.kb)
    run = args.run
    errors = []
    live, ok = load_entities(kb, registry)
    if not ok:
        return 1
    if args.use_snapshot:
        snap = kb / "runs" / run / ("SNAP-%s.md" % run)
        if not snap.is_file():
            print("%s:1: ERROR DELTA_SNAPSHOT_MISSING --use-snapshot given but the snapshot does not exist" % c.posix(snap))
            return 1
        current = c.parse_snapshot(snap)
        for nid, row in current.items():
            row["last_run"] = live[nid]["last_run"] if nid in live else run
    else:
        current = live

    previous_run = args.previous or c.previous_completed_run(kb, run)
    previous = {}
    prev_snap = None
    if previous_run:
        prev_snap = kb / "runs" / previous_run / ("SNAP-%s.md" % previous_run)
        if not prev_snap.is_file():
            print("%s:1: ERROR DELTA_SNAPSHOT_MISSING previous run %s has no snapshot" % (c.posix(prev_snap), previous_run))
            return 1
        previous = c.parse_snapshot(prev_snap)

    buckets = {key: [] for key, _ in SECTIONS}
    declared_mismatch = []
    for nid in sorted(current):
        cur = current[nid]
        reviewed = cur.get("last_run") == run
        if nid not in previous:
            section, cls, detail = "new", "new", ""
        else:
            section, cls, detail = c.classify(previous[nid], cur, registry)
            if not reviewed:
                section = "not-reviewed"
                if cls != "unchanged":
                    detail = ("changed without last_run = %s: " % run) + (detail or cls)
                else:
                    detail = "last_run %s" % (cur.get("last_run") or "-")
        buckets[section].append((cur, cls, detail))
        if reviewed and cur.get("delta") != cls:
            declared_mismatch.append((cur, cls))
    missing = [previous[nid] for nid in sorted(previous) if nid not in current]
    for row in missing:
        errors.append("%s:1: ERROR DELTA_MISSING %s (%s) is in the snapshot of %s but its note is gone; IDs are never deleted"
                      % (c.posix(prev_snap), row["id"], row.get("title"), previous_run))

    out = ["# Mechanical delta draft: %s" % run, ""]
    out.append("- Previous run: %s" % ("[[%s]]" % previous_run if previous_run else "none (no previous completed run; every entity is new)"))
    out.append("- Current state: %s" % ("snapshot of %s" % run if args.use_snapshot else "knowledge base files"))
    out.append("- Entities: %d current, %d in previous snapshot" % (len(current), len(previous)))
    out.append("")
    out.append("Mechanical classes come from status, evidence count, confidence and content hash only. "
               "The lead confirms each class and its cause (external or internal).")
    for key, title in SECTIONS:
        out += ["", "## %s (%d)" % (title, len(buckets[key])), ""]
        out += _table(buckets[key])
    out += ["", "## Missing (%d)" % len(missing), ""]
    if missing:
        out += ["| ID | Type | Title | Last status |", "|---|---|---|---|"]
        for row in missing:
            out.append("| " + " | ".join(c._cell(x) for x in ["[[%s]]" % row["id"], row.get("type"), row.get("title"), row.get("status")]) + " |")
    else:
        out.append("None.")
    out += ["", "## Declared vs mechanical (%d)" % len(declared_mismatch), ""]
    if declared_mismatch:
        out += ["| ID | Declared delta | Mechanical |", "|---|---|---|"]
        for row, cls in declared_mismatch:
            out.append("| [[%s]] | %s | %s |" % (row["id"], c._cell(row.get("delta")), cls))
    else:
        out.append("None.")
    text = "\n".join(out) + "\n"
    if args.out:
        c.write_text(args.out, text)
        print("wrote %s" % c.posix(args.out), file=sys.stderr)
    else:
        sys.stdout.write(text)
    for line in errors:
        print(line, file=sys.stderr)
    return 1 if errors else 0


def main(argv) -> int:
    c.setup_stdio()
    ap = _Parser(prog="generate-delta.py", description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="command")
    sp = sub.add_parser("snapshot")
    sp.add_argument("kb")
    sp.add_argument("--run", required=True)
    sp.add_argument("--today")
    sp.add_argument("--force", action="store_true")
    dp = sub.add_parser("diff")
    dp.add_argument("kb")
    dp.add_argument("--run", required=True)
    dp.add_argument("--previous")
    dp.add_argument("--out")
    dp.add_argument("--use-snapshot", action="store_true")
    for p in (sp, dp):
        p.error = ap.error  # type: ignore[assignment]
    args = ap.parse_args(argv)
    if not args.command:
        ap.error("command snapshot or diff is required")
    if not Path(args.kb).is_dir():
        ap.error("knowledge base folder not found: %s" % args.kb)
    for name in ("run", "previous"):
        value = getattr(args, name, None)
        if value and not c.RUN_ID_RE.match(value):
            ap.error("--%s must look like RUN-YYYYMMDD-NN" % name)
    if getattr(args, "previous", None) and args.previous >= args.run:
        ap.error("--previous %s must be an earlier run than --run %s" % (args.previous, args.run))
    registry = c.load_registry()
    if args.command == "snapshot":
        try:
            args.today_date = c.today_from(args.today)
        except ValueError as exc:
            ap.error(str(exc))
        return cmd_snapshot(args, registry)
    return cmd_diff(args, registry)


if __name__ == "__main__":
    sys.exit(c.run_main(main, sys.argv[1:]))
