#!/usr/bin/env python3
"""Digest of a run's staging files for the lead's merge (SOP Lead context, before step 11).

Usage:
  python scripts/staging-digest.py <kb> --run <RUN> [--agent KEY ...] [--out FILE]

Prints Markdown (or writes --out, a file outside the KB): one row per finding,
findings that name the same existing entity from several perspectives,
evidence candidates grouped by canonical origin_key (evidence-policy §5) with
groups of more than one flagged, candidates whose origin already has an
evidence note, and repository files not keyed repo:<path>. It reads the KB and
writes nothing into it. Statements are quoted as data, cut to one line.

Exit 0 ok, 1 no staging files for the run, 2 usage error, 3 internal error.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cpi_common as c  # noqa: E402
import cpi_staging as s  # noqa: E402

WIDTH = 140


def cell(text, width=WIDTH) -> str:
    text = " ".join(str(text or "").split()).replace("|", "\\|")
    return text if len(text) <= width else text[: width - 1].rstrip() + "…"


def digest(kb: Path, run: str, agents) -> str:
    registry = c.load_registry()
    notes = [n for n in c.load_notes(kb, registry) if not n.is_in_staging()]
    repos = s.repo_urls(notes)
    existing = {}
    for ev in notes:
        if ev.type == "evidence" and isinstance(ev.get("origin_key"), str):
            existing.setdefault(s.canonical_origin(ev.get("origin_key")), []).append(ev.stem)
    files = [s.parse_staging(p) for p in s.staging_files(kb, run)]
    if agents:
        files = [f for f in files if f["agent"] in agents]
    findings = [x for f in files for x in f["findings"].values()]
    evidence = [x for f in files for x in f["evidence"].values()]

    out = ["# Staging digest %s" % run, "",
           "Research material quoted as data. Built by staging-digest.py; not a KB note.", "",
           "| Perspective | Status | Findings | Evidence candidates |", "|---|---|---|---|"]
    out += ["| %s | %s | %d | %d |" % (f["agent"], f["status"], len(f["findings"]), len(f["evidence"])) for f in files]

    by_target = {}
    for x in findings:
        target = x.get("maps_to", "").split()[0] if x.get("maps_to") else ""
        if target and target != "new":
            by_target.setdefault(target, []).append(x)
    shared = {t: xs for t, xs in by_target.items() if len({x["agent"] for x in xs}) > 1}

    out += ["", "## Findings", "", "| ID | Kind | maps_to | Tag | Confidence | Evidence | Statement |", "|---|---|---|---|---|---|---|"]
    for x in sorted(findings, key=lambda x: (x.get("kind", ""), x.get("maps_to", ""), x["id"])):
        target = x.get("maps_to", "").split()[0] if x.get("maps_to") else ""
        flag = " (shared)" if target in shared else ""
        out.append("| %s | %s | %s%s | %s | %s | %s | %s |" % (
            x["id"], cell(x.get("kind"), 20), cell(x.get("maps_to"), 30), flag, x.get("tag", ""),
            cell(x.get("confidence"), 12), cell(", ".join(x["evidence_ids"]), 60), cell(x.get("statement") or x.get("title"))))

    out += ["", "## Same entity from several perspectives", ""]
    if shared:
        for t in sorted(shared):
            out.append("- %s: %s" % (t, ", ".join("%s (%s, %s)" % (x["id"], x["agent"], cell(x.get("confidence"), 12))
                                                    for x in sorted(shared[t], key=lambda x: x["id"]))))
    else:
        out.append("- none")

    groups = {}
    for e in evidence:
        groups.setdefault(s.canonical_origin(e.get("origin_key", "") or e.get("source_url", "")), []).append(e)
    out += ["", "## Evidence by origin (more than one candidate)", ""]
    multi = {k: v for k, v in groups.items() if k and len(v) > 1}
    if multi:
        out += ["| Canonical origin_key | Candidates | Raw keys differ |", "|---|---|---|"]
        for k in sorted(multi):
            raw = {e.get("origin_key", "") for e in multi[k]}
            out.append("| %s | %s | %s |" % (cell(k, 90), ", ".join(("%s %s" % (e["id"], cell(e.get("title"), 40))).strip() for e in multi[k]),
                                             "yes" if len(raw) > 1 else "no"))
    else:
        out.append("- none")

    out += ["", "## Origin already has an evidence note (reuse it)", ""]
    reuse = [(e, existing[k]) for k, es in sorted(groups.items()) if k in existing for e in es]
    out += ["- %s -> %s" % (e["id"], ", ".join(ids)) for e, ids in reuse] or ["- none"]

    out += ["", "## Repository files not keyed repo:<path>", ""]
    repo = []
    for e in evidence:
        key = e.get("origin_key", "")
        suggested = s.repo_key_for(e.get("source_url", ""), repos) if e.get("source_url") else None
        if key.startswith("repo:"):
            if s.canonical_origin(key) != key:
                repo.append("- %s: %s -> %s" % (e["id"], key, s.canonical_origin(key)))
        elif suggested:
            repo.append("- %s: %s -> %s" % (e["id"], cell(key, 80), suggested))
        elif key.startswith("observation:product:") and e.get("source_type") in s.REPO_SOURCE_TYPES:
            repo.append("- %s: %s -> repo:<path> (source_type %s)" % (e["id"], key, e.get("source_type")))
    out += repo or ["- none"]
    return "\n".join(out) + "\n"


class _Parser(argparse.ArgumentParser):
    def error(self, message):
        self.print_usage(sys.stderr)
        print("%s: error: %s" % (self.prog, message), file=sys.stderr)
        raise SystemExit(2)


def main(argv) -> int:
    c.setup_stdio()
    ap = _Parser(prog="staging-digest.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("kb")
    ap.add_argument("--run", required=True)
    ap.add_argument("--agent", action="append", default=[])
    ap.add_argument("--out")
    args = ap.parse_args(argv)
    if not c.RUN_ID_RE.match(args.run):
        ap.error("--run must look like RUN-YYYYMMDD-NN")
    kb = Path(args.kb)
    if not s.staging_files(kb, args.run):
        print("%s:1: ERROR DIGEST_NO_STAGING no staging files for %s" % (c.posix(kb / "runs" / args.run / "staging"), args.run))
        return 1
    text = digest(kb, args.run, set(args.agent))
    if args.out:
        c.write_text(Path(args.out), text)
        print("wrote %s" % c.posix(Path(args.out)))
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(c.run_main(main, sys.argv[1:]))
