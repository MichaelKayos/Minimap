#!/usr/bin/env python3
"""Tests for scripts/validate-dossier.py (standard library unittest).

Run: python tests/run_tests.py
Each test builds a small item folder in a temporary directory, applies one mutation to a
valid fixture and checks the exit code and the reported code.
"""

import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SCRIPT = os.path.join(ROOT, "scripts", "validate-dossier.py")
LINE_RE = re.compile(r"^(.+):(\d+): (ERROR|WARN) ([A-Z_]+) (.*)$")


def load_validator():
    spec = importlib.util.spec_from_file_location("validate_dossier", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def dossier_headings():
    with open(os.path.join(ROOT, "templates", "dossier.md"), encoding="utf-8") as handle:
        return [line[3:].strip() for line in handle.read().splitlines() if line.startswith("## ")]


def dossier_text(recommendation="reshape", confidence="medium", writeback="off", extra_frontmatter=""):
    body = []
    for heading in dossier_headings():
        body.append("## %s" % heading)
        body.append("")
        if heading == "The item as written":
            body.append("```text")
            body.append("Offline mode for boards. See E-999 and PROBLEM-F07 in the old wiki.")
            body.append("```")
        elif heading == "Findings":
            body.append("- F-001 [user-statement] Field users lose board edits in tunnels (E-001).")
            body.append("- F-002 [unknown] No public request for offline editing was found (search log: ITER-01/staging/problem.md).")
        elif heading == "Assumptions":
            body.append("| ID | Statement | Kind | Importance | Evidence level | Test |")
            body.append("|---|---|---|---|---|---|")
            body.append("| A-01 | [hypothesis] Field teams lose work offline | desirability | high | some | EXP-01 |")
        elif heading == "Product fit":
            body.append("- Overlaps: none found [fact] (E-001, E-002)")
        else:
            body.append("None.")
        body.append("")
    return (
        "---\n"
        "id: tb-142-offline-mode-dossier\n"
        "type: dossier\n"
        "title: \"Research dossier: Offline mode for boards\"\n"
        "status: in-review\n"
        "item_ref: TB-142\n"
        "item_title: Offline mode for boards\n"
        "tracker: github-issue\n"
        "iteration: ITER-01\n"
        "mode: standard\n"
        "researched_on: 2026-03-12\n"
        "product: Tallyboard\n"
        "repository_commit: 4f2a9c1\n"
        "recommendation: %s\n"
        "confidence: %s\n"
        "writeback: %s\n"
        "requires_po_review: true\n"
        "%s"
        "tags:\n"
        "  - offline\n"
        "---\n\n# Offline mode for boards\n\n" % (recommendation, confidence, writeback, extra_frontmatter)
    ) + "\n".join(body)


TREE = """---
id: tb-142-offline-mode-tree
type: opportunity-tree
title: "Opportunity tree: Offline mode for boards"
status: current
iteration: ITER-01
outcome: Field teams keep updating boards without connectivity
tags: []
---

## Tree

- O-01 Field users lose edits when connectivity drops [user-statement] (E-001)
  - Solution: offline editing with sync (epic's solution)
    - Experiment [EXP-01](experiments/EXP-01.md)
"""

REGISTER = """---
id: tb-142-offline-mode-evidence
type: evidence-register
title: "Evidence register: Offline mode for boards"
status: current
iteration: ITER-01
---

### E-001
- title: Forum thread on lost edits
- source_url: https://example.com/community/t/4471
- source_type: community-discussion
- publisher: Tallyboard community
- published: 2026-02-20
- retrieved: 2026-03-10
- evidence_class: direct-user-statement
- origin_key: https://example.com/community/t/4471
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Every time the train enters the tunnel my card moves are gone."
- interpretation: Edits get lost during short gaps.
- limitations: Single user.

### E-002
- title: Repost of the forum thread
- source_url: https://example.com/blog/lost-edits
- source_type: social-media
- publisher: unknown
- published: unknown
- retrieved: 2026-03-10
- evidence_class: repeated-signal
- origin_key: https://example.com/community/t/4471
- duplicate_of: E-001
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Quotes the forum thread."
- interpretation: Same origin as E-001, counts once.
- limitations: Not independent.
"""

EXPERIMENT = """---
id: EXP-01
type: experiment
title: Do field teams lose work offline?
status: proposed
assumptions:
  - A-01
assumption_kind: desirability
method: interview
success_criterion: At least 5 of 8 field leads report lost updates in the last month
iteration: ITER-01
requires_po_review: true
evidence:
  - E-001
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.
"""

STORY = """---
id: STORY-01
type: story-proposal
title: Read a board while offline
status: proposal
priority: should
size: unknown
opportunities:
  - O-01
evidence:
  - E-001
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

## Acceptance criteria

1. Given no connection, when I open a board, then I see its last synced state [hypothesis] (E-001).
"""

LOCK = "run_id: 2026-03-10T09:14Z-k3f9\nheartbeat: 2026-03-10T11:02:00Z\nattended: false\n"
ALL_GATES = "".join("  - QG-%02d\n" % n for n in range(1, 13))


def block(value):
    return ("\n" + value) if value.startswith("  -") else (" " + value + "\n")


def manifest(status="completed", completed="2026-03-12", step=16, gates_passed=ALL_GATES, gates_waived="[]",
             agents_completed="  - problem\n  - review\n", agents_planned="  - problem\n  - review\n",
             agents_failed="[]", mode="standard", extra="", ident="ITER-01"):
    return "".join([
        "---\n",
        "id: %s\n" % ident,
        "type: iteration\n",
        "title: \"Iteration %s: Offline mode for boards\"\n" % ident,
        "status: %s\n" % status,
        "mode: %s\n" % mode,
        "started: 2026-03-10\n",
        "completed: %s\n" % completed,
        "item_ref: TB-142\n",
        "repository_commit: 4f2a9c1\n",
        "current_step: %d\n" % step,
        "agents_planned:" + block(agents_planned),
        "agents_completed:" + block(agents_completed),
        "agents_failed:" + block(agents_failed),
        "agents_unavailable: []\n",
        "gates_passed:" + block(gates_passed),
        "gates_failed: []\n",
        "gates_waived:" + block(gates_waived),
        "execution: parallel\n",
        extra,
        "---\n\n## Step log\n",
    ])


INTAKE = """---
id: INTAKE-ITER-01
type: intake
title: "Intake: Offline mode for boards"
status: final
item_ref: TB-142
tracker: github-issue
read_on: 2026-03-10
item_version: "updated 2026-03-08T14:02:11Z"
tags: []
---

## Item text

```text
As a field user I want offline mode. Related: E-404, RISK-F01.
```
"""


def staging(agent, status="complete"):
    return (
        "---\n"
        "id: STG-ITER-01-%s\n"
        "type: staging\n"
        "title: \"Staging ITER-01: %s\"\n"
        "status: %s\n"
        "agent: %s\n"
        "iteration: ITER-01\n"
        "attempt: 1\n"
        "---\n\n## Findings\n\n### %s-F01 Lost edits\n- evidence: %s-E01\n" % (agent, agent, status, agent, agent.upper(), agent.upper())
    )


def valid_files():
    return {
        "dossier.md": dossier_text(),
        "opportunity-tree.md": TREE,
        "evidence-register.md": REGISTER,
        "experiments/EXP-01.md": EXPERIMENT,
        "stories/STORY-01.md": STORY,
        "iterations/ITER-01/ITER-01.md": manifest(),
        "iterations/ITER-01/intake.md": INTAKE,
        "iterations/ITER-01/staging/problem.md": staging("problem"),
        "iterations/ITER-01/staging/review.md": staging("review"),
        "iterations/ITER-01/dossier-ITER-01.md": dossier_text(),
    }


class ValidatorTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="fdr-test-")
        self.item = os.path.join(self.tmp, "tb-142-offline-mode")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def build(self, files):
        shutil.rmtree(self.item, ignore_errors=True)
        for rel, text in files.items():
            if text is None:
                continue
            path = os.path.join(self.item, *rel.split("/"))
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8", newline="\n") as handle:
                handle.write(text)

    def run_validator(self, *args):
        proc = subprocess.run([sys.executable, SCRIPT] + list(args), capture_output=True, text=True, encoding="utf-8")
        findings = []
        for line in proc.stdout.splitlines():
            match = LINE_RE.match(line)
            self.assertIsNotNone(match, "output line not in path:line: LEVEL CODE message form: %r" % line)
            findings.append((match.group(3), match.group(4), line))
        return proc.returncode, findings, proc.stdout

    def validate(self, files):
        self.build(files)
        return self.run_validator(self.item)

    def assert_only_error(self, files, code):
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 1, out)
        errors = set(c for level, c, _l in findings if level == "ERROR")
        self.assertEqual(errors, {code}, out)

    # --- valid folders

    def test_valid_completed_folder_passes_clean(self):
        rc, findings, out = self.validate(valid_files())
        self.assertEqual(rc, 0, out)
        self.assertEqual(findings, [], out)

    def test_valid_in_progress_folder_passes(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(recommendation="pending", confidence="unknown")
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="in-progress", completed="none", step=9,
                                                          gates_passed="[]", agents_completed="  - problem\n  - review\n",
                                                          extra=LOCK)
        files["iterations/ITER-01/dossier-ITER-01.md"] = None
        files["iterations/ITER-01/staging/review.md"] = None
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    def test_iteration_option_and_usage(self):
        self.build(valid_files())
        self.assertEqual(self.run_validator(self.item, "--iteration", "ITER-01")[0], 0)
        self.assertEqual(self.run_validator(self.item, "--iteration", "ITER-1")[0], 2)
        self.assertEqual(self.run_validator(os.path.join(self.tmp, "missing"))[0], 2)
        self.assertEqual(self.run_validator()[0], 2)
        rc, findings, out = self.run_validator(self.item, "--iteration", "ITER-02")
        self.assertEqual(rc, 1, out)

    # --- frontmatter

    def test_bad_enum(self):
        files = valid_files()
        files["dossier.md"] = files["dossier.md"].replace("mode: standard", "mode: turbo")
        self.assert_only_error(files, "FM_ENUM")

    def test_unquoted_colon_string(self):
        files = valid_files()
        files["stories/STORY-01.md"] = STORY.replace("title: Read a board while offline", "title: Offline: read a board")
        self.assert_only_error(files, "FM_PARSE")

    def test_nested_map(self):
        files = valid_files()
        files["stories/STORY-01.md"] = STORY.replace("tags: []", "meta:\n  owner: po")
        self.assert_only_error(files, "FM_PARSE")

    def test_inline_list_comment_tab_multiline(self):
        for bad in ("tags: [a, b]", "tags: []  # none", "tags:\t[]", "outcome: |"):
            with self.subTest(bad=bad):
                files = valid_files()
                files["opportunity-tree.md"] = TREE.replace("tags: []", bad)
                self.assert_only_error(files, "FM_PARSE")

    def test_missing_required_key_and_bad_date(self):
        files = valid_files()
        files["iterations/ITER-01/intake.md"] = INTAKE.replace("read_on: 2026-03-10", "read_on: 2026-02-30")
        self.assert_only_error(files, "FM_VALUE")
        files = valid_files()
        files["iterations/ITER-01/intake.md"] = INTAKE.replace("tracker: github-issue\n", "")
        self.assert_only_error(files, "FM_MISSING")

    # --- citations and IDs

    def test_dangling_citation(self):
        files = valid_files()
        files["opportunity-tree.md"] = TREE.replace("(E-001)", "(E-001, E-099)")
        self.assert_only_error(files, "CITE_UNRESOLVED")

    def test_provisional_id_leak(self):
        files = valid_files()
        files["stories/STORY-01.md"] = STORY + "\nBased on PRODUCT-FIT-F02.\n"
        self.assert_only_error(files, "PROVISIONAL_LEAK")

    def test_duplicate_finding_id(self):
        files = valid_files()
        files["dossier.md"] = files["dossier.md"].replace("- F-002 [unknown]", "- F-001 [unknown]")
        self.assert_only_error(files, "ID_DUPLICATE")

    def test_experiment_file_name_must_equal_id(self):
        files = valid_files()
        files["experiments/EXP-01.md"] = None
        files["experiments/EXP-02.md"] = EXPERIMENT
        self.assert_only_error(files, "ID_MISMATCH")

    # --- evidence register

    def test_register_dates_and_duplicates(self):
        files = valid_files()
        files["evidence-register.md"] = REGISTER.replace("- retrieved: 2026-03-10\n- evidence_class: direct", "- retrieved: 2026-01-01\n- evidence_class: direct")
        self.assert_only_error(files, "EV_DATE")
        files = valid_files()
        files["evidence-register.md"] = REGISTER.replace("- duplicate_of: E-001", "- duplicate_of: E-077")
        self.assert_only_error(files, "EV_DUPLICATE_OF")
        files = valid_files()
        files["evidence-register.md"] = REGISTER.replace("- duplicate_of: E-001", "- duplicate_of: none")
        self.assert_only_error(files, "EV_DUPLICATE_ORIGIN")

    def test_register_missing_field_and_bad_enum(self):
        files = valid_files()
        files["evidence-register.md"] = REGISTER.replace("- limitations: Single user.\n", "")
        self.assert_only_error(files, "EV_FIELD")
        files = valid_files()
        files["evidence-register.md"] = REGISTER.replace("evidence_class: repeated-signal", "evidence_class: rumor")
        self.assert_only_error(files, "EV_ENUM")

    # --- proposals and write-back

    def test_story_without_po_review(self):
        files = valid_files()
        files["stories/STORY-01.md"] = STORY.replace("requires_po_review: true", "requires_po_review: false")
        self.assert_only_error(files, "PO_REVIEW")

    def test_exported_story_without_external_ref(self):
        files = valid_files()
        files["stories/STORY-01.md"] = STORY.replace("status: proposal", "status: exported")
        self.assert_only_error(files, "EXTERNAL_REF")

    def test_writeback_done_without_ref(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(writeback="done")
        self.assert_only_error(files, "WRITEBACK_REF")
        files = valid_files()
        files["dossier.md"] = dossier_text(writeback="done", extra_frontmatter="writeback_ref: \"https://example.com/issues/142#c1\"\n")
        rc, _f, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    def test_recommendation_pairing_and_pending_in_completed(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(recommendation="go", confidence="unknown")
        self.assert_only_error(files, "RECOMMENDATION")
        files = valid_files()
        files["dossier.md"] = dossier_text(recommendation="pending", confidence="unknown")
        self.assert_only_error(files, "RECOMMENDATION")

    def test_quick_never_go(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(recommendation="go").replace("mode: standard", "mode: quick")
        self.assert_only_error(files, "RECOMMENDATION")
        files["dossier.md"] = dossier_text(recommendation="research-more").replace("mode: standard", "mode: quick")
        rc, _f, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    def test_writeback_failed(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(writeback="failed")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual(findings, [], out)
        files["dossier.md"] = dossier_text(writeback="failed", extra_frontmatter="writeback_ref: \"https://example.com/issues/142#c1\"\n")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual([c for _l, c, _x in findings], ["WRITEBACK_REF"], out)

    def test_pending_in_frozen_dossier(self):
        files = valid_files()
        files["iterations/ITER-01/dossier-ITER-01.md"] = dossier_text(recommendation="pending", confidence="unknown")
        self.assert_only_error(files, "RECOMMENDATION")

    def test_search_log_and_fenced_ids_are_not_citations(self):
        files = valid_files()
        files["dossier.md"] = files["dossier.md"].replace("(search log: ITER-01/staging/problem.md)", "(search log: ITER-01/staging/market.md)")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual([c for _l, c, _x in findings], ["REF_UNKNOWN"], out)

    # --- iteration manifest

    def test_completed_with_waived_gate(self):
        files = valid_files()
        passed = "".join("  - QG-%02d\n" % n for n in range(1, 13) if n != 3)
        files["iterations/ITER-01/ITER-01.md"] = manifest(gates_passed=passed, gates_waived="  - QG-03\n")
        self.assert_only_error(files, "ITER_STATUS")
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="completed-with-limitations", gates_passed=passed, gates_waived="  - QG-03\n")
        rc, _f, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    def test_non_waivable_gate(self):
        files = valid_files()
        passed = "".join("  - QG-%02d\n" % n for n in range(1, 12))
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="completed-with-limitations", gates_passed=passed, gates_waived="  - QG-12\n")
        self.assert_only_error(files, "ITER_WAIVER")

    def test_execution_enum(self):
        files = valid_files()
        files["iterations/ITER-01/ITER-01.md"] = manifest().replace("execution: parallel", "execution: sequential-disclosed")
        rc, _f, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        files["iterations/ITER-01/ITER-01.md"] = manifest().replace("execution: parallel", "execution: solo")
        self.assert_only_error(files, "FM_ENUM")

    def test_missing_frozen_dossier(self):
        files = valid_files()
        files["iterations/ITER-01/dossier-ITER-01.md"] = None
        self.assert_only_error(files, "ITER_FROZEN")

    def test_unknown_gate_and_agent(self):
        files = valid_files()
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="completed-with-limitations", gates_passed=ALL_GATES + "  - QG-13\n")
        self.assert_only_error(files, "ITER_GATE")
        files = valid_files()
        files["iterations/ITER-01/ITER-01.md"] = manifest(agents_completed="  - problem\n  - wizard\n  - review\n")
        self.assert_only_error(files, "ITER_AGENT")

    def test_completed_agent_staging(self):
        files = valid_files()
        files["iterations/ITER-01/staging/problem.md"] = staging("problem", status="draft")
        self.assert_only_error(files, "STAGING_STATUS")
        files = valid_files()
        files["iterations/ITER-01/staging/problem.md"] = None
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 1, out)
        self.assertIn("STAGING_MISSING", [c for _l, c, _x in findings])


    # --- fences (T1)

    def test_fence_closes_only_with_same_char_and_length(self):
        files = valid_files()
        # a 4-backtick fence is not closed by ``` inside it; E-999 stays fenced
        files["iterations/ITER-01/intake.md"] = INTAKE.replace("```text\nAs a field user", "````text\n```\nAs a field user").replace("RISK-F01.\n```", "RISK-F01.\n````")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual(findings, [], out)

    def test_fence_with_trailing_text_does_not_close(self):
        files = valid_files()
        files["iterations/ITER-01/intake.md"] = INTAKE.replace("RISK-F01.\n```", "RISK-F01.\n``` not a close")
        self.assert_only_error(files, "FENCE_UNCLOSED")

    def test_unclosed_fence_hides_nothing(self):
        files = valid_files()
        files["opportunity-tree.md"] = TREE + "\n```text\nO-02 hidden (E-404)\n"
        self.assert_only_error(files, "FENCE_UNCLOSED")
        files = valid_files()
        files["stories/STORY-01.md"] = STORY + "\n<!-- note (E-404)\n"
        self.assert_only_error(files, "FENCE_UNCLOSED")

    def test_comment_marker_in_inline_code_opens_no_comment(self):
        files = valid_files()
        files["stories/STORY-01.md"] = STORY + "\nMarker `<!-- fdr:start ITER-` precedes (E-404).\n"
        self.assert_only_error(files, "CITE_UNRESOLVED")

    def test_tilde_fence_not_closed_by_backticks(self):
        files = valid_files()
        files["opportunity-tree.md"] = TREE + "\n~~~text\n```\nE-404\n```\n~~~\n"
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    # --- provisional IDs

    def test_provisional_in_comment_lowercase_and_long_digits(self):
        for leak in ("<!-- from PROBLEM-F01 -->", "Based on problem-f1.", "See Product-Fit-E002.", "From REVIEW-F7."):
            with self.subTest(leak=leak):
                files = valid_files()
                files["stories/STORY-01.md"] = STORY + "\n" + leak + "\n"
                self.assert_only_error(files, "PROVISIONAL_LEAK")

    def test_provisional_in_fence_is_ignored(self):
        files = valid_files()
        files["stories/STORY-01.md"] = STORY + "\n```text\nproblem-f1 PROBLEM-F01\n```\n"
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    # --- frontmatter escapes

    def test_yaml_escapes(self):
        v = load_validator()
        ok = {
            '"say \\"hi\\""': 'say "hi"',
            '"C:\\\\temp"': "C:\\temp",
            '"a\\tb"': "a\tb",
            '"caf\\u00e9"': "caf\u00e9",
            '"\\x41\\/\\_"': "A/\xa0",
            '"\\U0001F600"': "\U0001F600",
        }
        for raw, expected in ok.items():
            with self.subTest(raw=raw):
                value, quoted, err = v.parse_scalar(raw)
                self.assertIsNone(err, raw)
                self.assertEqual(value, expected)
        for raw in ('"C:\\path"', '"\\x4"', '"\\uZZZZ"', '"line\\nbreak"', '"end\\"', '"\\q"', '"\\L"'):
            with self.subTest(raw=raw):
                self.assertIsNotNone(v.parse_scalar(raw)[2], raw)

    def test_bad_escape_in_file(self):
        files = valid_files()
        files["opportunity-tree.md"] = TREE.replace('title: "Opportunity tree: Offline mode for boards"', 'title: "Opportunity tree: C:\\path"')
        self.assert_only_error(files, "FM_PARSE")

    # --- write-back

    def test_writeback_done_with_unknown_or_empty_ref(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(writeback="done", extra_frontmatter="writeback_ref: unknown\n")
        self.assert_only_error(files, "WRITEBACK_REF")
        files["dossier.md"] = dossier_text(writeback="done", extra_frontmatter="writeback_ref: \"\"\n")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 1, out)
        self.assertIn("WRITEBACK_REF", [c for level, c, _x in findings if level == "ERROR"], out)

    # --- frozen dossiers

    def test_frozen_dossier_checked_like_living_one(self):
        cases = (
            (dossier_text().replace("(E-001).", "(E-001, E-077)."), "CITE_UNRESOLVED"),
            (dossier_text(writeback="done"), "WRITEBACK_REF"),
            (dossier_text() + "\n<!-- PROBLEM-F03 -->\n", "PROVISIONAL_LEAK"),
            (dossier_text().replace("- F-002 [unknown]", "- F-001 [unknown]"), "ID_DUPLICATE"),
            (dossier_text().replace("iteration: ITER-01", "iteration: ITER-02"), "ID_MISMATCH"),
        )
        for text, code in cases:
            with self.subTest(code=code):
                files = valid_files()
                files["iterations/ITER-01/dossier-ITER-01.md"] = text
                self.assert_only_error(files, code)

    def test_frozen_dossier_missing_section_is_warning(self):
        files = valid_files()
        files["iterations/ITER-01/dossier-ITER-01.md"] = dossier_text().replace("## Limitations", "## Limits")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual(set(c for _l, c, _x in findings), {"DOSSIER_SECTION"}, out)

    def test_frozen_dossier_relative_links_resolve_from_its_folder(self):
        files = valid_files()
        living = "\nSee [tree](opportunity-tree.md) and [E](evidence-register.md#e-001).\n"
        frozen = ("\nSee [tree](../../opportunity-tree.md), [E](../../evidence-register.md#e-001), [web](https://example.com/x),"
                  " [top](#summary) and [this](dossier-ITER-01.md).\n\n```text\n[old](missing.md)\n```\n\nCode `[x](missing.md)`.\n")
        files["dossier.md"] = dossier_text() + living
        files["iterations/ITER-01/dossier-ITER-01.md"] = dossier_text() + frozen
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual(findings, [], out)
        files["iterations/ITER-01/dossier-ITER-01.md"] = dossier_text() + living
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual([(l, c) for l, c, _x in findings], [("WARN", "FROZEN_LINK"), ("WARN", "FROZEN_LINK")], out)

    # --- origin_key normalization

    def test_normalize_origin(self):
        v = load_validator()
        same = ("https://example.com/community/t/4471", "HTTPS://Example.COM/community/t/4471/",
                "https://example.com/community/t/4471?utm_source=x&utm_medium=y", "https://example.com/community/t/4471#post-3",
                "https://example.com:443/community/t/4471?ref=hn&fbclid=1&gclid=2")
        for origin in same:
            with self.subTest(origin=origin):
                self.assertEqual(v.normalize_origin(origin), "https://example.com/community/t/4471")
        self.assertNotEqual(v.normalize_origin("https://example.com/t?id=1"), v.normalize_origin("https://example.com/t?id=2"))
        self.assertNotEqual(v.normalize_origin("https://example.com/Path"), v.normalize_origin("https://example.com/path"))
        self.assertEqual(v.normalize_origin("doc:Notes/A.md/"), "doc:Notes/A.md/")

    def test_duplicate_origin_after_normalization(self):
        files = valid_files()
        files["evidence-register.md"] = REGISTER.replace("- duplicate_of: E-001", "- duplicate_of: none").replace(
            "- origin_key: https://example.com/community/t/4471\n- duplicate_of: none\n- confidence: low",
            "- origin_key: HTTPS://Example.com/community/t/4471/?utm_source=feed#reply\n- duplicate_of: none\n- confidence: low")
        self.assert_only_error(files, "EV_DUPLICATE_ORIGIN")
        files["evidence-register.md"] = REGISTER.replace("- duplicate_of: E-001", "- duplicate_of: none").replace(
            "- origin_key: https://example.com/community/t/4471\n- duplicate_of: none\n- confidence: low",
            "- origin_key: https://example.com/community/t/4472\n- duplicate_of: none\n- confidence: low")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    # --- agents of a closed iteration (T2)

    def test_closed_iteration_agent_sets(self):
        files = valid_files()
        files["iterations/ITER-01/ITER-01.md"] = manifest(agents_planned="  - problem\n  - ux\n  - review\n")
        self.assert_only_error(files, "ITER_AGENT")
        files["iterations/ITER-01/ITER-01.md"] = manifest(agents_planned="  - review\n")
        self.assert_only_error(files, "ITER_AGENT")
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="completed-with-limitations", agents_failed="  - problem\n")
        rc, findings, out = self.validate(files)
        self.assertIn("ITER_AGENT", [c for level, c, _x in findings if level == "ERROR"], out)

    def test_open_iteration_may_have_unplaced_agents(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(recommendation="pending", confidence="unknown")
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="in-progress", completed="none", step=7, gates_passed="[]",
                                                          agents_planned="  - problem\n  - ux\n  - review\n",
                                                          agents_completed="  - problem\n", extra=LOCK)
        files["iterations/ITER-01/dossier-ITER-01.md"] = None
        files["iterations/ITER-01/staging/review.md"] = None
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    def test_failed_agent_staging_consistency(self):
        passed = "".join("  - QG-%02d\n" % n for n in range(1, 13) if n != 3)
        limited = dict(status="completed-with-limitations", gates_passed=passed, gates_waived="  - QG-03\n",
                       agents_planned="  - problem\n  - ux\n  - review\n")
        files = valid_files()
        files["iterations/ITER-01/ITER-01.md"] = manifest(agents_failed="  - ux\n", **limited)
        files["iterations/ITER-01/staging/ux.md"] = staging("ux", status="failed")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        files["iterations/ITER-01/staging/ux.md"] = staging("ux", status="complete")
        self.assert_only_error(files, "STAGING_STATUS")
        files = valid_files()
        files["iterations/ITER-01/staging/ux.md"] = staging("ux", status="failed")
        self.assert_only_error(files, "STAGING_STATUS")

    # --- lock (T3)

    def test_in_progress_requires_lock_fields(self):
        files = valid_files()
        files["dossier.md"] = dossier_text(recommendation="pending", confidence="unknown")
        files["iterations/ITER-01/dossier-ITER-01.md"] = None
        files["iterations/ITER-01/staging/review.md"] = None
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="in-progress", completed="none", step=9, gates_passed="[]")
        self.assert_only_error(files, "ITER_LOCK")
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="in-progress", completed="none", step=9, gates_passed="[]",
                                                          extra=LOCK.replace("2026-03-10T11:02:00Z", "2026-03-10 11:02"))
        self.assert_only_error(files, "FM_VALUE")
        for good in ("2026-03-10T11:02Z", "2026-03-10T11:02:00.5+01:00", "2026-03-10T23:59:59-05:00"):
            with self.subTest(heartbeat=good):
                files["iterations/ITER-01/ITER-01.md"] = manifest(status="in-progress", completed="none", step=9, gates_passed="[]",
                                                                  extra=LOCK.replace("2026-03-10T11:02:00Z", good))
                self.assertEqual(self.validate(files)[0], 0)
        files["iterations/ITER-01/ITER-01.md"] = manifest(extra=LOCK.replace("attended: false", "attended: maybe"))
        files["iterations/ITER-01/dossier-ITER-01.md"] = dossier_text()
        files["iterations/ITER-01/staging/review.md"] = staging("review")
        files["dossier.md"] = dossier_text()
        self.assert_only_error(files, "FM_VALUE")

    def test_two_open_iterations(self):
        files = valid_files()
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="interrupted", completed="none", step=5, gates_passed="[]",
                                                          agents_completed="[]", extra=LOCK)
        files["iterations/ITER-01/dossier-ITER-01.md"] = None
        files["iterations/ITER-02/ITER-02.md"] = manifest(status="in-progress", completed="none", step=3, gates_passed="[]",
                                                          agents_completed="[]", extra=LOCK, ident="ITER-02")
        files["iterations/ITER-02/intake.md"] = INTAKE.replace("INTAKE-ITER-01", "INTAKE-ITER-02")
        files["dossier.md"] = dossier_text(recommendation="pending", confidence="unknown")
        self.assert_only_error(files, "ITER_CONCURRENT")
        self.build(files)
        rc, findings, out = self.run_validator(self.item, "--iteration", "ITER-01")
        self.assertIn("ITER_CONCURRENT", [c for _l, c, _x in findings], out)
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="failed", completed="2026-03-11", step=5, gates_passed="[]",
                                                          agents_completed="[]")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    # --- gates from the registry

    def test_quick_waivable_gates(self):
        passed = "".join("  - QG-%02d\n" % n for n in range(1, 13) if n not in (8, 10))
        files = valid_files()
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="completed-with-limitations", gates_passed=passed,
                                                          gates_waived="  - QG-08\n  - QG-10\n")
        self.assert_only_error(files, "ITER_WAIVER")
        files["iterations/ITER-01/ITER-01.md"] = manifest(status="completed-with-limitations", gates_passed=passed,
                                                          gates_waived="  - QG-08\n  - QG-10\n", mode="quick")
        files["dossier.md"] = dossier_text(recommendation="research-more").replace("mode: standard", "mode: quick")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)

    def test_quick_mode_needs_no_story_proposals(self):
        files = valid_files()
        quick = dossier_text(recommendation="research-more").replace("mode: standard", "mode: quick").replace("## Story proposals\n\nNone.\n", "")
        files["dossier.md"] = quick
        files["iterations/ITER-01/dossier-ITER-01.md"] = quick
        files["iterations/ITER-01/ITER-01.md"] = manifest(mode="quick")
        files["stories/STORY-01.md"] = None
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual(findings, [], out)

    # --- experiment outcome

    def test_experiment_outcome(self):
        files = valid_files()
        files["experiments/EXP-01.md"] = EXPERIMENT.replace("tags: []", "outcome: supported\ntags: []")
        self.assert_only_error(files, "EXP_OUTCOME")
        files["experiments/EXP-01.md"] = EXPERIMENT.replace("tags: []", "outcome: maybe\ntags: []")
        self.assert_only_error(files, "FM_ENUM")
        files["experiments/EXP-01.md"] = EXPERIMENT.replace("tags: []", "outcome: not-run\ntags: []")
        self.assertEqual(self.validate(files)[0], 0)
        files["experiments/EXP-01.md"] = EXPERIMENT.replace("status: proposed", "status: concluded").replace(
            "tags: []", "result: Not run\noutcome: not-run\ntags: []")
        self.assert_only_error(files, "EXP_OUTCOME")
        files["experiments/EXP-01.md"] = EXPERIMENT.replace("status: proposed", "status: concluded").replace(
            "tags: []", "result: Met - 6 of 8 reported lost updates\noutcome: supported\ntags: []")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual(findings, [], out)
        files["experiments/EXP-01.md"] = EXPERIMENT.replace("status: proposed", "status: concluded")
        rc, findings, out = self.validate(files)
        self.assertEqual(rc, 0, out)
        self.assertEqual(set(c for _l, c, _x in findings), {"EXP_OUTCOME"}, out)


class SelfCheckTest(unittest.TestCase):
    def test_self_check_passes(self):
        proc = subprocess.run([sys.executable, SCRIPT, "--self-check"], capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
        self.assertEqual(proc.stdout.strip(), "", proc.stdout)

    def test_every_code_is_documented(self):
        v = load_validator()
        codes = v.validator_codes()
        for code in ("RECOMMENDATION", "FENCE_UNCLOSED", "FILE_READ", "FM_PARSE", "ITER_LOCK", "ITER_CONCURRENT", "SELF_CODES"):
            self.assertIn(code, codes)
        with open(os.path.join(ROOT, "schemas", "README.md"), encoding="utf-8") as handle:
            readme = handle.read()
        for code in codes:
            self.assertIn("| `%s` |" % code, readme, code)

    def test_gate_lists_in_registry(self):
        import json
        with open(os.path.join(ROOT, "schemas", "registry.json"), encoding="utf-8") as handle:
            reg = json.load(handle)
        self.assertEqual(reg["non_waivable_gates"], ["QG-01", "QG-04", "QG-11", "QG-12"])
        self.assertEqual(reg["quick_waivable_gates"], ["QG-08", "QG-10"])

    def test_self_check_rejects_folder(self):
        proc = subprocess.run([sys.executable, SCRIPT, "--self-check", "x"], capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(proc.returncode, 2)


if __name__ == "__main__":
    unittest.main(verbosity=1)
