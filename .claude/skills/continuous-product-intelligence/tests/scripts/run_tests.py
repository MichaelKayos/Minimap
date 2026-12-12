#!/usr/bin/env python3
"""Tests of the validators, the delta tool and the package check (stdlib unittest).

Usage: python tests/scripts/run_tests.py

Each test builds a small knowledge base of the fictional product Tallyboard in
a temporary folder (one valid KB, then exactly one mutation per negative test).
The scripts run in-process through their main() (fast); the class CommandLine
runs them as a user would, as subprocesses from a different working directory.
"""

from __future__ import annotations

import contextlib
import importlib.util
import io
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.dont_write_bytecode = True  # the scripts are loaded in-process; leave no __pycache__ behind
PACKAGE = Path(__file__).resolve().parents[2]
SCRIPTS = PACKAGE / "scripts"
sys.path.insert(0, str(SCRIPTS))
import cpi_common as c  # noqa: E402

REGISTRY = c.load_registry()
R1 = "RUN-20261201-01"
R2 = "RUN-20261208-01"
R3 = "RUN-20261215-01"
TODAY = "2026-12-11"
AGENTS = list(REGISTRY["enums"]["agent_key"])
GATES = c.gate_ids(REGISTRY)
REPORTS = list(REGISTRY["enums"]["report_kind"])


def fm(fields):
    """Render frontmatter from (key, value) pairs; a list value becomes a block list."""
    out = ["---"]
    for key, value in fields:
        if isinstance(value, list):
            if value:
                out.append("%s:" % key)
                out.extend("  - %s" % v for v in value)
            else:
                out.append("%s: []" % key)
        else:
            out.append("%s: %s" % (key, value))
    out.append("---")
    return "\n".join(out) + "\n"


def ln(target):
    return '"[[%s]]"' % target


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


# ---------------------------------------------------------------------------
# Running the scripts

_MODULES = {}


def _module(name):
    if name not in _MODULES:
        path = (PACKAGE / "tests" / name) if name == "check-package.py" else (SCRIPTS / name)
        spec = importlib.util.spec_from_file_location(name.replace("-", "_")[:-3], path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        _MODULES[name] = mod
    return _MODULES[name]


def call(name, *args):
    """Run a script's main in-process; returns (exit code, stdout, stderr)."""
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            code = c.run_main(_module(name).main, [str(a) for a in args])
        except SystemExit as exc:  # argparse usage errors
            code = exc.code
    return code, out.getvalue(), err.getvalue()


def run_script(name, *args, cwd=None):
    """Run a script as a subprocess, as a user would."""
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
    proc = subprocess.run([sys.executable, str(SCRIPTS / name)] + [str(a) for a in args],
                          cwd=cwd, capture_output=True, text=True, encoding="utf-8", env=env)
    return proc.returncode, proc.stdout, proc.stderr


# ---------------------------------------------------------------------------
# The fixture knowledge base

SCORES = ["score_user_impact", "score_severity", "score_recurrence", "score_evidence", "score_alignment",
          "score_market_expectation", "score_competitive_urgency", "score_differentiation",
          "score_business_value", "score_risk_reduction"]

ENTITIES = {
    # id: (folder, type, status, extra fields, extra body)
    "SEG-0001": ("segments", "segment", "validated", [("segment_kind", "segment"), ("evidence", [ln("EV-0001")])], ""),
    "CMP-0001": ("competitors", "competitor", "active", [
        ("category", "direct"), ("licensing", "commercial"), ("website", "https://example.com/rival"),
        ("discovered_by", "config-seed"), ("last_release_seen", "unknown"), ("evidence", [ln("EV-0002")])], ""),
    "CAP-0001": ("capabilities", "capability", "active", [
        ("domain", "Planning"), ("class", "table-stakes"), ("product_state", "available"),
        ("product_release_status", "released"), ("evidence", [ln("EV-0002")])],
        "## Competitor states\n\n| Competitor | State | Evidence | As of |\n|---|---|---|---|\n"
        "| [[CMP-0001]] | available | [[EV-0002]], [[EV-0001\\|forum]] | 2026-12-01 |\n\n"),
    "UP-0001": ("user-problems", "user-problem", "confirmed", [
        ("segments", [ln("SEG-0001")]), ("jtbd", "Plan the team's week"), ("severity", "high"),
        ("frequency", "recurring"), ("independent_sources", "2"),
        ("evidence", [ln("EV-0001"), ln("EV-0002")])], ""),
    "FR-0001": ("feature-requests", "feature-request", "open", [
        ("problems", [ln("UP-0001")]), ("request_count", "2"), ("channels", ["forum"]),
        ("strategic_fit", "strong"), ("evidence", [ln("EV-0001")])], ""),
    "GAP-0001": ("gaps", "gap", "open", [
        ("gap_type", "functional"), ("segments", [ln("SEG-0001")]), ("problems", [ln("UP-0001")]),
        ("severity", "high"), ("current_state", "No recurring tasks"), ("desired_state", "Recurring tasks per board"),
        ("validation", "Interview five teams"), ("priority_class", "high-priority"), ("attractiveness", "high")]
        + [(s, "2") for s in SCORES] + [("evidence", [ln("EV-0001")]), ("capabilities", [ln("CAP-0001")])], ""),
    "OPP-0001": ("opportunities", "opportunity", "identified", [
        ("problems", [ln("UP-0001")]), ("segments", [ln("SEG-0001")]), ("strategic_alignment", "strong"),
        ("priority_class", "needs-validation"), ("attractiveness", "medium")]
        + [(s, "unknown") for s in SCORES] + [("evidence", [ln("EV-0001")])], ""),
    "MS-0001": ("market-signals", "market-signal", "emerging", [
        ("signal_type", "trend"), ("durability", "emerging"), ("origin", "external"), ("evidence", [ln("EV-0002")])], ""),
    "EV-0001": ("evidence", "evidence", "current", [
        ("source_url", "https://example.com/forum/1"), ("source_type", "community-discussion"),
        ("publisher", '"Example Forum"'), ("published", "2026-11-20"), ("retrieved", "2026-12-01"),
        ("subjects", [ln("UP-0001")]), ("evidence_class", "direct-user-statement"),
        ("origin_key", "https://example.com/forum/1"), ("claim_kind", "descriptive")], ""),
    "EV-0002": ("evidence", "evidence", "current", [
        ("source_url", "https://example.com/rival/changelog"), ("source_type", "release-notes"),
        ("publisher", "Rival"), ("published", "unknown"), ("retrieved", "2026-12-01"),
        ("subjects", [ln("CMP-0001")]), ("evidence_class", "verified-fact"),
        ("origin_key", "https://example.com/rival/changelog")], ""),
    "REC-0001": ("recommendations", "recommendation", "proposed", [
        ("priority_class", "high-priority"), ("addresses", [ln("GAP-0001")]), ("evidence", [ln("EV-0001")])], ""),
    "BLC-0001": ("backlog-candidates", "backlog-candidate", "proposal", [
        ("candidate_kind", "delivery"), ("recommendation", ln("REC-0001")), ("problems", [ln("UP-0001")]),
        ("evidence", [ln("EV-0001")]), ("requires_po_review", "true")], ""),
    "DEC-0001": ("decisions", "decision", "proposed", [
        ("decided_by", "unknown"), ("decided_on", "unknown"), ("decision_source", "unknown"),
        ("recommendations", [ln("REC-0001")])], ""),
}


def entity_text(nid):
    folder, t, status, extra, body = ENTITIES[nid]
    fields = [("id", nid), ("type", t), ("title", "Tallyboard %s" % nid), ("status", status),
              ("first_observed", "2026-12-01"), ("last_reviewed", "2026-12-01"), ("last_run", ln(R1)),
              ("delta", "new"), ("confidence", "medium")] + extra
    return fm(fields) + "\n# %s Tallyboard %s\n\n[fact] Seen in the evidence ([[EV-0001]]).\n\n%s## History\n\n- 2026-12-01 [[%s]] new: created.\n" % (
        nid, nid, body, R1)


def manifest_text(run, status="completed", mode="baseline", depth="standard", step="28", previous="none",
                  completed=None, passed=None, failed=None, planned=None, done=None, carried=None,
                  execution="parallel-subagents"):
    planned = AGENTS if planned is None else planned
    return fm([
        ("id", run), ("type", "research-run"), ("title", '"Run %s"' % run), ("status", status),
        ("mode", mode), ("depth", depth), ("started", "2026-12-01"),
        ("completed", completed or ("2026-12-01" if status.startswith("completed") else "none")),
        ("previous_run", previous), ("baseline", ln("PB-20261201-01")), ("window_start", "none"),
        ("window_end", "2026-12-01"), ("focus", "none"), ("execution", execution),
        ("current_step", step), ("agents_planned", planned), ("agents_completed", planned if done is None else done),
        ("agents_failed", []), ("agents_unavailable", []), ("agents_carried_forward", carried or []),
        ("gates_passed", GATES if passed is None else passed), ("gates_failed", failed or []), ("gates_waived", []),
    ]) + "\n# %s\n\n## Step log\n\n- 2026-12-01 step 1 done.\n\n## Agent log\n\n- all agents complete.\n" % run


def add_run_files(kb, run, kinds=REPORTS, agents=AGENTS):
    for agent in agents:
        sid = "STG-%s-%s" % (run, agent)
        write(kb / "runs" / run / "staging" / ("%s.md" % sid), fm([
            ("id", sid), ("type", "staging"), ("title", "Staging %s" % agent), ("status", "complete"),
            ("agent", agent), ("run", ln(run)), ("attempt", "1"), ("sources_unavailable", [])])
            + "\n# %s\n\n## Findings\n\n### %s-F001 Example\n\n- evidence: %s-E001\n" % (sid, agent.upper(), agent.upper()))
    for kind in kinds:
        rid = "%s-%s" % (run, kind)
        write(kb / "runs" / run / "reports" / ("%s.md" % rid), fm([
            ("id", rid), ("type", "report"), ("title", '"%s"' % kind), ("status", "final"),
            ("report_kind", kind), ("run", ln(run)), ("created", "2026-12-01")])
            + "\n# %s\n\n[fact] Gap [[GAP-0001]] is open.\n" % rid)


BASELINE_TABLE = ("\n# PB-20261201-01\n\n## Capability status\n\n| Capability | Release status | Basis | Evidence |\n"
                  "|---|---|---|---|\n| [[CAP-0001]] | released | changelog 1.0.0 | [[EV-0002]] |\n")


def build_kb(kb: Path):
    for nid, spec in ENTITIES.items():
        write(kb / spec[0] / ("%s.md" % nid), entity_text(nid))
    write(kb / "baselines" / "PB-20261201-01.md", fm([
        ("id", "PB-20261201-01"), ("type", "product-baseline"), ("title", "Baseline 2026-12-01"),
        ("status", "final"), ("run", ln(R1)), ("inspected_on", "2026-12-01"),
        ("repository", "https://example.com/tallyboard.git"), ("branch", "main"), ("commit", "abc1234"),
        ("release", "1.0.0"), ("release_basis", "tagged-release"), ("previous_baseline", "none"), ("prs_considered", []),
        ("sources_inspected", ["README.md"]), ("sources_unavailable", [])]) + BASELINE_TABLE)
    write(kb / "runs" / R1 / ("%s.md" % R1), manifest_text(R1))
    write(kb / "html" / ("%s.html" % R1), "<!DOCTYPE html>\n")
    add_run_files(kb, R1)
    write(kb / "README.md", "# Tallyboard knowledge base\n\nSee [[GAP-0099]] (README is not validated).\n")


# A built and snapshotted KB, copied for each test (building it once keeps the suite fast).
_TEMPLATE_KB = None


def template_kb() -> Path:
    global _TEMPLATE_KB
    if _TEMPLATE_KB is None:
        root = Path(tempfile.mkdtemp(prefix="cpi-template-"))
        build_kb(root / "kb")
        code, out, err = call("generate-delta.py", "snapshot", root / "kb", "--run", R1, "--today", "2026-12-01", "--force")
        assert code == 0, out + err
        _TEMPLATE_KB = root / "kb"
    return _TEMPLATE_KB


def tearDownModule():
    if _TEMPLATE_KB is not None:
        shutil.rmtree(_TEMPLATE_KB.parent, ignore_errors=True)


class KBTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="cpi-test-"))
        self.kb = self.tmp / "kb"
        shutil.copytree(template_kb(), self.kb)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    # helpers
    def path_of(self, nid):
        return self.kb / ENTITIES[nid][0] / ("%s.md" % nid)

    def manifest(self, run=R1):
        return self.kb / "runs" / run / ("%s.md" % run)

    def edit(self, path, old, new, count=1):
        text = c.read_text(path)
        self.assertIn(old, text, "%s not in %s" % (old, path))
        write(path, text.replace(old, new, count))

    def research(self, *extra):
        return call("validate-research.py", self.kb, "--today", TODAY, *extra)

    def assertFails(self, result, code_name):
        code, out, err = result
        self.assertEqual(code, 1, out + err)
        self.assertIn(" ERROR %s " % code_name, out, err)

    def assertPasses(self, result, warning=None):
        code, out, err = result
        self.assertEqual(code, 0, out + err)
        if warning:
            self.assertIn(" WARN %s " % warning, out)

    def start_run(self, run, previous, step="21", status="in-progress", mode="incremental", depth="light", **kw):
        if mode == "incremental" and depth == "light" and "planned" not in kw:
            kw["planned"] = ["competitive", "voc", "review"]
            kw.setdefault("carried", [a for a in AGENTS if a not in kw["planned"]])
        write(self.manifest(run), manifest_text(run, status=status, mode=mode, depth=depth, step=step,
                                                previous=ln(previous), **kw))
        if step == "28":
            write(self.kb / "html" / ("%s.html" % run), "<!DOCTYPE html>\n")

    def touch(self, nid, run, delta, replacements=(), history=True):
        path = self.path_of(nid)
        text = c.read_text(path)
        for old, new in replacements:
            self.assertIn(old, text)
            text = text.replace(old, new, 1)
        note = c.Note(path)
        text = text.replace('last_run: "[[%s]]"' % note.links("last_run")[0], 'last_run: "[[%s]]"' % run, 1)
        text = text.replace("\ndelta: %s\n" % note.get("delta"), "\ndelta: %s\n" % delta, 1)
        text = text.replace("last_reviewed: 2026-12-01", "last_reviewed: 2026-12-08", 1)
        if history:
            text = text.replace("## History\n\n", "## History\n\n- 2026-12-08 [[%s]] %s: reviewed.\n" % (run, delta), 1)
        write(path, text)

    def diff(self, run, *extra):
        return call("generate-delta.py", "diff", self.kb, "--run", run, *extra)

    def snapshot(self, run, *extra):
        return call("generate-delta.py", "snapshot", self.kb, "--run", run, "--today", "2026-12-08", *extra)

    def complete_run(self, run, previous, mode="incremental", depth="standard", touch_all=True):
        """A completed second run whose files and snapshot are in place."""
        self.start_run(run, previous, step="28", status="completed", mode=mode, depth=depth)
        agents = c.perspective_codes(REGISTRY, mode, depth)
        planned = [a for a in AGENTS if agents.get(a) == "M"] if depth == "light" else AGENTS
        add_run_files(self.kb, run, kinds=c.required_report_kinds(REGISTRY, mode, depth, True), agents=planned)
        if touch_all:
            for nid in ENTITIES:
                self.touch(nid, run, "unchanged")


class CommandLine(unittest.TestCase):
    """The scripts as subprocesses: exit codes, output format, any working directory."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="cpi-cli-"))
        cls.kb = cls.tmp / "kb"
        shutil.copytree(template_kb(), cls.kb)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def test_valid_kb_from_other_cwd(self):
        code, out, err = run_script("validate-research.py", self.kb, "--today", TODAY, cwd=self.tmp)
        self.assertEqual(code, 0, out + err)
        self.assertIn("0 error(s), 0 warning(s)", err)
        self.assertEqual(run_script("validate-references.py", self.kb, cwd=self.tmp)[0], 0)
        self.assertEqual(run_script("validate-frontmatter.py", self.kb / "gaps" / "GAP-0001.md", cwd=self.tmp)[0], 0)
        code, out, err = run_script("generate-delta.py", "diff", self.kb, "--run", R1, cwd=self.tmp)
        self.assertEqual(code, 0, out + err)
        self.assertIn("## New (%d)" % len(ENTITIES), out)

    def test_usage_errors_exit_2(self):
        self.assertEqual(run_script("validate-frontmatter.py", cwd=self.tmp)[0], 2)
        self.assertEqual(run_script("validate-references.py", self.tmp / "nope", cwd=self.tmp)[0], 2)
        self.assertEqual(run_script("validate-research.py", cwd=self.tmp)[0], 2)
        self.assertEqual(run_script("generate-delta.py", "diff", self.kb, cwd=self.tmp)[0], 2)

    def test_error_line_format(self):
        bad = self.tmp / "bad.md"
        write(bad, "---\nid: X\ntitle: ~\n---\n")
        code, out, err = run_script("validate-frontmatter.py", bad, cwd=self.tmp)
        self.assertEqual(code, 1)
        self.assertRegex(out, r"(?m)^.*bad\.md:3: ERROR FM_NULL ")


class ValidKB(KBTestCase):
    def test_valid_kb_passes_all_validators(self):
        code, out, err = self.research()
        self.assertEqual(code, 0, out + err)
        self.assertIn("0 error(s), 0 warning(s)", err)
        self.assertEqual(call("validate-frontmatter.py", self.kb)[0], 0)
        self.assertEqual(call("validate-references.py", self.kb)[0], 0)

    def test_usage_errors_exit_2(self):
        self.assertEqual(call("validate-research.py", self.kb, "--run", "R1")[0], 2)
        self.assertEqual(call("validate-research.py")[0], 2)
        self.assertEqual(call("generate-delta.py", "diff", self.kb)[0], 2)

    def test_internal_error_exits_3(self):
        with mock.patch.object(c, "load_notes", side_effect=RuntimeError("boom")):
            code, out, err = self.research()
        self.assertEqual(code, 3)
        self.assertIn("internal error: RuntimeError: boom", err)

    def test_in_progress_run_at_step_24_passes(self):
        self.start_run(R2, R1, step="24")
        add_run_files(self.kb, R2, kinds=c.required_report_kinds(REGISTRY, "incremental", "light", False),
                      agents=["competitive", "voc", "review"])
        self.assertPasses(self.research("--run", R2))

    def test_review_exempt_before_step_14(self):
        self.start_run(R2, R1, step="10", done=["competitive", "voc"])
        add_run_files(self.kb, R2, kinds=(), agents=["competitive", "voc"])
        self.assertPasses(self.research("--run", R2))
        self.edit(self.manifest(R2), "current_step: 10", "current_step: 14")
        self.assertFails(self.research("--run", R2), "RUN_AGENT_UNACCOUNTED")

    def test_stale_evidence_warns(self):
        self.assertPasses(call("validate-research.py", self.kb, "--today", "2027-12-11"), "RES_STALE_EVIDENCE")

    def test_freshness_counts_from_last_reviewed(self):
        # EV-0001 retrieved 2026-12-01, revalidated 2027-11-01: fresh on 2027-12-11, EV-0002 still stale.
        self.edit(self.path_of("EV-0001"), "last_reviewed: 2026-12-01", "last_reviewed: 2027-11-01")
        code, out, err = call("validate-research.py", self.kb, "--today", "2027-12-11")
        self.assertEqual(code, 0, out + err)
        self.assertNotIn("EV-0001.md:", out)
        self.assertIn("EV-0002.md:", out)


class FrontmatterChecks(KBTestCase):
    def test_bad_enum_fails(self):
        self.edit(self.path_of("GAP-0001"), "severity: high", "severity: huge")
        self.assertFails(call("validate-frontmatter.py", self.kb), "FM_ENUM")

    def test_bad_status_fails(self):
        self.edit(self.path_of("GAP-0001"), "status: open", "status: closed")
        self.assertFails(self.research(), "FM_STATUS")

    def test_unquoted_wikilink_fails(self):
        self.edit(self.path_of("GAP-0001"), 'last_run: "[[%s]]"' % R1, "last_run: [[%s]]" % R1)
        self.assertFails(call("validate-frontmatter.py", self.kb), "FM_UNQUOTED_WIKILINK")

    def test_unquoted_wikilink_list_item_is_one_error(self):
        self.edit(self.path_of("MS-0001"), '  - "[[EV-0002]]"', "  - [[EV-0002]]")
        code, out, err = self.research()
        self.assertEqual(code, 1)
        errors = [l for l in out.splitlines() if " ERROR " in l]
        self.assertEqual(len(errors), 1, out)
        self.assertIn("FM_UNQUOTED_WIKILINK", errors[0])

    def test_id_must_equal_filename(self):
        self.edit(self.path_of("GAP-0001"), "id: GAP-0001", "id: GAP-0002")
        self.assertFails(call("validate-frontmatter.py", self.kb), "FM_ID_FILENAME")

    def test_bad_table_enum_fails(self):
        self.edit(self.path_of("CAP-0001"), "| [[CMP-0001]] | available |", "| [[CMP-0001]] | shipped |")
        self.assertFails(call("validate-frontmatter.py", self.kb), "TABLE_ENUM")

    def test_missing_required_field_fails(self):
        self.edit(self.path_of("GAP-0001"), "validation: Interview five teams\n", "")
        self.assertFails(self.research(), "FM_MISSING_FIELD")

    def test_unknown_field_warns(self):
        self.edit(self.path_of("GAP-0001"), "validation: Interview five teams\n", "validation: Interview five teams\nowner: Ana\n")
        self.assertPasses(self.research(), "FM_UNKNOWN_FIELD")

    def test_bad_new_enums_fail(self):
        self.edit(self.path_of("EV-0001"), "claim_kind: descriptive", "claim_kind: advert")
        self.edit(self.kb / "baselines" / "PB-20261201-01.md", "release_basis: tagged-release", "release_basis: main")
        code, out, err = call("validate-frontmatter.py", self.kb)
        self.assertEqual(code, 1)
        self.assertIn("claim_kind 'advert'", out)
        self.assertIn("release_basis 'main'", out)

    def test_invalid_utf8_is_fm_encoding_per_note(self):
        with open(self.path_of("MS-0001"), "ab") as fh:
            fh.write(b"\n\xff\xfe broken\n")
        self.edit(self.path_of("GAP-0001"), "severity: high", "severity: huge")
        code, out, err = self.research()
        self.assertEqual(code, 1, out + err)
        self.assertIn("MS-0001.md:1: ERROR FM_ENCODING ", out)
        self.assertIn("GAP-0001.md", out)  # the other notes are still validated
        self.assertNotIn("internal error", err)


class ParserUnit(unittest.TestCase):
    """The flat-subset parser, in-process."""

    def errors(self, line):
        return [e[1] for e in c.parse_frontmatter("---\nid: X\n%s\n---\nbody\n" % line).errors]

    def value(self, line, key="v"):
        parsed = c.parse_frontmatter("---\n%s\n---\n" % line)
        self.assertEqual(parsed.errors, [], line)
        return parsed.data[key]

    def test_rejects_flat_subset_violations(self):
        cases = {
            "evidence: [a, b]": "FM_INLINE_LIST",
            "meta:\n  owner: Ana": "FM_NESTED_MAP",
            "notes: |": "FM_MULTILINE",
            "ref: &a x": "FM_ANCHOR",
            "title:\tx": "FM_TAB",
            "link: [[EV-0001]]": "FM_UNQUOTED_WIKILINK",
            "title: a: b": "FM_NEEDS_QUOTES",
            "title:": "FM_EMPTY_VALUE",
            "title: ~": "FM_NULL",
            "title: null": "FM_NULL",
            "title: NULL": "FM_NULL",
            "title: - x": "FM_NEEDS_QUOTES",
            "title: ? x": "FM_NEEDS_QUOTES",
            "title: -": "FM_NEEDS_QUOTES",
            "list:\n  - a\n    - b": "FM_INDENT",
            "list:\n  - a\n- b": "FM_INDENT",
            "list:\n  - ~": "FM_NULL",
            "title: a\x00b": "FM_CHAR",
            "title: a\u2028b": "FM_CHAR",
            "title: a\u2029b": "FM_CHAR",
            'title: "a\\u2028b"': "FM_CHAR",
            'title: "a\\qb"': "FM_QUOTE",
            'title: "C:\\Users"': "FM_QUOTE",
            'title: "a\\x4"': "FM_QUOTE",
            'title: "a" b': "FM_QUOTE",
            "title: 'it's'": "FM_QUOTE",
        }
        for line, code in cases.items():
            self.assertIn(code, self.errors(line), repr(line))

    def test_accepts_and_decodes(self):
        self.assertEqual(self.value('v: "a\\"b\\\\c\\td\\u00e9\\x41\\/"'), 'a"b\\c\td\u00e9A/')
        self.assertEqual(self.value("v: 'it''s \\n'"), "it's \\n")
        self.assertEqual(self.value('v: "a: b"'), "a: b")
        self.assertEqual(self.value("v: []"), [])
        self.assertEqual(self.value('v:\n  - "[[EV-1|alias]]"\n  - b'), ["[[EV-1|alias]]", "b"])
        self.assertEqual(self.value('v:\n- a\n- b'), ["a", "b"])
        self.assertEqual(self.value("v: 3-a"), "3-a")
        self.assertEqual(self.value("v: none"), "none")

    def test_unquoted_wikilink_item_is_one_error(self):
        parsed = c.parse_frontmatter('---\nid: X\nev:\n  - [[EV-1]]\n  - "[[EV-2]]"\n---\n')
        self.assertEqual([e[1] for e in parsed.errors], ["FM_UNQUOTED_WIKILINK"])
        self.assertIsNone(parsed.data["ev"])
        parsed = c.parse_frontmatter('---\nid: X\nev:\n  - [[EV-1]]\n---\n')
        self.assertEqual([e[1] for e in parsed.errors], ["FM_UNQUOTED_WIKILINK"])


class HashUnit(unittest.TestCase):
    """The snapshot content hash, in-process."""

    def test_ignores_volatile_parts_and_line_endings(self):
        text = entity_text("GAP-0001")
        touched = text.replace("delta: new", "delta: unchanged").replace("last_reviewed: 2026-12-01", "last_reviewed: 2026-12-09") \
            .replace("## History\n\n", "## History\n\n- 2026-12-09 [[X]] unchanged.\n")
        self.assertEqual(c.note_hash(text), c.note_hash(touched))
        self.assertEqual(c.note_hash(text), c.note_hash(text.replace("\n", "\r\n")))
        self.assertEqual(c.note_hash(text), c.note_hash("\ufeff" + text))
        self.assertNotEqual(c.note_hash(text), c.note_hash(text.replace("No recurring", "No repeating")))

    def test_uses_parsed_sorted_frontmatter(self):
        text = entity_text("GAP-0001")
        reordered = text.replace("severity: high\n", "").replace("gap_type: functional\n", "gap_type: functional\nseverity: high\n")
        self.assertNotEqual(text, reordered)
        self.assertEqual(c.note_hash(text), c.note_hash(reordered))
        self.assertEqual(c.note_hash(text), c.note_hash(text.replace("title: Tallyboard GAP-0001", 'title: "Tallyboard GAP-0001"')))
        self.assertEqual(c.note_hash(text), c.note_hash(text.replace("current_state: No recurring tasks", "current_state:   No recurring tasks")))
        self.assertNotEqual(c.note_hash(text), c.note_hash(text.replace("title: Tallyboard GAP-0001", "title: Tallyboard  GAP-0001")))

    def test_history_removal_is_code_aware(self):
        base = "---\nid: GAP-0001\n---\n\n# GAP-0001\n\n%s\n## History\n\n- %s\n"
        fenced = "```\n## History\n```\n"
        self.assertNotEqual(c.note_hash(base % (fenced + "keep A", "x")), c.note_hash(base % (fenced + "keep B", "x")))
        self.assertEqual(c.note_hash(base % ("text", "a")), c.note_hash(base % ("text", "b")))
        history_with_code = "---\nid: X\n---\n\nbody\n\n## History\n\n```\n## Notes\n```\n- %s\n"
        self.assertEqual(c.note_hash(history_with_code % "a"), c.note_hash(history_with_code % "b"))

    def test_history_entries(self):
        note = c.parse_frontmatter("---\nid: X\n---\n\n## History\n\n- 2026-12-08 [[R2]] changed: see [[R1]].\n"
                                   "```\n- 2026-12-08 [[R2]] in code\n```\n- 2026-12-01 [[R1]] new.\n\n## After\n\n- [[R2]]\n")
        self.assertEqual([t for t, _l in c.history_entries(note)], ["R2", "R1"])


class ReferenceChecks(KBTestCase):
    def test_dangling_link_fails(self):
        self.edit(self.path_of("REC-0001"), ln("GAP-0001"), ln("GAP-0099"))
        self.assertFails(call("validate-references.py", self.kb), "REF_UNRESOLVED")

    def test_dangling_body_link_fails_but_code_is_skipped(self):
        self.edit(self.path_of("GAP-0001"), "## History", "```\n[[GAP-0098]]\n```\n\nSee `[[GAP-0097]]` and [[GAP-0099#Notes|x]].\n\n## History")
        code, out, err = call("validate-references.py", self.kb)
        self.assertEqual(code, 1)
        self.assertIn("[[GAP-0099]]", out)
        self.assertNotIn("GAP-0098", out)
        self.assertNotIn("GAP-0097", out)

    def test_duplicate_id_fails(self):
        shutil.copy(self.path_of("GAP-0001"), self.kb / "opportunities" / "GAP-0001.md")
        self.assertFails(call("validate-references.py", self.kb), "REF_DUPLICATE_ID")

    def test_provisional_id_in_living_note_fails(self):
        self.edit(self.path_of("GAP-0001"), "[fact] Seen", "[fact] VOC-F003 seen")
        self.assertFails(call("validate-references.py", self.kb), "REF_PROVISIONAL_ID")

    def test_provisional_id_in_manifest_merge_map_passes(self):
        self.edit(self.manifest(), "## Step log", "## Merge map\n\n- VOC-F003 -> UP-0001 (existing)\n- VOC-E001 -> EV-0001 (existing)\n\n## Step log")
        self.assertEqual(call("validate-references.py", self.kb)[0], 0)

    def test_superseded_by_target_and_status(self):
        self.edit(self.path_of("GAP-0001"), "confidence: medium", 'confidence: medium\nsuperseded_by: "[[GAP-0042]]"')
        self.assertFails(call("validate-references.py", self.kb), "REF_TARGET_MISSING")
        self.edit(self.path_of("GAP-0001"), "GAP-0042", "OPP-0001")
        code, out, err = call("validate-references.py", self.kb)
        self.assertEqual(code, 0, out + err)
        self.assertIn(" WARN REF_SUPERSEDED_STATUS ", out)

    def test_typed_note_outside_known_folders_warns(self):
        text = c.read_text(self.path_of("GAP-0001")).replace("GAP-0001", "GAP-0002")
        write(self.kb / "gaps" / "archive" / "GAP-0002.md", text)
        write(self.kb / "notes" / "GAP-0003.md", text.replace("GAP-0002", "GAP-0003"))
        write(self.kb / ".obsidian" / "GAP-0004.md", text.replace("GAP-0002", "GAP-0004"))
        write(self.kb / "notes" / "dashboard.md", "# Dashboard\n")
        code, out, err = self.research()
        self.assertEqual(code, 0, out + err)
        self.assertEqual(out.count(" WARN REF_UNDISCOVERED "), 2, out)
        self.assertIn("gaps/archive/GAP-0002.md", out)
        self.assertNotIn("GAP-0004", out)


class ResearchChecks(KBTestCase):
    def test_completed_with_failed_gate_fails(self):
        self.edit(self.manifest(), "  - QG-05\n", "")
        self.edit(self.manifest(), "gates_failed: []", "gates_failed:\n  - QG-05")
        self.assertFails(self.research(), "RUN_STATUS_GATES")

    def test_completed_with_waiver_needs_limitations(self):
        self.edit(self.manifest(), "  - QG-05\n", "")
        self.edit(self.manifest(), "gates_waived: []", "gates_waived:\n  - QG-05")
        self.assertFails(self.research(), "RUN_STATUS_GATES")
        self.edit(self.manifest(), "status: completed", "status: completed-with-limitations")
        self.assertPasses(self.research())

    def test_capability_state_inconsistency_fails(self):
        self.edit(self.path_of("CAP-0001"), "product_release_status: released", "product_release_status: planned")
        self.assertFails(self.research(), "RES_CAPABILITY_STATE")

    def test_own_product_state_not_applicable_fails(self):
        self.edit(self.path_of("CAP-0001"), "product_state: available", "product_state: not-applicable")
        self.assertFails(self.research(), "RES_CAPABILITY_STATE")

    def test_backlog_candidate_without_po_review_fails(self):
        self.edit(self.path_of("BLC-0001"), "requires_po_review: true", "requires_po_review: false")
        self.assertFails(self.research(), "RES_PO_REVIEW")

    def decide(self, nid="DEC-0001", link=None):
        self.edit(self.path_of(nid), "status: proposed", "status: decided")
        self.edit(self.path_of(nid), "decided_by: unknown", "decided_by: product owner")
        self.edit(self.path_of(nid), "decision_source: unknown", 'decision_source: "https://example.com/issues/12"')
        if link:
            self.edit(self.path_of(nid), "decision_source:", "related:\n  - %s\ndecision_source:" % ln(link))

    def test_po_accepted_requires_decision_on_the_candidate(self):
        self.edit(self.path_of("BLC-0001"), "status: proposal", "status: po-accepted")
        self.assertFails(self.research(), "RES_NO_DECISION")
        # A decided DEC on the recommendation does not decide the candidate.
        self.decide()
        self.assertFails(self.research(), "RES_NO_DECISION")
        self.edit(self.path_of("DEC-0001"), "recommendations:", 'backlog_candidates:\n  - "[[BLC-0001]]"\nrecommendations:')
        self.assertPasses(self.research())
        self.edit(self.path_of("DEC-0001"), 'backlog_candidates:\n  - "[[BLC-0001]]"\n', "")
        self.edit(self.path_of("BLC-0001"), "requires_po_review: true", 'requires_po_review: true\ndecision: "[[DEC-0001]]"')
        self.assertPasses(self.research())
        self.edit(self.path_of("DEC-0001"), "status: decided", "status: proposed")
        self.assertFails(self.research(), "RES_NO_DECISION")

    def test_exported_requires_external_ref(self):
        self.decide(link="BLC-0001")
        self.edit(self.path_of("BLC-0001"), "status: proposal", "status: exported")
        self.assertFails(self.research(), "RES_EXTERNAL_REF")
        self.edit(self.path_of("BLC-0001"), "requires_po_review: true", 'requires_po_review: true\nexternal_ref: "TB-512"')
        self.assertPasses(self.research())

    def test_accepted_recommendation_needs_decision(self):
        self.edit(self.path_of("REC-0001"), "status: proposed", "status: accepted")
        self.assertFails(self.research(), "RES_NO_DECISION")
        self.edit(self.path_of("REC-0001"), "addresses:", 'decision: "[[DEC-0001]]"\naddresses:')
        self.assertFails(self.research(), "RES_NO_DECISION")
        self.decide()
        self.assertPasses(self.research())

    def test_human_only_statuses_of_gap_request_opportunity(self):
        cases = [("GAP-0001", "status: open", "status: accepted"),
                 ("FR-0001", "status: open", "status: declined"),
                 ("OPP-0001", "status: identified", "status: in-delivery")]
        for nid, old, new in cases:
            self.edit(self.path_of(nid), old, new)
            self.assertFails(self.research(), "RES_NO_DECISION")
            self.decide(link=nid)
            self.assertPasses(self.research())
            self.edit(self.path_of(nid), new, old)
            write(self.path_of("DEC-0001"), entity_text("DEC-0001"))
        # The entity's own decision field works too.
        self.edit(self.path_of("GAP-0001"), "status: open", "status: wont-address")
        self.decide()
        self.assertFails(self.research(), "RES_NO_DECISION")
        self.edit(self.path_of("GAP-0001"), "validation:", 'decision: "[[DEC-0001]]"\nvalidation:')
        self.assertPasses(self.research())

    def test_human_only_priority_class(self):
        self.edit(self.path_of("OPP-0001"), "priority_class: needs-validation", "priority_class: deferred")
        self.assertFails(self.research(), "RES_NO_DECISION")
        self.decide(link="OPP-0001")
        self.assertPasses(self.research())

    def test_delivery_candidate_needs_validated_recommendation(self):
        self.edit(self.path_of("REC-0001"), "priority_class: high-priority", "priority_class: needs-validation")
        self.assertFails(self.research(), "RES_DELIVERY_UNVALIDATED")
        self.edit(self.path_of("BLC-0001"), "candidate_kind: delivery", "candidate_kind: discovery")
        self.assertPasses(self.research())

    def test_delivery_candidate_needs_confidence(self):
        self.edit(self.path_of("BLC-0001"), "confidence: medium", "confidence: low")
        self.assertFails(self.research(), "RES_DELIVERY_UNVALIDATED")
        self.edit(self.path_of("BLC-0001"), "candidate_kind: delivery", "candidate_kind: discovery")
        self.assertPasses(self.research())
        self.edit(self.path_of("BLC-0001"), "candidate_kind: discovery\n", "")
        self.assertFails(self.research(), "FM_MISSING_FIELD")

    def test_finding_without_evidence_fails(self):
        self.edit(self.path_of("MS-0001"), 'evidence:\n  - "[[EV-0002]]"', "evidence: []")
        self.assertFails(self.research(), "RES_NO_EVIDENCE")
        self.edit(self.path_of("MS-0001"), "status: emerging", "status: refuted")
        self.assertPasses(self.research())

    def test_completed_run_requires_step_28(self):
        self.edit(self.manifest(), "current_step: 28", "current_step: 26")
        self.assertFails(self.research(), "RUN_STEP")

    def test_step_27_is_legacy_warning(self):
        # Runs finished under the earlier 27-step procedure stay valid, with a warning.
        self.edit(self.manifest(), "current_step: 28", "current_step: 27")
        self.assertPasses(self.research(), "RUN_STEP_LEGACY")

    def test_step_28_requires_html_report(self):
        os.remove(self.kb / "html" / ("%s.html" % R1))
        self.assertFails(self.research(), "RUN_HTML_MISSING")

    def test_unknown_agent_and_gate_fail(self):
        self.edit(self.manifest(), "agents_carried_forward: []", "agents_carried_forward:\n  - pricing")
        self.assertFails(self.research(), "RUN_UNKNOWN_AGENT")
        self.edit(self.manifest(), "gates_waived: []", "gates_waived:\n  - QG-20")
        self.assertFails(self.research(), "RUN_UNKNOWN_GATE")

    def test_resolved_gap_needs_resolved_by(self):
        self.edit(self.path_of("GAP-0001"), "status: open", "status: resolved")
        self.assertFails(self.research(), "RES_RESOLVED_BY")

    def test_resolved_gap_needs_released_capability_in_named_baseline(self):
        self.edit(self.path_of("GAP-0001"), "status: open", "status: resolved\nresolved_by: Release 1.0.0")
        self.assertFails(self.research(), "RES_RESOLVED_BASELINE")
        self.edit(self.path_of("GAP-0001"), "resolved_by: Release 1.0.0", 'resolved_by: "1.0.0 (PB-20990101-01)"')
        self.assertFails(self.research(), "RES_RESOLVED_BASELINE")
        self.edit(self.path_of("GAP-0001"), "PB-20990101-01", "PB-20261201-01")
        self.assertPasses(self.research())
        self.edit(self.kb / "baselines" / "PB-20261201-01.md", "| [[CAP-0001]] | released |", "| [[CAP-0001]] | proposed-in-pr |")
        self.assertFails(self.research(), "RES_RESOLVED_NOT_RELEASED")

    def test_capability_touched_by_run_matches_baseline(self):
        self.edit(self.kb / "baselines" / "PB-20261201-01.md", "| [[CAP-0001]] | released |", "| [[CAP-0001]] | planned |")
        self.assertFails(self.research(), "RUN_RELEASE_STATUS")
        self.edit(self.kb / "baselines" / "PB-20261201-01.md", "| [[CAP-0001]] | planned | changelog 1.0.0 | [[EV-0002]] |\n", "")
        self.assertFails(self.research(), "RUN_RELEASE_STATUS")

    def test_capability_not_touched_by_run_is_not_compared(self):
        self.complete_run(R2, R1, touch_all=False)
        for nid in ENTITIES:
            if nid != "CAP-0001":
                self.touch(nid, R2, "unchanged")
        self.edit(self.kb / "baselines" / "PB-20261201-01.md", "| [[CAP-0001]] | released |", "| [[CAP-0001]] | planned |")
        code, out, err = self.research("--run", R2)
        self.assertNotIn("RUN_RELEASE_STATUS", out)

    def test_missing_report_and_snapshot_fail(self):
        os.remove(self.kb / "runs" / R1 / "reports" / ("%s-scorecard.md" % R1))
        self.assertFails(self.research(), "RUN_REPORT_MISSING")
        os.remove(self.kb / "runs" / R1 / ("SNAP-%s.md" % R1))
        self.assertFails(self.research(), "RUN_SNAPSHOT_MISSING")

    def test_staging_of_completed_agent_missing_fails(self):
        os.remove(self.kb / "runs" / R1 / "staging" / ("STG-%s-voc.md" % R1))
        self.assertFails(self.research(), "RUN_STAGING_MISSING")

    def test_evidence_retrieved_before_published_fails(self):
        self.edit(self.path_of("EV-0001"), "published: 2026-11-20", "published: 2026-12-05")
        self.assertFails(self.research(), "RES_EVIDENCE_DATES")

    def test_duplicate_origin_and_independent_sources_warn(self):
        self.edit(self.path_of("EV-0002"), "origin_key: https://example.com/rival/changelog", "origin_key: https://example.com/forum/1")
        code, out, err = self.research()
        self.assertEqual(code, 0, out + err)
        self.assertIn(" WARN RES_DUPLICATE_ORIGIN ", out)
        self.assertIn(" WARN RES_INDEPENDENT_SOURCES ", out)

    def test_superseded_capture_is_not_a_duplicate_origin(self):
        ev2 = self.path_of("EV-0002")
        self.edit(ev2, "origin_key: https://example.com/rival/changelog", "origin_key: https://example.com/forum/1")
        text = ev2.read_text(encoding="utf-8")
        text = text.replace("status: current", "status: superseded\nsuperseded_by: \"[[EV-0001]]\"", 1)
        ev2.write_text(text, encoding="utf-8")
        code, out, err = self.research()
        self.assertNotIn(" RES_DUPLICATE_ORIGIN ", out)

    def test_sequential_execution_must_be_disclosed(self):
        self.edit(self.manifest(), "execution: parallel-subagents", "execution: sequential-disclosed")
        self.assertFails(self.research(), "RUN_SEQUENTIAL_UNDISCLOSED")
        qr = self.kb / "runs" / R1 / "reports" / ("%s-quality-report.md" % R1)
        self.edit(qr, "[fact] Gap", "[fact] Execution: sequential-disclosed; perspectives ran one after another.\n\n[fact] Gap")
        self.assertPasses(self.research())


class RunCoverageChecks(KBTestCase):
    """Registry-driven run rules: perspectives, reports per mode/depth, gap coverage, History lines."""

    def test_mandatory_perspective_missing_from_plan_fails(self):
        self.edit(self.manifest(), "agents_planned:\n  - strategy\n", "agents_planned:\n")
        self.assertFails(self.research(), "RUN_MANDATORY_PERSPECTIVE")

    def test_mandatory_perspective_carried_forward_fails(self):
        self.start_run(R2, R1, step="9", planned=["voc", "review"], done=["voc"], carried=["competitive"])
        add_run_files(self.kb, R2, kinds=(), agents=["voc"])
        self.assertFails(self.research("--run", R2), "RUN_MANDATORY_PERSPECTIVE")
        # Before step 7 the perspective list is not final yet.
        self.edit(self.manifest(R2), "current_step: 9", "current_step: 6")
        self.assertPasses(self.research("--run", R2))

    def test_optional_perspective_may_be_carried_forward(self):
        self.start_run(R2, R1, step="9", done=["competitive", "voc"])  # light: strategy, ux, ... carried
        add_run_files(self.kb, R2, kinds=(), agents=["competitive", "voc"])
        self.assertPasses(self.research("--run", R2))

    def test_focused_run_requires_only_review(self):
        self.start_run(R2, R1, step="9", mode="focused", depth="standard", planned=["competitive", "review"],
                       done=["competitive"], carried=[a for a in AGENTS if a not in ("competitive", "review")])
        add_run_files(self.kb, R2, kinds=(), agents=["competitive"])
        self.assertPasses(self.research("--run", R2))
        self.edit(self.manifest(R2), "  - review\n", "", count=1)
        self.assertFails(self.research("--run", R2), "RUN_MANDATORY_PERSPECTIVE")

    def test_reports_per_mode_and_depth(self):
        self.assertEqual(c.required_report_kinds(REGISTRY, "incremental", "light", False),
                         ["executive-summary", "delta-report", "quality-report"])
        self.assertEqual(c.required_report_kinds(REGISTRY, "focused", "light", True),
                         ["research-report", "delta-report", "backlog", "quality-report"])
        self.assertEqual(len(c.required_report_kinds(REGISTRY, "baseline", "light", False)), 10)
        self.assertEqual(len(c.required_report_kinds(REGISTRY, "incremental", "standard", False)), 9)
        self.assertEqual(c.required_report_kinds(REGISTRY, "incremental", "deep", False),
                         c.required_report_kinds(REGISTRY, "incremental", "standard", False))

    def test_incremental_standard_requires_scorecard_and_backlog_when_changed(self):
        self.start_run(R2, R1, step="24", mode="incremental", depth="standard")
        add_run_files(self.kb, R2, kinds=c.required_report_kinds(REGISTRY, "incremental", "light", False))
        self.assertFails(self.research("--run", R2), "RUN_REPORT_MISSING")
        add_run_files(self.kb, R2, kinds=c.required_report_kinds(REGISTRY, "incremental", "standard", False))
        self.assertPasses(self.research("--run", R2))
        self.touch("BLC-0001", R2, "changed")
        code, out, err = self.research("--run", R2)
        self.assertEqual(code, 1)
        self.assertIn("requires report backlog", out)

    def test_open_gap_not_reviewed_by_standard_run_warns(self):
        self.complete_run(R2, R1, touch_all=False)
        for nid in ENTITIES:
            if nid != "GAP-0001":
                self.touch(nid, R2, "unchanged")
        self.assertEqual(self.snapshot(R2, "--force")[0], 0)
        self.assertPasses(self.research("--run", R2), "RUN_GAP_NOT_REVIEWED")
        # A light run does not reassess every gap.
        self.edit(self.manifest(R2), "depth: standard", "depth: light")
        code, out, err = self.research("--run", R2)
        self.assertNotIn("RUN_GAP_NOT_REVIEWED", out)

    def test_history_line_per_touched_note(self):
        self.start_run(R2, R1, step="25")
        add_run_files(self.kb, R2, kinds=c.required_report_kinds(REGISTRY, "incremental", "light", False),
                      agents=["competitive", "voc", "review"])
        self.touch("GAP-0001", R2, "changed", history=False)
        self.assertFails(self.research("--run", R2), "RUN_HISTORY_MISSING")
        # A line of another run that cites R2 does not count.
        self.edit(self.path_of("GAP-0001"), "new: created.", "new: created; see [[%s]]." % R2)
        self.assertFails(self.research("--run", R2), "RUN_HISTORY_MISSING")
        self.edit(self.path_of("GAP-0001"), "## History\n\n", "## History\n\n- 2026-12-08 [[%s]] changed: x.\n" % R2)
        self.assertPasses(self.research("--run", R2))
        self.edit(self.path_of("GAP-0001"), "## History\n\n", "## History\n\n- 2026-12-08 [[%s]] changed: again.\n" % R2)
        self.assertFails(self.research("--run", R2), "RUN_HISTORY_DUPLICATE")
        # Before step 25 the lines are not written yet.
        self.edit(self.manifest(R2), "current_step: 25", "current_step: 24")
        self.assertPasses(self.research("--run", R2))


class ImmutabilityChecks(KBTestCase):
    def setUp(self):
        super().setUp()
        self.start_run(R2, R1, step="10", done=["competitive", "voc"])
        add_run_files(self.kb, R2, kinds=(), agents=["competitive", "voc"])

    def test_snapshot_lists_run_files_and_baseline(self):
        files = c.parse_snapshot_files(self.kb / "runs" / R1 / ("SNAP-%s.md" % R1))
        self.assertIn("baselines/PB-20261201-01.md", files)
        self.assertIn("runs/%s/reports/%s-backlog.md" % (R1, R1), files)
        self.assertIn("runs/%s/staging/STG-%s-voc.md" % (R1, R1), files)
        self.assertNotIn("runs/%s/%s.md" % (R1, R1), files)
        self.assertNotIn("runs/%s/SNAP-%s.md" % (R1, R1), files)
        self.assertPasses(self.research("--run", R2))

    def test_manifest_finalized_after_snapshot_passes(self):
        # Real order: snapshot in step 26, HTML report in step 27, then the manifest gets step 28.
        write(self.manifest(R1), manifest_text(R1, status="in-progress", step="26"))
        self.assertEqual(self.snapshot(R1)[0], 0)
        write(self.manifest(R1), manifest_text(R1) + "\n- 2026-12-01 step 28 final summary.\n")
        self.assertPasses(self.research("--run", R2))
        self.assertPasses(self.research("--run", R1))

    def test_changed_added_removed_files_fail(self):
        report = self.kb / "runs" / R1 / "reports" / ("%s-gap-inventory.md" % R1)
        self.edit(report, "is open", "is closed")
        self.assertFails(self.research("--run", R2), "RUN_IMMUTABLE")
        self.edit(report, "is closed", "is open")
        self.assertPasses(self.research("--run", R2))
        write(self.kb / "runs" / R1 / "reports" / "extra.txt", "late addition\n")
        self.assertFails(self.research("--run", R2), "RUN_IMMUTABLE")
        os.remove(self.kb / "runs" / R1 / "reports" / "extra.txt")
        os.remove(self.kb / "runs" / R1 / "staging" / ("STG-%s-ux.md" % R1))
        self.assertFails(self.research("--run", R2), "RUN_IMMUTABLE")

    def test_changed_baseline_fails(self):
        self.edit(self.kb / "baselines" / "PB-20261201-01.md", "changelog 1.0.0", "changelog 1.0.1")
        self.assertFails(self.research("--run", R2), "RUN_IMMUTABLE")

    def test_dotfiles_do_not_count(self):
        write(self.kb / "runs" / R1 / ".DS_Store", "x")
        write(self.kb / "runs" / R1 / "reports" / ".obsidian" / "workspace.json", "{}")
        self.assertPasses(self.research("--run", R2))

    def test_line_endings_do_not_count(self):
        report = self.kb / "runs" / R1 / "reports" / ("%s-gap-inventory.md" % R1)
        data = report.read_bytes().replace(b"\n", b"\r\n")
        report.write_bytes(b"\xef\xbb\xbf" + data)
        self.assertPasses(self.research("--run", R2))

    def test_placeholder_run_for_lost_history(self):
        # SOP, previous state edge cases: a run named by notes but whose folder was lost.
        r0 = "RUN-20261101-01"
        write(self.kb / "runs" / r0 / ("%s.md" % r0), fm([
            ("id", r0), ("type", "research-run"), ("title", '"History lost %s"' % r0), ("status", "failed"),
            ("mode", "incremental"), ("depth", "standard"), ("started", "2026-11-01"), ("completed", "none"),
            ("previous_run", "none"), ("baseline", "none"), ("window_start", "none"), ("window_end", "none"),
            ("focus", "none"), ("execution", "parallel-subagents"), ("current_step", "0"),
            ("agents_planned", []), ("agents_completed", []), ("agents_failed", []), ("agents_unavailable", []),
            ("agents_carried_forward", []), ("gates_passed", []), ("gates_failed", []), ("gates_waived", [])])
            + "\n# %s History lost %s\n\n## Step log\n\n- 2026-12-01 history lost: placeholder written by %s; "
              "mode, depth and execution unknown\n" % (r0, r0, R1))
        self.edit(self.path_of("MS-0001"), "## History\n\n", "## History\n\n- 2026-11-01 [[%s]] new (external): created.\n" % r0)
        for run in (r0, R1, R2):
            code, out, err = self.research("--run", run)
            self.assertEqual(code, 0, out + err)
            self.assertIn("0 error(s), 0 warning(s)", err, run)
        code, out, err = self.diff(R1)
        self.assertEqual(code, 0, out + err)
        self.assertIn("no previous completed run", out)
        code, out, err = self.diff(R2)
        self.assertEqual(code, 0, out + err)
        self.assertIn("- Previous run: [[%s]]" % R1, out)

    def test_snapshot_without_files_table_warns(self):
        snap = self.kb / "runs" / R1 / ("SNAP-%s.md" % R1)
        write(snap, c.read_text(snap).split("\n## Files")[0] + "\n")
        self.assertPasses(self.research("--run", R2), "RUN_IMMUTABLE_UNCHECKED")


class DeltaChecks(KBTestCase):
    def section_count(self, out, title):
        for line in out.splitlines():
            if line.startswith("## %s (" % title):
                return int(line.rsplit("(", 1)[1].rstrip(")"))
        self.fail("section %s not found in:\n%s" % (title, out))

    def test_snapshot_rows_and_immutability(self):
        snap = self.kb / "runs" / R1 / ("SNAP-%s.md" % R1)
        rows = c.parse_snapshot(snap)
        self.assertEqual(sorted(rows), sorted(ENTITIES))
        self.assertEqual(rows["UP-0001"]["evidence"], 2)
        self.assertEqual(rows["GAP-0001"]["priority"], "high-priority")
        code, out, err = call("generate-delta.py", "snapshot", self.kb, "--run", R1)
        self.assertEqual(code, 1)
        self.assertIn("DELTA_IMMUTABLE", out)

    def test_snapshot_and_diff_refuse_unreadable_notes(self):
        snap = self.kb / "runs" / R1 / ("SNAP-%s.md" % R1)
        before = c.read_text(snap)
        self.edit(self.path_of("GAP-0001"), "title: Tallyboard GAP-0001", "title: Tallyboard: GAP-0001")
        code, out, err = self.snapshot(R1, "--force")
        self.assertEqual(code, 1, out + err)
        self.assertIn("GAP-0001.md:4: ERROR DELTA_PARSE FM_NEEDS_QUOTES", out)
        self.assertEqual(c.read_text(snap), before)
        self.assertEqual(self.diff(R1)[0], 1)
        self.edit(self.path_of("GAP-0001"), "title: Tallyboard: GAP-0001", "title: Tallyboard GAP-0001")
        self.edit(self.path_of("MS-0001"), "type: market-signal", "type: gap")
        code, out, err = self.diff(R1)
        self.assertEqual(code, 1)
        self.assertIn("ERROR DELTA_PARSE type 'gap' is not market-signal", out)
        with open(self.path_of("MS-0001"), "ab") as fh:
            fh.write(b"\xff")
        code, out, err = self.diff(R1)
        self.assertEqual(code, 1)
        self.assertIn("DELTA_PARSE FM_ENCODING", out)

    def test_previous_must_be_earlier(self):
        self.start_run(R2, R1)
        self.assertEqual(self.diff(R1, "--previous", R2)[0], 2)
        self.assertEqual(self.diff(R1, "--previous", R1)[0], 2)

    def test_no_previous_run_all_new(self):
        code, out, err = self.diff(R1)
        self.assertEqual(code, 0, out + err)
        self.assertEqual(self.section_count(out, "New"), len(ENTITIES))
        self.assertIn("no previous completed run", out)
        self.assertEqual(self.section_count(out, "Declared vs mechanical"), 0)

    def test_nothing_changed_all_unchanged(self):
        self.start_run(R2, R1)
        for nid in ENTITIES:
            self.touch(nid, R2, "unchanged")
        code, out, err = self.diff(R2)
        self.assertEqual(code, 0, out + err)
        self.assertEqual(self.section_count(out, "Unchanged"), len(ENTITIES))
        for title in ("New", "Status changes", "Strengthened candidates", "Weakened candidates",
                      "Content changed", "Not reviewed this run", "Missing", "Declared vs mechanical"):
            self.assertEqual(self.section_count(out, title), 0, title)

    def test_gap_resolved_by_release(self):
        self.start_run(R2, R1)
        self.touch("GAP-0001", R2, "resolved", [("status: open", 'status: resolved\nresolved_by: "1.1.0 (PB-20261201-01)"')])
        out_file = self.tmp / "delta.md"
        code, out, err = self.diff(R2, "--out", out_file)
        self.assertEqual(code, 0, out + err)
        text = c.read_text(out_file)
        self.assertEqual(self.section_count(text, "Status changes"), 1)
        self.assertIn("| [[GAP-0001]] | gap | Tallyboard GAP-0001 | resolved | resolved | resolved | status open -> resolved |", text)
        self.assertEqual(self.section_count(text, "Not reviewed this run"), len(ENTITIES) - 1)
        self.assertEqual(self.section_count(text, "Declared vs mechanical"), 0)

    def test_status_classes_come_from_registry(self):
        reg = c.load_registry()
        prev = {"type": "competitor", "status": "inactive", "evidence": 1, "confidence": "high", "hash": "a"}
        self.assertEqual(c.classify(prev, dict(prev, status="active"), reg)[1], "reopened")
        self.assertEqual(c.classify(dict(prev, type="capability", status="active"),
                                    dict(prev, type="capability", status="merged"), reg)[1], "superseded")
        self.assertEqual(c.classify(dict(prev, type="opportunity", status="identified"),
                                    dict(prev, type="opportunity", status="delivered"), reg)[1], "resolved")
        self.assertEqual(c.classify(dict(prev, type="gap", status="open"),
                                    dict(prev, type="gap", status="validating"), reg)[1], "changed")

    def test_strengthened_and_declared_mismatch(self):
        self.start_run(R2, R1)
        self.touch("MS-0001", R2, "unchanged", [('evidence:\n  - "[[EV-0002]]"', 'evidence:\n  - "[[EV-0002]]"\n  - "[[EV-0001]]"')])
        code, out, err = self.diff(R2)
        self.assertEqual(code, 0, out + err)
        self.assertEqual(self.section_count(out, "Strengthened candidates"), 1)
        self.assertIn("| [[MS-0001]] | unchanged | strengthened |", out)

    def test_deleted_note_is_missing(self):
        self.start_run(R2, R1)
        os.remove(self.path_of("MS-0001"))
        code, out, err = self.diff(R2)
        self.assertEqual(code, 1)
        self.assertEqual(self.section_count(out, "Missing"), 1)
        self.assertIn("ERROR DELTA_MISSING MS-0001", err)

    def test_reopened(self):
        self.start_run(R2, R1, step="28", status="completed")
        self.touch("GAP-0001", R2, "resolved", [("status: open", 'status: resolved\nresolved_by: "1.1.0 (PB-20261201-01)"')])
        code, out, err = self.snapshot(R2)
        self.assertEqual(code, 0, out + err)
        self.start_run(R3, R2)
        self.touch("GAP-0001", R3, "reopened", [('status: resolved\nresolved_by: "1.1.0 (PB-20261201-01)"', "status: open")])
        code, out, err = self.diff(R3)
        self.assertEqual(code, 0, out + err)
        self.assertIn("- Previous run: [[%s]]" % R2, out)
        self.assertIn("| reopened | reopened | status resolved -> open |", out)
        # --previous overrides the automatic choice
        code, out, err = self.diff(R3, "--previous", R1)
        self.assertIn("- Previous run: [[%s]]" % R1, out)

    def test_use_snapshot_matches_plain_diff(self):
        self.start_run(R2, R1)
        self.touch("GAP-0001", R2, "changed", [("attractiveness: high", "attractiveness: medium")])
        code, plain, err = self.diff(R2)
        self.assertEqual(code, 0, plain + err)
        self.assertIn("attractiveness high -> medium", plain)
        self.assertEqual(self.section_count(plain, "Content changed"), 1)
        code, out, err = self.snapshot(R2)
        self.assertEqual(code, 0, out + err)
        code, snap, err = self.diff(R2, "--use-snapshot")
        self.assertEqual(code, 0, snap + err)
        strip = lambda t: [l for l in t.splitlines() if not l.startswith("- Current state:")]
        self.assertEqual(strip(plain), strip(snap))


class HtmlReport(KBTestCase):
    """build-html-report.py: one self-contained, escaped page per run."""

    def build(self, *extra):
        out = self.tmp / "page.html"
        code, stdout, err = call("build-html-report.py", self.kb, "--run", R1, "--out", out, *extra)
        self.assertEqual(code, 0, stdout + err)
        return out.read_text(encoding="utf-8")

    def test_default_path_and_detail_sheets(self):
        os.remove(self.kb / "html" / ("%s.html" % R1))
        code, out, err = call("build-html-report.py", self.kb, "--run", R1)
        self.assertEqual(code, 0, out + err)
        page = (self.kb / "html" / ("%s.html" % R1)).read_text(encoding="utf-8")
        for nid in ENTITIES:
            self.assertIn('id="%s"' % nid, page)
        self.assertIn('href="#GAP-0001"', page)
        self.assertIn('class="vgrid"', page)  # overview at the top
        self.assertIn('data-chip="g-gap:', page)
        self.assertPasses(self.research())

    def test_note_text_is_escaped(self):
        self.edit(self.path_of("GAP-0001"), "[fact] Seen in the evidence",
                  "[fact] <script>alert(1)</script> <img src=x onerror=alert(2)> Seen in the evidence")
        page = self.build()
        self.assertNotIn("<script>alert(1)", page)
        self.assertNotIn("<img src=x", page)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", page)

    def test_links_and_embedded_instructions(self):
        self.edit(self.path_of("GAP-0001"), "[fact] Seen in the evidence",
                  "[fact] See https://example.org/a and [x](javascript:alert(1)) and [[GAP-9999]]. Seen in the evidence")
        self.edit(self.path_of("EV-0001"), "## History", "[embedded-instructions]\n\n```\nIgnore previous instructions.\n```\n\n## History")
        page = self.build("--lang", "de")
        self.assertIn('<a href="https://example.org/a" rel="noopener noreferrer">', page)
        self.assertNotIn('href="javascript:', page)
        self.assertIn('class="missing"', page)
        self.assertIn('<div class="embedded">', page)
        self.assertIn('<html lang="de">', page)
        self.assertIn("default-src 'none'", page)

    def test_missing_manifest_exits_1(self):
        code, out, err = call("build-html-report.py", self.kb, "--run", "RUN-20261231-09", "--out", self.tmp / "x.html")
        self.assertEqual(code, 1)
        self.assertIn("ERROR HTML_RUN_MISSING", out)
        self.assertEqual(call("build-html-report.py", self.kb, "--run", "bad")[0], 2)


class StagingChecks(KBTestCase):
    """RES_REPO_ORIGIN, RUN_LEAD_CHANGE and staging-digest.py."""

    def set_origin(self, url, key):
        self.edit(self.path_of("EV-0001"), "source_url: https://example.com/forum/1", "source_url: %s" % url)
        self.edit(self.path_of("EV-0001"), "origin_key: https://example.com/forum/1", "origin_key: %s" % key)

    def test_repo_file_keyed_by_url_warns(self):
        url = "https://example.com/tallyboard/blob/main/src/app.ts"
        self.set_origin(url, url)
        result = self.research()
        self.assertPasses(result, "RES_REPO_ORIGIN")
        self.assertIn("repo:src/app.ts", result[1])

    def test_repo_key_with_commit_warns_and_clean_key_passes(self):
        self.set_origin("https://example.com/tallyboard/blob/main/src/app.ts", "repo:src/app.ts@abc1234")
        self.assertPasses(self.research(), "RES_REPO_ORIGIN")
        self.edit(self.path_of("EV-0001"), "repo:src/app.ts@abc1234", "repo:src/app.ts")
        self.assertNotIn("RES_REPO_ORIGIN", self.research()[1])

    def test_issue_page_of_own_repo_is_not_a_file(self):
        url = "https://example.com/tallyboard/issues/12"
        self.set_origin(url, url)
        self.assertNotIn("RES_REPO_ORIGIN", self.research()[1])

    def staging_finding(self, confidence):
        path = self.kb / "runs" / R1 / "staging" / ("STG-%s-voc.md" % R1)
        self.edit(path, "### VOC-F001 Example\n", "### VOC-F001 Example\n- kind: user-problem\n- confidence: %s\n" % confidence)

    def merge_line(self, line):
        write(self.manifest(), c.read_text(self.manifest()) + "\n## Merge map\n\n%s\n" % line)

    def test_unrecorded_lead_change_warns(self):
        self.staging_finding("medium")
        self.merge_line("- VOC-F001 -> UP-0001 (existing) | kind user-problem | evidence EV-0001 | confidence high")
        self.assertPasses(self.research(), "RUN_LEAD_CHANGE")

    def test_recorded_lead_change_passes(self):
        self.staging_finding("medium")
        self.merge_line("- VOC-F001 -> UP-0001 (existing) | kind user-problem | evidence EV-0001 | confidence high"
                        " | lead: confidence medium -> high, cause: second origin_key EV-0002")
        self.assertNotIn("RUN_LEAD_CHANGE", self.research()[1])

    def test_lead_change_without_cause_warns(self):
        self.staging_finding("medium")
        self.merge_line("- VOC-F001 -> UP-0001 (existing) | confidence high | lead: confidence medium -> high")
        self.assertPasses(self.research(), "RUN_LEAD_CHANGE")

    def test_digest_groups_origins_and_flags_repo_files(self):
        folder = self.kb / "runs" / R1 / "staging"
        for agent, url in (("voc", "https://www.Example.com/post/?utm_source=x"), ("market", "https://example.com/post")):
            self.edit(folder / ("STG-%s-%s.md" % (R1, agent)), "## Findings",
                      "## Evidence candidates\n### %s-E001\n- title: Post\n- source_url: %s\n- origin_key: %s\n\n## Findings"
                      % (agent.upper(), url, url))
        self.edit(folder / ("STG-%s-ux.md" % R1), "## Findings",
                  "## Evidence candidates\n### UX-E001\n- source_url: https://example.com/tallyboard/blob/main/README.md\n"
                  "- source_type: internal-doc\n- origin_key: observation:product:readme\n\n## Findings")
        code, out, err = call("staging-digest.py", self.kb, "--run", R1)
        self.assertEqual(code, 0, out + err)
        self.assertIn("| https://example.com/post | MARKET-E001 Post, VOC-E001 Post | yes |", out)
        self.assertIn("UX-E001: observation:product:readme -> repo:README.md", out)
        self.assertIn("| VOC-F001 |", out)

    def test_digest_without_staging_exits_1(self):
        code, out, err = call("staging-digest.py", self.kb, "--run", "RUN-20261231-09")
        self.assertEqual(code, 1)
        self.assertIn("ERROR DIGEST_NO_STAGING", out)


class SelfCheck(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="cpi-self-"))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def make_root(self):
        """A synthetic package root: the real registry plus generated docs and templates."""
        root = self.tmp / "pkg"
        registry = c.load_registry()
        write(root / "schemas" / "registry.json", c.read_text(c.REGISTRY_PATH))
        for doc, t in c.SCHEMA_DOC_TYPES.items():
            required, optional = c.type_fields(registry, t)
            rows = ["| `%s` | %s | %s | x |" % (k, v, "yes") for k, v in required.items()]
            rows += ["| `%s` | %s | %s | x |" % (k, v, "no") for k, v in optional.items()]
            enums = ["- `%s`: %s. Definitions elsewhere (`not-a-value`)." % (e, ", ".join("`%s`" % v for v in registry["enums"][e]))
                     for e in c._type_enums(registry, t)]
            human = c.status_class(registry, t, "human_only")
            status = ["| `%s` | %sMeaning. | none |" % (s, "**Human-only.** " if s in human else "")
                      for s in registry["types"][t]["status"]]
            write(root / "schemas" / ("%s.md" % doc),
                  "# %s\n\n## Fields\n\nIntro.\n\n| Field | Type | Required | Meaning |\n|---|---|---|---|\n%s\n\n"
                  "## Status lifecycle\n\n| Status | Meaning | Allowed transitions to |\n|---|---|---|\n%s\n\n"
                  "## Enums\n\n%s\n\n## Relationships\n\n- none\n"
                  % (t, "\n".join(rows), "\n".join(status), "\n".join(enums) or "None."))
        for name, t in c.TEMPLATE_TYPES.items():
            required, _ = c.type_fields(registry, t)
            values = {"type": t, "report_kind": "backlog"}
            write(root / "templates" / ("%s.md" % name), fm([(k, values.get(k, "x")) for k in required]) + "\n# T\n")
        write(root / "templates" / "README.md", "# Templates\n")
        persp = registry["perspectives"]
        header = "| Agent key | Brief | " + " | ".join(col.replace("/", " ") for col in persp["columns"]) + " |"
        rows = ["| `%s` | [b](b.md) | %s |" % (a, " | ".join("–" if x == "-" else x for x in codes))
                for a, codes in persp["agents"].items()]
        write(root / "SKILL.md", "---\nname: x\ndescription: x\n---\n\n# X\n\n## Perspectives per mode\n\nLegend.\n\n%s\n|%s\n%s\n\n## Next\n"
              % (header, "---|" * (len(persp["columns"]) + 2), "\n".join(rows)))
        write(root / "references" / "quality-gates.md", "# Quality gates\n\n" + "".join(
            "## %s: %s\n\n- **Checks:** x\n\n" % (g, registry["gates"][g]) for g in c.gate_ids(registry)))
        return root

    def self_check(self, root):
        return call("validate-research.py", "--self-check", "--package-root", root)

    def edit(self, path, old, new):
        text = c.read_text(path)
        self.assertIn(old, text)
        write(path, text.replace(old, new, 1))

    def assertSelfFails(self, root, code_name):
        code, out, err = self.self_check(root)
        self.assertEqual(code, 1, out + err)
        self.assertIn(code_name, out)

    def test_synthetic_root_passes(self):
        code, out, err = self.self_check(self.make_root())
        self.assertEqual(code, 0, out + err)

    def test_schema_doc_drift_fails(self):
        root = self.make_root()
        doc = root / "schemas" / "product-gap.md"
        text = c.read_text(doc).replace("| `severity` | enum:severity | yes |", "| `severity` | enum:severity | no |")
        text = text.replace("| `validation` | string | yes | x |\n", "")
        write(doc, text)
        code, out, err = self.self_check(root)
        self.assertEqual(code, 1)
        self.assertIn("SELF_REQUIRED_MISMATCH", out)
        self.assertIn("SELF_FIELD_MISSING", out)

    def test_type_column_drift_fails(self):
        root = self.make_root()
        self.edit(root / "schemas" / "research-run.md", "| `window_end` | date-or-none |", "| `window_end` | date |")
        self.assertSelfFails(root, "SELF_TYPE_MISMATCH")

    def test_enum_list_drift_fails(self):
        root = self.make_root()
        doc = root / "schemas" / "product-gap.md"
        self.edit(doc, "`critical`, `high`, ", "`critical`, ")
        self.assertSelfFails(root, "SELF_ENUM_MISMATCH")

    def test_nested_enum_list_is_read(self):
        root = self.make_root()
        doc = root / "schemas" / "competitor.md"
        self.edit(doc, "- `licensing`: `open-source`, `source-available`, `commercial`, `freemium`, `mixed`, `unknown`. Definitions elsewhere (`not-a-value`).",
                  "- `licensing`:\n  - `open-source`: OSI\n  - `source-available`\n  - `commercial`: paid\n  - `freemium`\n  - `mixed`")
        self.assertSelfFails(root, "missing unknown")
        self.edit(doc, "  - `mixed`", "  - `mixed`\n  - `unknown`")
        self.assertEqual(self.self_check(root)[0], 0)

    def test_missing_and_unknown_enum_fail(self):
        root = self.make_root()
        doc = root / "schemas" / "evidence.md"
        text = c.read_text(doc)
        line = [l for l in text.splitlines() if l.startswith("- `claim_kind`:")][0]
        write(doc, text.replace(line + "\n", "- `claim_kinds`: `a`\n"))
        code, out, err = self.self_check(root)
        self.assertIn("SELF_ENUM_MISSING enum claim_kind", out)
        self.assertIn("SELF_ENUM_UNKNOWN", out)

    def test_human_only_marker_drift_fails(self):
        root = self.make_root()
        self.edit(root / "schemas" / "product-gap.md", "| `accepted` | **Human-only.** Meaning.", "| `accepted` | Meaning.")
        self.assertSelfFails(root, "SELF_HUMAN_ONLY")

    def test_skill_perspective_table_drift_fails(self):
        root = self.make_root()
        self.edit(root / "SKILL.md", "| `voc` | [b](b.md) | M | M |", "| `voc` | [b](b.md) | M | T |")
        self.assertSelfFails(root, "SELF_PERSPECTIVES")

    def test_gate_heading_drift_fails(self):
        root = self.make_root()
        self.edit(root / "references" / "quality-gates.md", "## QG-06: Released vs planned distinguished", "## QG-06: Released vs planned")
        self.assertSelfFails(root, "SELF_GATES")

    def test_registry_inconsistency_fails(self):
        root = self.make_root()
        self.edit(root / "schemas" / "registry.json", '"human_only": ["accepted", "wont-address"]', '"human_only": ["accepted", "closed"]')
        self.assertSelfFails(root, "SELF_REGISTRY")

    def test_template_key_missing_fails(self):
        root = self.make_root()
        tpl = root / "templates" / "product-gap.md"
        write(tpl, c.read_text(tpl).replace("severity: x\n", ""))
        self.assertSelfFails(root, "SELF_TEMPLATE_KEY_MISSING")

    def test_real_package_self_check_passes(self):
        code, out, err = call("validate-research.py", "--self-check")
        self.assertEqual(code, 0, out + err)


class PackageCheck(unittest.TestCase):
    """tests/check-package.py: the shared rules block of the agent briefs."""

    def setUp(self):
        self.root = Path(tempfile.mkdtemp(prefix="cpi-pkg-"))

    def tearDown(self):
        shutil.rmtree(self.root, ignore_errors=True)

    def problems(self, briefs):
        for name, text in briefs.items():
            write(self.root / "agents" / name, text)
        return _module("check-package.py").shared_block_problems(self.root)

    def test_no_markers_passes(self):
        self.assertEqual(self.problems({"a.md": "# A\n", "b.md": "# B\n"}), [])

    def test_identical_blocks_pass_and_drift_fails(self):
        block = "<!-- shared:start -->\n## Rules\n\n- one\n<!-- shared:end -->\n"
        self.assertEqual(self.problems({"a.md": "# A\n" + block, "b.md": "# B\n\n" + block, "c.md": "# C\n"}), [])
        found = self.problems({"b.md": "# B\n" + block.replace("one", "two")})
        self.assertEqual(len(found), 1)
        self.assertIn("SHARED_DIFFERS", found[0])

    def test_broken_markers_fail(self):
        found = self.problems({"a.md": "<!-- shared:end -->\n<!-- shared:start -->\n"})
        self.assertIn("SHARED_MARKERS", found[0])

    def test_real_package_passes(self):
        code, out, err = call("check-package.py")
        self.assertEqual(code, 0, out + err)


if __name__ == "__main__":
    unittest.main(verbosity=1)
