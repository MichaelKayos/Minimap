"""Shared code of the continuous-product-intelligence validators and delta tool.

Python 3.9+ standard library only. The data contract is
references/knowledge-management.md; field and enum lists come from
schemas/registry.json (path relative to this file's package root).

Issue lines are printed as ``path:line: LEVEL CODE message``.
"""

from __future__ import annotations

import datetime as _dt
import hashlib
import json
import os
import re
import sys
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple

PACKAGE_ROOT = Path(__file__).resolve().parent.parent
REGISTRY_PATH = PACKAGE_ROOT / "schemas" / "registry.json"

RUN_ID_RE = re.compile(r"^RUN-\d{8}-\d{2}$")
PB_ID_RE = re.compile(r"\bPB-\d{8}-\d{2}\b")
PROVISIONAL_RE = re.compile(r"\b[A-Z]+-[FE]\d{3}\b")
WIKILINK_RE = re.compile(r"\[\[([^\[\]]+?)\]\]")
LINK_VALUE_RE = re.compile(r"^\[\[([^\[\]|#]+)(#[^\[\]|]*)?(\|[^\[\]]*)?\]\]$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
KEY_RE = re.compile(r"^([A-Za-z0-9_-]+):(?:[ ](.*))?$")
SNAKE_RE = re.compile(r"^[a-z][a-z0-9_]*$")

# Types whose open notes need at least one evidence link (validate-research).
FINDING_TYPES = ("user-problem", "feature-request", "gap", "opportunity",
                 "market-signal", "recommendation", "backlog-candidate")
COMPLETED_RUN_STATUSES = ("completed", "completed-with-limitations")
CONFIDENCE_RANK = {"high": 3, "medium": 2, "low": 1, "unknown": 0}
# Run-level lists (status classes, release mapping, reports, gates, perspectives)
# live in schemas/registry.json; the accessors below read them.

# templates/<name>.md -> type whose required keys the template must carry.
TEMPLATE_TYPES = {
    "competitor-profile": "competitor",
    "capability": "capability",
    "user-problem": "user-problem",
    "feature-request": "feature-request",
    "product-gap": "gap",
    "opportunity": "opportunity",
    "evidence": "evidence",
    "market-signal": "market-signal",
    "segment": "segment",
    "recommendation": "recommendation",
    "proposed-backlog-item": "backlog-candidate",
    "product-decision": "decision",
    "product-baseline": "product-baseline",
    "research-run": "research-run",
    "staging": "staging",
    "executive-summary": "report",
    "research-report": "report",
    "research-delta-report": "report",
    "product-scorecard": "report",
    "capability-matrix": "report",
    "gap-inventory": "report",
    "needs-inventory": "report",
    "opportunity-inventory": "report",
    "backlog": "report",
    "research-quality-report": "report",
}

# schemas/<name>.md -> type.
SCHEMA_DOC_TYPES = {
    "product-baseline": "product-baseline",
    "competitor": "competitor",
    "capability": "capability",
    "user-problem": "user-problem",
    "feature-request": "feature-request",
    "product-gap": "gap",
    "opportunity": "opportunity",
    "evidence": "evidence",
    "market-signal": "market-signal",
    "segment": "segment",
    "research-run": "research-run",
    "recommendation": "recommendation",
    "backlog-candidate": "backlog-candidate",
    "product-decision": "decision",
    "snapshot": "snapshot",
    "report": "report",
    "staging": "staging",
}


# ---------------------------------------------------------------------------
# I/O helpers

def setup_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass


def run_main(main, argv) -> int:
    """Run a script's main; an unexpected exception is an internal error, exit 3."""
    try:
        return main(argv)
    except Exception as exc:  # noqa: BLE001 - every finding is an Issue; anything else is a bug
        import traceback
        traceback.print_exc()
        print("internal error: %s: %s (exit 3)" % (type(exc).__name__, exc), file=sys.stderr)
        return 3


def read_text(path) -> str:
    with open(path, "r", encoding="utf-8-sig", newline="") as fh:
        text = fh.read()
    return text.replace("\r\n", "\n").replace("\r", "\n")


def write_text(path, text: str) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


def posix(path) -> str:
    return str(path).replace("\\", "/")


def parse_date(value) -> Optional[_dt.date]:
    if not isinstance(value, str) or not DATE_RE.match(value):
        return None
    try:
        return _dt.date.fromisoformat(value)
    except ValueError:
        return None


def today_from(arg: Optional[str]) -> _dt.date:
    if arg:
        d = parse_date(arg)
        if d is None:
            raise ValueError("invalid date: %s" % arg)
        return d
    return _dt.date.today()


# ---------------------------------------------------------------------------
# Issues

class Issue:
    __slots__ = ("path", "line", "level", "code", "message")

    def __init__(self, path, line: int, level: str, code: str, message: str):
        self.path = posix(path)
        self.line = int(line) if line else 1
        self.level = level
        self.code = code
        self.message = message

    def key(self):
        return (self.path, self.line, self.level, self.code, self.message)

    def __str__(self):
        return "%s:%d: %s %s %s" % (self.path, self.line, self.level, self.code, self.message)


def print_issues(issues: Iterable[Issue]) -> int:
    """Print sorted, de-duplicated issues. Returns 1 if any ERROR, else 0."""
    seen = set()
    ordered = []
    for issue in sorted(issues, key=lambda i: i.key()):
        if issue.key() in seen:
            continue
        seen.add(issue.key())
        ordered.append(issue)
    for issue in ordered:
        print(str(issue))
    errors = sum(1 for i in ordered if i.level == "ERROR")
    warns = len(ordered) - errors
    print("%d error(s), %d warning(s)" % (errors, warns), file=sys.stderr)
    return 1 if errors else 0


# ---------------------------------------------------------------------------
# Registry

_REGISTRY_CACHE: Dict[str, dict] = {}


def load_registry(path=None) -> dict:
    p = Path(path) if path else REGISTRY_PATH
    key = str(p)
    if key not in _REGISTRY_CACHE:
        with open(p, "r", encoding="utf-8-sig") as fh:
            _REGISTRY_CACHE[key] = json.load(fh)
    return _REGISTRY_CACHE[key]


def type_fields(registry: dict, type_name: str) -> Tuple[Dict[str, str], Dict[str, str]]:
    """Return (required, optional) field -> field type for a type, common fields included."""
    spec = registry["types"][type_name]
    required: Dict[str, str] = {}
    optional: Dict[str, str] = {}
    if spec.get("entity"):
        required.update(registry["common_entity_fields"]["required"])
        optional.update(registry["common_entity_fields"]["optional"])
    required.update(spec.get("required", {}))
    optional.update(spec.get("optional", {}))
    for k in required:
        optional.pop(k, None)
    return required, optional


def entity_types(registry: dict) -> List[str]:
    return sorted(t for t, s in registry["types"].items() if s.get("entity"))


def status_class(registry: dict, type_name, cls: str) -> frozenset:
    """Statuses of class cls (terminal, closed, evidence_exempt, human_only) of a type."""
    spec = registry.get("status_classes", {}).get("types", {}).get(type_name, {})
    return frozenset(spec.get(cls, []))


def human_only_priority_classes(registry: dict) -> frozenset:
    return frozenset(registry.get("status_classes", {}).get("human_only_priority_classes", []))


def status_to_delta(registry: dict) -> Dict[str, str]:
    return dict(registry.get("status_classes", {}).get("status_to_delta", {}))


def release_to_state(registry: dict) -> Dict[str, List[str]]:
    return {k: list(v) for k, v in registry.get("release_to_state", {}).items() if not k.startswith("$")}


def gate_ids(registry: dict) -> List[str]:
    return [k for k in registry.get("gates", {}) if not k.startswith("$")]


def mode_depth_keys(mode, depth) -> List[str]:
    """Lookup keys of a run, most specific first: <mode>/<depth>, then <mode>/*."""
    return ["%s/%s" % (mode, depth), "%s/*" % mode]


def lookup_mode_depth(table: dict, mode, depth):
    for key in mode_depth_keys(mode, depth):
        if key in table:
            return key, table[key]
    return None, None


def perspective_column(registry: dict, mode, depth) -> Optional[str]:
    """Column of the perspective table for a run: the mode, or incremental/<depth>."""
    spec = registry.get("perspectives", {})
    columns = spec.get("columns", [])
    for key in ("%s/%s" % (mode, depth), str(mode)):
        key = spec.get("column_for", {}).get(key, key)
        if key in columns:
            return key
    return None


def perspective_codes(registry: dict, mode, depth) -> Dict[str, str]:
    """agent_key -> M, T, F or - for the run's mode and depth ({} when unknown)."""
    spec = registry.get("perspectives", {})
    col = perspective_column(registry, mode, depth)
    if col is None:
        return {}
    i = spec["columns"].index(col)
    return {agent: codes[i] for agent, codes in spec.get("agents", {}).items()}


def required_report_kinds(registry: dict, mode, depth, backlog_changed: bool) -> List[str]:
    table = registry.get("required_reports", {})
    _key, kinds = lookup_mode_depth(table, mode, depth)
    kinds = list(kinds or [])
    if backlog_changed and kinds:
        kinds += table.get("when_backlog_changed", [])
    order = registry["enums"]["report_kind"]
    return sorted(set(kinds), key=lambda k: order.index(k) if k in order else len(order))


def reviews_all_gaps(registry: dict, mode, depth) -> bool:
    keys = registry.get("gap_review_modes", {}).get("keys", [])
    return any(k in keys for k in mode_depth_keys(mode, depth))


# ---------------------------------------------------------------------------
# Frontmatter (flat subset, knowledge-management.md section 4)

class Frontmatter:
    def __init__(self):
        self.present = False
        self.data: Dict[str, object] = {}       # str | list[str] | None (None: unparsable value)
        self.lines: Dict[str, int] = {}         # key -> line number
        self.quoted: Dict[str, object] = {}     # bool | list[bool]
        self.item_lines: Dict[str, List[int]] = {}
        self.errors: List[Tuple[int, str, str]] = []  # (line, code, message)
        self.body = ""
        self.body_start = 1                     # file line number of first body line


# Characters that YAML or Obsidian treat as line breaks or that break parsers.
FORBIDDEN_CHARS = {"\x00": "NUL", "\x85": "U+0085", "\u2028": "U+2028", "\u2029": "U+2029"}
# Escapes of YAML 1.2 double-quoted scalars (single-character form).
_DQ_SIMPLE = {"0": "\x00", "a": "\a", "b": "\b", "t": "\t", "\t": "\t", "n": "\n", "v": "\v",
              "f": "\f", "r": "\r", "e": "\x1b", " ": " ", '"': '"', "/": "/", "\\": "\\",
              "N": "\x85", "_": "\xa0", "L": "\u2028", "P": "\u2029"}
_DQ_HEX = {"x": 2, "u": 4, "U": 8}
NULL_LITERALS = ("~", "null", "Null", "NULL")


def _decode_double_quoted(inner: str):
    """Decode the inside of a YAML double-quoted scalar. Returns (value, error)."""
    out = []
    i = 0
    while i < len(inner):
        ch = inner[i]
        if ch != "\\":
            out.append(ch)
            i += 1
            continue
        nxt = inner[i + 1] if i + 1 < len(inner) else ""
        if nxt in _DQ_SIMPLE and nxt:
            out.append(_DQ_SIMPLE[nxt])
            i += 2
            continue
        if nxt in _DQ_HEX and nxt:
            n = _DQ_HEX[nxt]
            digits = inner[i + 2:i + 2 + n]
            if len(digits) == n and re.fullmatch(r"[0-9A-Fa-f]+", digits):
                cp = int(digits, 16)
                if cp <= 0x10FFFF and not 0xD800 <= cp <= 0xDFFF:
                    out.append(chr(cp))
                    i += 2 + n
                    continue
            return None, ("FM_QUOTE", "invalid \\%s escape in double-quoted value" % nxt)
        return None, ("FM_QUOTE", "invalid escape \\%s in double-quoted value; write \\\\ for a backslash" % nxt)
    value = "".join(out)
    bad = [name for ch, name in FORBIDDEN_CHARS.items() if ch in value]
    if bad:
        return None, ("FM_CHAR", "double-quoted value decodes to %s, which is not allowed" % ", ".join(bad))
    return value, None


def _parse_scalar(raw: str):
    """Return (value, quoted, error) where error is (code, message) or None.

    value is a str, or the empty list for the literal [].
    """
    s = raw.strip()
    if s.startswith('"'):
        m = re.match(r'^"((?:[^"\\]|\\.)*)"$', s)
        if not m:
            return None, True, ("FM_QUOTE", "unterminated or trailing text after double-quoted value")
        value, err = _decode_double_quoted(m.group(1))
        return value, True, err
    if s.startswith("'"):
        m = re.match(r"^'((?:[^']|'')*)'$", s)
        if not m:
            return None, True, ("FM_QUOTE", "unterminated or trailing text after single-quoted value")
        return m.group(1).replace("''", "'"), True, None
    if s == "[]":
        return [], False, None
    if s.startswith("[["):
        return None, False, ("FM_UNQUOTED_WIKILINK", "wikilink must be double-quoted: %s" % s)
    if s.startswith("["):
        return None, False, ("FM_INLINE_LIST", "inline lists other than [] are not allowed; use a block list")
    if s.startswith("{"):
        return None, False, ("FM_NESTED_MAP", "inline maps are not allowed")
    if re.match(r"^[|>][-+0-9]*$", s):
        return None, False, ("FM_MULTILINE", "multi-line scalars (| or >) are not allowed")
    if s in NULL_LITERALS:
        return None, False, ("FM_NULL", "null (%s) is not allowed; write unknown, none or []" % s)
    if s[:1] in ("&", "*"):
        return None, False, ("FM_ANCHOR", "anchors and aliases are not allowed")
    if s[:1] in ("!", "%", "@", "`", "#"):
        return None, False, ("FM_NEEDS_QUOTES", "value starting with %r must be double-quoted" % s[:1])
    if s in ("-", "?") or s.startswith("- ") or s.startswith("? "):
        return None, False, ("FM_NEEDS_QUOTES", "value starting with %r must be double-quoted" % s[:2].rstrip())
    if ": " in s or s.endswith(":"):
        return None, False, ("FM_NEEDS_QUOTES", "value containing ': ' must be double-quoted")
    if " #" in s:
        return None, False, ("FM_NEEDS_QUOTES", "value containing ' #' must be double-quoted")
    return s, False, None


def parse_frontmatter(text: str) -> Frontmatter:
    fm = Frontmatter()
    lines = text.split("\n")
    if not lines or lines[0].rstrip() != "---":
        fm.errors.append((1, "FM_MISSING", "file does not start with a --- frontmatter block"))
        fm.body = text
        return fm
    end = None
    for i in range(1, len(lines)):
        if lines[i].rstrip() == "---":
            end = i
            break
    if end is None:
        fm.errors.append((1, "FM_UNTERMINATED", "frontmatter block is not closed with ---"))
        fm.body = ""
        return fm
    fm.present = True
    fm.body = "\n".join(lines[end + 1:])
    fm.body_start = end + 2
    current_list: Optional[str] = None
    list_indent: Dict[str, int] = {}
    items_seen: Dict[str, int] = {}             # list item lines per key, failed ones included
    broken: set = set()                         # list keys with an unparsable item

    def item_error(key, lineno, code, msg):
        fm.errors.append((lineno, code, msg))
        broken.add(key)

    for idx in range(1, end):
        line = lines[idx]
        lineno = idx + 1
        bad = [name for ch, name in FORBIDDEN_CHARS.items() if ch in line]
        if bad:
            fm.errors.append((lineno, "FM_CHAR", "character %s is not allowed in frontmatter" % ", ".join(bad)))
            if current_list is not None:
                broken.add(current_list)
            continue
        if "\t" in line:
            fm.errors.append((lineno, "FM_TAB", "tabs are not allowed in frontmatter"))
            continue
        if not line.strip():
            continue
        if line.lstrip().startswith("#"):
            fm.errors.append((lineno, "FM_COMMENT", "comments are not allowed in the flat frontmatter subset"))
            continue
        stripped = line.strip()
        indent = len(line) - len(line.lstrip(" "))
        if stripped == "-" or stripped.startswith("- "):
            if current_list is None:
                fm.errors.append((lineno, "FM_SYNTAX", "list item without a preceding key"))
                continue
            key = current_list
            items_seen[key] = items_seen.get(key, 0) + 1
            if list_indent.setdefault(key, indent) != indent:
                item_error(key, lineno, "FM_INDENT", "items of %s use mixed indentation (%d and %d spaces)"
                           % (key, list_indent[key], indent))
                continue
            item_raw = stripped[1:].strip()
            if not item_raw:
                item_error(key, lineno, "FM_EMPTY_VALUE", "empty list item in %s" % key)
                continue
            if item_raw == "-" or item_raw.startswith("- "):
                item_error(key, lineno, "FM_NESTED_MAP", "nested lists are not allowed")
                continue
            if re.match(r"^[A-Za-z0-9_-]+:( |$)", item_raw):
                item_error(key, lineno, "FM_NESTED_MAP", "maps inside lists are not allowed")
                continue
            value, quoted, err = _parse_scalar(item_raw)
            if err:
                item_error(key, lineno, err[0], err[1])
                continue
            if isinstance(value, list):
                item_error(key, lineno, "FM_INLINE_LIST", "nested empty list inside a block list")
                continue
            fm.data[key].append(value)  # type: ignore[union-attr]
            fm.quoted[key].append(quoted)  # type: ignore[union-attr]
            fm.item_lines[key].append(lineno)
            continue
        if indent:
            fm.errors.append((lineno, "FM_NESTED_MAP", "indented line is not a list item; nested maps are not allowed"))
            continue
        m = KEY_RE.match(line.rstrip())
        if not m:
            fm.errors.append((lineno, "FM_SYNTAX", "expected 'key: value'"))
            current_list = None
            continue
        key, raw = m.group(1), m.group(2)
        if not SNAKE_RE.match(key):
            fm.errors.append((lineno, "FM_KEY_FORMAT", "key %r is not snake_case ASCII" % key))
        if key in fm.data:
            fm.errors.append((lineno, "FM_DUPLICATE_KEY", "key %r appears twice" % key))
            current_list = None
            continue
        fm.lines[key] = lineno
        if raw is None or not raw.strip():
            fm.data[key] = []
            fm.quoted[key] = []
            fm.item_lines[key] = []
            current_list = key
            continue
        current_list = None
        value, quoted, err = _parse_scalar(raw)
        if err:
            fm.errors.append((lineno, err[0], err[1]))
            fm.data[key] = None
            fm.quoted[key] = False
            continue
        fm.data[key] = value
        fm.quoted[key] = quoted
        if isinstance(value, list):
            fm.quoted[key] = []
            fm.item_lines[key] = []
    for key in list(fm.data):
        if key in broken:
            # One error per broken item; the list itself counts as unparsable, so later
            # checks (types, evidence rules) do not report the same line again.
            fm.data[key] = None
        elif isinstance(fm.data[key], list) and not fm.data[key] and items_seen.get(key, 0) == 0 \
                and _was_bare_key(lines, fm.lines[key]):
            # A bare key with no list items is an empty value, not an empty list.
            fm.data[key] = None
            fm.errors.append((fm.lines[key], "FM_EMPTY_VALUE",
                              "%s has no value; write unknown, none or [] instead" % key))
    return fm


def _was_bare_key(lines: List[str], lineno: int) -> bool:
    m = KEY_RE.match(lines[lineno - 1].rstrip())
    return bool(m) and (m.group(2) is None or not m.group(2).strip())


# ---------------------------------------------------------------------------
# Wikilinks, code blocks, body tables

def link_target(inner: str) -> str:
    """Target ID of a wikilink's inner text: [[ID]], [[ID|alias]], [[ID#heading]]."""
    target = re.split(r"\\?\||#", inner, maxsplit=1)[0]
    return target.strip()


def parse_link_value(value) -> Optional[str]:
    """Return the target if value is exactly one wikilink, else None."""
    if not isinstance(value, str):
        return None
    m = LINK_VALUE_RE.match(value.strip())
    if not m:
        return None
    return m.group(1).strip()


def strip_code(lines: List[str], inline: bool = True) -> List[str]:
    """Blank out fenced code blocks and inline code spans, keeping line count."""
    out = []
    fence = None
    for line in lines:
        s = line.lstrip()
        if fence is None and (s.startswith("```") or s.startswith("~~~")):
            fence = s[:3]
            out.append("")
            continue
        if fence is not None:
            if s.startswith(fence):
                fence = None
            out.append("")
            continue
        out.append(re.sub(r"`[^`]*`", "", line) if inline else line)
    return out


def body_wikilinks(fm: Frontmatter) -> List[Tuple[str, int]]:
    result = []
    for offset, line in enumerate(strip_code(fm.body.split("\n"))):
        for m in WIKILINK_RE.finditer(line):
            result.append((link_target(m.group(1)), fm.body_start + offset))
    return result


def frontmatter_wikilinks(fm: Frontmatter) -> List[Tuple[str, int, str]]:
    """(target, line, key) for every wikilink inside frontmatter values."""
    result = []
    for key in sorted(fm.data):
        value = fm.data[key]
        if isinstance(value, list):
            for item, lineno in zip(value, fm.item_lines.get(key, [])):
                for m in WIKILINK_RE.finditer(item):
                    result.append((link_target(m.group(1)), lineno, key))
        elif isinstance(value, str):
            for m in WIKILINK_RE.finditer(value):
                result.append((link_target(m.group(1)), fm.lines.get(key, 1), key))
    return result


def frontmatter_link_targets(fm: Frontmatter) -> List[str]:
    return [t for t, _l, _k in frontmatter_wikilinks(fm)]


def split_table_row(line: str) -> List[str]:
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|") and not s.endswith("\\|"):
        s = s[:-1]
    cells = re.split(r"(?<!\\)\|", s)
    return [c.strip() for c in cells]


def find_section_table(fm: Frontmatter, heading: str):
    """Return (header, rows, header_line) of the first table under '## heading'.

    rows is a list of (cells, line). Returns None if the heading is absent and
    (None, [], line) if the heading exists but no table follows it.
    """
    lines = strip_code(fm.body.split("\n"), inline=False)
    target = "## " + heading
    for i, line in enumerate(lines):
        if line.strip() != target:
            continue
        j = i + 1
        # Skip blank lines and intro paragraphs up to the table or the next heading.
        while j < len(lines) and not lines[j].lstrip().startswith("|") \
                and not re.match(r"^#{1,6}\s", lines[j].strip()):
            j += 1
        if j >= len(lines) or not lines[j].lstrip().startswith("|"):
            return None, [], fm.body_start + i
        header = split_table_row(lines[j])
        header_line = fm.body_start + j
        j += 1
        if j < len(lines) and re.match(r"^\s*\|?\s*:?-{2,}", lines[j]):
            j += 1
        rows = []
        while j < len(lines) and lines[j].lstrip().startswith("|"):
            rows.append((split_table_row(lines[j]), fm.body_start + j))
            j += 1
        return header, rows, header_line
    return None


def cell_links(cell: str) -> List[str]:
    return [link_target(m.group(1)) for m in WIKILINK_RE.finditer(cell)]


def is_link_cell(cell: str) -> bool:
    """A link cell holds one or more wikilinks (separated by commas/spaces), '-' or 'none'."""
    if cell.strip() in ("-", "none"):
        return True
    rest = WIKILINK_RE.sub("", cell)
    return bool(WIKILINK_RE.search(cell)) and re.fullmatch(r"[\s,;]*", rest) is not None


# ---------------------------------------------------------------------------
# Notes and knowledge base discovery

class Note:
    def __init__(self, path: Path, kb: Optional[Path] = None):
        self.path = Path(path)
        self.kb = kb
        self.stem = self.path.stem
        try:
            self.text = read_text(self.path)
        except UnicodeDecodeError as exc:
            self.text = ""
            self.fm = Frontmatter()
            self.fm.errors.append((1, "FM_ENCODING", "file is not valid UTF-8 (byte %d)" % exc.start))
        else:
            self.fm = parse_frontmatter(self.text)
        t = self.fm.data.get("type")
        self.type = t if isinstance(t, str) else None

    @property
    def display(self) -> str:
        return posix(self.path)

    @property
    def rel(self) -> str:
        if self.kb is None:
            return posix(self.path)
        return posix(os.path.relpath(self.path, self.kb))

    def get(self, key, default=None):
        value = self.fm.data.get(key, default)
        return default if value is None else value

    def line(self, key) -> int:
        return self.fm.lines.get(key, 1)

    def links(self, key) -> List[str]:
        value = self.fm.data.get(key)
        if isinstance(value, list):
            return [t for t in (parse_link_value(v) for v in value) if t]
        t = parse_link_value(value)
        return [t] if t else []

    def is_in_staging(self) -> bool:
        parts = self.rel.split("/")
        return len(parts) >= 3 and parts[0] == "runs" and parts[2] == "staging"


def run_folders(kb: Path) -> List[str]:
    runs = Path(kb) / "runs"
    if not runs.is_dir():
        return []
    return sorted(p.name for p in runs.iterdir() if p.is_dir() and RUN_ID_RE.match(p.name))


def discover_note_paths(kb: Path, registry: dict) -> List[Path]:
    kb = Path(kb)
    paths: List[Path] = []
    folders = sorted({s["folder"] for s in registry["types"].values() if "<RUN>" not in s["folder"]})
    for folder in folders:
        d = kb / folder
        if d.is_dir():
            paths.extend(p for p in d.iterdir() if p.is_file() and p.suffix == ".md")
    for run in run_folders(kb):
        rd = kb / "runs" / run
        paths.extend(p for p in rd.iterdir() if p.is_file() and p.suffix == ".md")
        for sub in ("reports", "staging"):
            sd = rd / sub
            if sd.is_dir():
                paths.extend(p for p in sd.iterdir() if p.is_file() and p.suffix == ".md")
    return sorted(paths, key=lambda p: posix(p))


def load_notes(kb: Path, registry: dict) -> List[Note]:
    return [Note(p, Path(kb)) for p in discover_note_paths(kb, registry)]


def expected_folder(note: Note, registry: dict) -> Optional[str]:
    if note.type not in registry["types"]:
        return None
    folder = registry["types"][note.type]["folder"]
    parts = note.rel.split("/")
    if "<RUN>" in folder:
        if len(parts) >= 2 and parts[0] == "runs":
            folder = folder.replace("<RUN>", parts[1])
    return folder


def id_index(notes: List[Note]) -> Dict[str, List[Note]]:
    index: Dict[str, List[Note]] = {}
    for note in notes:
        index.setdefault(note.stem, []).append(note)
    return index


# ---------------------------------------------------------------------------
# Frontmatter validation

def _check_value(ftype: str, key: str, value, quoted, note: Note, registry: dict,
                 status_list: List[str], issues: List[Issue]) -> None:
    path = note.display
    line = note.line(key)

    def err(code, msg, ln=None):
        issues.append(Issue(path, ln or line, "ERROR", code, msg))

    if value is None:
        return  # parse error already reported
    if ftype in ("link-list", "string-list"):
        if not isinstance(value, list):
            err("FM_TYPE", "%s must be a block list ([] when empty)" % key)
            return
        if ftype == "link-list":
            for item, q, ln in zip(value, quoted, note.fm.item_lines.get(key, [])):
                if parse_link_value(item) is None:
                    err("FM_LINK", "%s item %r is not a single wikilink" % (key, item), ln)
                elif not q:
                    err("FM_UNQUOTED_WIKILINK", "%s item must be double-quoted" % key, ln)
        return
    if isinstance(value, list):
        err("FM_TYPE", "%s must be a scalar, not a list" % key)
        return
    if ftype == "string":
        if not value.strip():
            err("FM_EMPTY_VALUE", "%s is empty; write unknown instead" % key)
    elif ftype == "int":
        if quoted or not re.fullmatch(r"\d+", value):
            err("FM_TYPE", "%s must be a non-negative integer, got %r" % (key, value))
    elif ftype == "bool":
        if quoted or value not in ("true", "false"):
            err("FM_TYPE", "%s must be true or false, got %r" % (key, value))
    elif ftype == "score":
        if quoted or value not in ("0", "1", "2", "3", "unknown"):
            err("FM_TYPE", "%s must be 0, 1, 2, 3 or unknown, got %r" % (key, value))
    elif ftype in ("date", "date-or-unknown", "date-or-none"):
        literal = {"date-or-unknown": "unknown", "date-or-none": "none"}.get(ftype)
        if literal and value == literal:
            return
        if parse_date(value) is None:
            allowed = "an ISO date" + (" or %s" % literal if literal else "")
            err("FM_DATE", "%s must be %s, got %r" % (key, allowed, value))
    elif ftype in ("link", "link-or-none"):
        if ftype == "link-or-none" and value == "none" and not quoted:
            return
        if parse_link_value(value) is None:
            err("FM_LINK", "%s must be a single wikilink%s, got %r"
                % (key, " or none" if ftype == "link-or-none" else "", value))
        elif not quoted:
            err("FM_UNQUOTED_WIKILINK", "%s must be double-quoted" % key)
    elif ftype == "status":
        if value not in status_list:
            err("FM_STATUS", "status %r is not one of: %s" % (value, ", ".join(status_list)))
    elif ftype.startswith("enum:"):
        name = ftype[5:]
        allowed = registry["enums"].get(name, [])
        if value not in allowed:
            err("FM_ENUM", "%s %r is not one of %s: %s" % (key, value, name, ", ".join(allowed)))
    else:
        err("FM_REGISTRY", "unknown field type %r for %s in registry" % (ftype, key))


def validate_note_frontmatter(note: Note, registry: dict) -> List[Issue]:
    issues: List[Issue] = []
    path = note.display
    fm = note.fm
    for lineno, code, msg in fm.errors:
        issues.append(Issue(path, lineno, "ERROR", code, msg))
    if not fm.present:
        return issues
    if "type" not in fm.data:
        issues.append(Issue(path, 1, "ERROR", "FM_MISSING_FIELD", "required field type is missing"))
        return issues
    t = note.type
    if t not in registry["types"]:
        issues.append(Issue(path, note.line("type"), "ERROR", "FM_UNKNOWN_TYPE", "unknown type %r" % (fm.data.get("type"),)))
        return issues
    spec = registry["types"][t]
    required, optional = type_fields(registry, t)
    for key in sorted(required):
        if key not in fm.data:
            issues.append(Issue(path, 1, "ERROR", "FM_MISSING_FIELD", "required field %s is missing" % key))
    for key in sorted(fm.data):
        if key not in required and key not in optional:
            issues.append(Issue(path, note.line(key), "WARN", "FM_UNKNOWN_FIELD", "field %s is not defined for type %s" % (key, t)))
            continue
        ftype = required.get(key) or optional[key]
        _check_value(ftype, key, fm.data[key], fm.quoted.get(key), note, registry, spec.get("status", []), issues)

    # ID checks
    id_value = fm.data.get("id")
    if isinstance(id_value, str):
        if id_value != note.stem:
            issues.append(Issue(path, note.line("id"), "ERROR", "FM_ID_FILENAME",
                                "id %r differs from filename stem %r" % (id_value, note.stem)))
        if spec.get("entity"):
            pattern = r"^%s-\d{4,}$" % re.escape(spec["prefix"])
        else:
            pattern = spec.get("id_pattern", ".*")
        if not re.match(pattern, id_value):
            issues.append(Issue(path, note.line("id"), "ERROR", "FM_ID_FORMAT",
                                "id %r does not match %s for type %s" % (id_value, pattern, t)))
        _check_run_bound_id(note, t, id_value, issues)

    # Body tables
    for heading, tspec in sorted(spec.get("body_tables", {}).items()):
        issues.extend(_check_body_table(note, heading, tspec, registry))
    return issues


def _check_run_bound_id(note: Note, t: str, id_value: str, issues: List[Issue]) -> None:
    run = parse_link_value(note.fm.data.get("run"))
    if not run:
        return
    path = note.display
    expected = None
    if t == "report":
        kind = note.fm.data.get("report_kind")
        if isinstance(kind, str):
            expected = "%s-%s" % (run, kind)
    elif t == "staging":
        agent = note.fm.data.get("agent")
        if isinstance(agent, str):
            expected = "STG-%s-%s" % (run, agent)
    elif t == "snapshot":
        expected = "SNAP-%s" % run
    if expected and id_value != expected:
        issues.append(Issue(path, note.line("id"), "ERROR", "FM_ID_MISMATCH",
                            "id %r should be %r (from run and kind/agent)" % (id_value, expected)))


def _check_body_table(note: Note, heading: str, tspec: dict, registry: dict) -> List[Issue]:
    issues: List[Issue] = []
    path = note.display
    found = find_section_table(note.fm, heading)
    if found is None:
        issues.append(Issue(path, note.fm.body_start, "WARN", "TABLE_MISSING", "section '## %s' is missing" % heading))
        return issues
    header, rows, hline = found
    if header is None:
        issues.append(Issue(path, hline, "WARN", "TABLE_MISSING", "section '## %s' has no table" % heading))
        return issues
    columns = tspec["columns"]
    if header != columns:
        issues.append(Issue(path, hline, "ERROR", "TABLE_COLUMNS",
                            "table '%s' columns %s, expected %s" % (heading, " | ".join(header), " | ".join(columns))))
        return issues
    for cells, line in rows:
        if len(cells) != len(columns):
            issues.append(Issue(path, line, "ERROR", "TABLE_ROW", "row has %d cells, expected %d" % (len(cells), len(columns))))
            continue
        row = dict(zip(columns, cells))
        for col, enum_name in sorted(tspec.get("enum_columns", {}).items()):
            allowed = registry["enums"].get(enum_name, [])
            value = row[col].strip("` ")
            if value not in allowed:
                issues.append(Issue(path, line, "ERROR", "TABLE_ENUM",
                                    "%s %r is not one of %s: %s" % (col, row[col], enum_name, ", ".join(allowed))))
        for col in tspec.get("link_columns", []):
            if not is_link_cell(row[col]):
                issues.append(Issue(path, line, "ERROR", "TABLE_LINK",
                                    "%s cell %r must hold wikilinks, - or none" % (col, row[col])))
    return issues


# ---------------------------------------------------------------------------
# Reference validation

SKIP_DIRS = (".obsidian", ".git", ".trash", "__pycache__")


def undiscovered_typed_notes(kb: Path, registry: dict, discovered: Iterable[Path]) -> List[Issue]:
    """WARN for .md files with a registry type outside the folders the validators read."""
    kb = Path(kb)
    known = {os.path.normcase(os.path.abspath(p)) for p in discovered}
    issues: List[Issue] = []
    for dirpath, dirnames, filenames in os.walk(kb):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS and not d.startswith("."))
        for name in sorted(filenames):
            if not name.endswith(".md"):
                continue
            path = Path(dirpath) / name
            if os.path.normcase(os.path.abspath(path)) in known:
                continue
            try:
                fm = parse_frontmatter(read_text(path))
            except (UnicodeDecodeError, OSError):
                continue
            t = fm.data.get("type")
            if isinstance(t, str) and t in registry["types"]:
                folder = registry["types"][t]["folder"]
                issues.append(Issue(posix(path), fm.lines.get("type", 1), "WARN", "REF_UNDISCOVERED",
                                    "note of type %s lies outside the folders the validators read (%s/); "
                                    "it is neither validated nor counted" % (t, folder)))
    return issues


def validate_references(notes: List[Note], registry: dict, kb: Optional[Path] = None) -> List[Issue]:
    issues: List[Issue] = []
    index = id_index(notes)
    supersede_statuses = {s for s, d in status_to_delta(registry).items() if d == "superseded"}
    for nid in sorted(index):
        group = index[nid]
        if len(group) > 1:
            others = ", ".join(sorted(n.rel for n in group))
            for n in group:
                issues.append(Issue(n.display, 1, "ERROR", "REF_DUPLICATE_ID", "ID %s is used by several notes: %s" % (nid, others)))
    for note in notes:
        path = note.display
        exp = expected_folder(note, registry)
        if exp is not None:
            actual = note.rel.rsplit("/", 1)[0] if "/" in note.rel else ""
            if actual != exp:
                issues.append(Issue(path, note.line("type"), "ERROR", "REF_WRONG_FOLDER",
                                    "type %s belongs in %s/, found in %s/" % (note.type, exp, actual)))
        links = [(t, ln) for t, ln, _k in frontmatter_wikilinks(note.fm)] + body_wikilinks(note.fm)
        for target, line in links:
            if target not in index:
                issues.append(Issue(path, line, "ERROR", "REF_UNRESOLVED", "wikilink [[%s]] does not resolve to a note in the KB" % target))
        # Provisional IDs belong to staging files and to the merge map of the run manifest (SOP step 11).
        if not note.is_in_staging() and note.type != "research-run":
            fm_part = note.text.split("\n")[: note.fm.body_start - 1] if note.fm.present else []
            lines = [(l, i + 1) for i, l in enumerate(fm_part)]
            lines += [(l, note.fm.body_start + i) for i, l in enumerate(strip_code(note.fm.body.split("\n")))]
            for text, line in lines:
                for m in PROVISIONAL_RE.finditer(text):
                    issues.append(Issue(path, line, "ERROR", "REF_PROVISIONAL_ID",
                                        "provisional ID %s outside runs/*/staging/ and the run manifest" % m.group(0)))
        for key in ("superseded_by", "duplicate_of"):
            for target in note.links(key):
                if target not in index:
                    issues.append(Issue(path, note.line(key), "ERROR", "REF_TARGET_MISSING", "%s target %s does not exist" % (key, target)))
                elif target == note.stem:
                    issues.append(Issue(path, note.line(key), "ERROR", "REF_SELF", "%s points at the note itself" % key))
        if note.links("superseded_by"):
            status = note.get("status")
            if status not in supersede_statuses:
                issues.append(Issue(path, note.line("superseded_by"), "WARN", "REF_SUPERSEDED_STATUS",
                                    "superseded_by is set but status is %r (expected %s)"
                                    % (status, " or ".join(sorted(supersede_statuses)))))
    if kb is not None:
        issues.extend(undiscovered_typed_notes(kb, registry, [n.path for n in notes]))
    return issues


# ---------------------------------------------------------------------------
# History section, snapshot rows, hashes (generate-delta)

HASH_DROP_KEYS = ("last_run", "delta", "last_reviewed")
SNAPSHOT_COLUMNS = ["ID", "Type", "Title", "Status", "Delta", "Confidence", "Priority",
                    "Attractiveness", "Severity", "Evidence", "Last reviewed", "Hash"]
FILES_COLUMNS = ["Path", "sha256-12"]
HISTORY_RE = re.compile(r"^##\s+History\s*$")


def _history_scan(body: str):
    """Yield (offset, line, in_history, in_code) for each body line, fence-aware.

    The History section runs from a '## History' heading outside code fences to the
    next heading of level 1 or 2 outside code fences.
    """
    in_history = False
    fence = None
    for offset, line in enumerate(body.split("\n")):
        s = line.strip()
        if fence is not None:
            if s.startswith(fence):
                fence = None
            yield offset, line, in_history, True
            continue
        if s.startswith("```") or s.startswith("~~~"):
            fence = s[:3]
            yield offset, line, in_history, True
            continue
        if HISTORY_RE.match(s):
            in_history = True
            yield offset, line, True, False
            continue
        if in_history and re.match(r"^#{1,2}\s", s):
            in_history = False
        yield offset, line, in_history, False


def body_without_history(body: str) -> str:
    return "\n".join(line for _o, line, in_hist, _c in _history_scan(body) if not in_hist)


def history_entries(fm: Frontmatter) -> List[Tuple[Optional[str], int]]:
    """(run of the entry, file line) for each '- ' line of the History section.

    The run of an entry is the target of its first wikilink, as in
    '- 2026-12-11 [[RUN-20261211-01]] new (external): ...'.
    """
    out = []
    for offset, line, in_hist, in_code in _history_scan(fm.body):
        s = line.strip()
        if in_hist and not in_code and s.startswith("- "):
            m = WIKILINK_RE.search(s)
            out.append((link_target(m.group(1)) if m else None, fm.body_start + offset))
    return out


def note_hash(text: str) -> str:
    """First 12 hex chars of sha256 over the note's content without volatile parts.

    Definition: the frontmatter is parsed (flat subset); its keys other than
    last_run, delta and last_reviewed are sorted and kept with their parsed values
    (so quoting style and key order do not matter); the body has the '## History'
    section removed (up to the next heading of level 1 or 2; headings inside code
    fences do not count) and every run of whitespace collapsed to one space. Both
    parts are serialized as compact JSON with sorted keys and hashed as UTF-8.
    """
    text = text.replace("\r\n", "\n").replace("\r", "\n").lstrip("\ufeff")
    fm = parse_frontmatter(text)
    pairs = sorted([k, v] for k, v in fm.data.items() if k not in HASH_DROP_KEYS)
    body = body_without_history(fm.body if fm.present else text)
    canonical = json.dumps({"frontmatter": pairs, "body": " ".join(body.split())},
                           ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:12]


def file_hash(path) -> str:
    """First 12 hex chars of sha256 of a file, with a UTF-8 BOM removed and line endings LF."""
    with open(path, "rb") as fh:
        data = fh.read()
    if data.startswith(b"\xef\xbb\xbf"):
        data = data[3:]
    data = data.replace(b"\r\n", b"\n").replace(b"\r", b"\n")
    return hashlib.sha256(data).hexdigest()[:12]


def run_files(kb: Path, run: str, baseline: Optional[str]) -> Dict[str, str]:
    """KB-relative path -> file hash of every file of a run that is immutable once completed.

    Covers every file under runs/<RUN>/ except the snapshot (it holds this table),
    the run manifest (SOP steps 26 and 27 finalize it after the snapshot) and
    dotfiles and dot-folders (.DS_Store, editor state), plus the run's baseline note.
    """
    kb = Path(kb)
    rd = kb / "runs" / run
    skip = {"SNAP-%s.md" % run, "%s.md" % run}
    out: Dict[str, str] = {}
    if rd.is_dir():
        for dirpath, dirnames, filenames in os.walk(rd):
            dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS and not d.startswith("."))
            for name in filenames:
                path = Path(dirpath) / name
                if name.startswith(".") or (Path(dirpath) == rd and name in skip):
                    continue
                out[posix(os.path.relpath(path, kb))] = file_hash(path)
    if baseline:
        bp = kb / "baselines" / ("%s.md" % baseline)
        if bp.is_file():
            out[posix(os.path.relpath(bp, kb))] = file_hash(bp)
    return dict(sorted(out.items()))


def _cell(value) -> str:
    if value is None or (isinstance(value, str) and not value.strip()):
        return "-"
    return str(value).replace("|", "\\|").replace("\n", " ")


def entity_row(note: Note) -> Dict[str, object]:
    ev = note.fm.data.get("evidence")

    def scalar(key):
        value = note.get(key)
        return value if isinstance(value, str) else "-"

    return {
        "id": note.stem,
        "type": note.type or "-",
        "title": scalar("title"),
        "status": scalar("status"),
        "delta": scalar("delta"),
        "confidence": scalar("confidence"),
        "priority": scalar("priority_class"),
        "attractiveness": scalar("attractiveness"),
        "severity": scalar("severity"),
        "evidence": len(ev) if isinstance(ev, list) else 0,
        "last_reviewed": scalar("last_reviewed"),
        "hash": note_hash(note.text),
        "last_run": (note.links("last_run") or [None])[0],
    }


def entity_folders(registry: dict) -> Dict[str, str]:
    """folder -> entity type."""
    return {s["folder"]: t for t, s in registry["types"].items() if s.get("entity")}


def entity_parse_issues(notes: List[Note], registry: dict) -> List[Issue]:
    """DELTA_PARSE errors for notes in entity folders that cannot be read reliably."""
    folders = entity_folders(registry)
    issues: List[Issue] = []
    for note in notes:
        folder = note.rel.rsplit("/", 1)[0] if "/" in note.rel else ""
        if folder not in folders:
            continue
        for lineno, code, msg in note.fm.errors:
            issues.append(Issue(note.display, lineno, "ERROR", "DELTA_PARSE", "%s: %s" % (code, msg)))
        if not note.fm.errors and note.type != folders[folder]:
            issues.append(Issue(note.display, note.line("type"), "ERROR", "DELTA_PARSE",
                                "type %r is not %s, the type of folder %s/" % (note.fm.data.get("type"), folders[folder], folder)))
    return issues


def entity_rows(notes: List[Note], registry: dict) -> Dict[str, Dict[str, object]]:
    ents = set(entity_types(registry))
    return {n.stem: entity_row(n) for n in notes if n.type in ents}


def kb_entity_rows(kb: Path, registry: dict) -> Dict[str, Dict[str, object]]:
    return entity_rows(load_notes(kb, registry), registry)


def render_snapshot(run: str, rows: Dict[str, Dict[str, object]], created: str,
                    files: Optional[Dict[str, str]] = None) -> str:
    out = [
        "---",
        "id: SNAP-%s" % run,
        "type: snapshot",
        "title: Snapshot %s" % run,
        "status: final",
        'run: "[[%s]]"' % run,
        "created: %s" % created,
        "---",
        "",
        "# SNAP-%s Snapshot of %s" % (run, run),
        "",
        "Generated by `scripts/generate-delta.py snapshot`. One row per living entity at the end of the run.",
        "",
        "## Entities",
        "",
        "| " + " | ".join(SNAPSHOT_COLUMNS) + " |",
        "|" + "---|" * len(SNAPSHOT_COLUMNS),
    ]
    for nid in sorted(rows):
        r = rows[nid]
        cells = ["[[%s]]" % nid, r["type"], r["title"], r["status"], r["delta"], r["confidence"],
                 r["priority"], r["attractiveness"], r["severity"], r["evidence"], r["last_reviewed"], r["hash"]]
        out.append("| " + " | ".join(_cell(c) for c in cells) + " |")
    if files is not None:
        out += ["", "## Files", "",
                "Files of the run that are immutable once it is completed (except the run manifest and this snapshot), "
                "and its baseline. `validate-research.py` compares them on later runs.", "",
                "| " + " | ".join(FILES_COLUMNS) + " |", "|" + "---|" * len(FILES_COLUMNS)]
        for path in sorted(files):
            out.append("| %s | %s |" % (_cell(path), files[path]))
    return "\n".join(out) + "\n"


def parse_snapshot(path: Path) -> Dict[str, Dict[str, object]]:
    note = Note(path)
    found = find_section_table(note.fm, "Entities")
    rows: Dict[str, Dict[str, object]] = {}
    if not found or found[0] is None:
        return rows
    header, table_rows, _ = found
    keys = {"ID": "id", "Type": "type", "Title": "title", "Status": "status", "Delta": "delta",
            "Confidence": "confidence", "Priority": "priority", "Attractiveness": "attractiveness",
            "Severity": "severity",
            "Evidence": "evidence", "Last reviewed": "last_reviewed", "Hash": "hash"}
    for cells, _line in table_rows:
        if len(cells) != len(header):
            continue
        raw = dict(zip(header, cells))
        row: Dict[str, object] = {}
        for col, key in keys.items():
            row[key] = raw[col].replace("\\|", "|") if col in raw else None
        links = cell_links(str(row.get("id", "")))
        if not links:
            continue
        row["id"] = links[0]
        try:
            row["evidence"] = int(str(row.get("evidence", "0")))
        except ValueError:
            row["evidence"] = 0
        row["last_run"] = None
        rows[row["id"]] = row  # type: ignore[index]
    return rows


def parse_snapshot_files(path: Path) -> Optional[Dict[str, Tuple[str, int]]]:
    """path -> (hash, line) of the snapshot's '## Files' table; None when it has none."""
    note = Note(path)
    found = find_section_table(note.fm, "Files")
    if not found or found[0] is None:
        return None
    _header, table_rows, _ = found
    out: Dict[str, Tuple[str, int]] = {}
    for cells, line in table_rows:
        if len(cells) == 2:
            out[cells[0].replace("\\|", "|")] = (cells[1], line)
    return out


# ---------------------------------------------------------------------------
# Research validation (validate-research.py)

DELIVERY_BLOCKING_PRIORITY = ("needs-validation", "unassessed")
DELIVERY_BLOCKING_CONFIDENCE = ("low", "unknown")
SEQUENTIAL_MARKER = "sequential-disclosed"
DECISION_LINK_FIELDS = ("related", "recommendations", "backlog_candidates")


def latest_run(kb: Path) -> Optional[str]:
    runs = run_folders(kb)
    return runs[-1] if runs else None


def run_manifest_status(kb: Path, run: str) -> Optional[str]:
    path = Path(kb) / "runs" / run / ("%s.md" % run)
    if not path.is_file():
        return None
    try:
        status = parse_frontmatter(read_text(path)).data.get("status")
    except UnicodeDecodeError:
        return None
    return status if isinstance(status, str) else None


def _str_list(note: Note, key: str) -> List[str]:
    value = note.fm.data.get(key)
    return [v for v in value if isinstance(v, str)] if isinstance(value, list) else []


def baseline_release_status(note: Optional[Note]) -> Dict[str, str]:
    """Capability ID -> release status from a baseline's '## Capability status' table."""
    if note is None:
        return {}
    found = find_section_table(note.fm, "Capability status")
    if not found or found[0] is None:
        return {}
    header, rows, _ = found
    if "Capability" not in header or "Release status" not in header:
        return {}
    ci, ri = header.index("Capability"), header.index("Release status")
    out = {}
    for cells, _line in rows:
        if len(cells) == len(header):
            for cap in cell_links(cells[ci]):
                out[cap] = cells[ri].strip("` ")
    return out


def validate_run(kb: Path, notes: List[Note], registry: dict, run: str) -> List[Issue]:
    """Run-level checks of one run folder (manifest, staging, reports, snapshot, gates).

    Perspective coverage applies from current_step 7, agent checks from 9, report
    checks from 23, History lines from 25; snapshot, gate and gap-coverage checks
    once the status is completed or completed-with-limitations. A correct run at
    step 24 (in-progress, reports written, no snapshot yet) therefore passes.
    """
    issues: List[Issue] = []
    kb = Path(kb)
    run_dir = kb / "runs" / run
    manifest_path = run_dir / ("%s.md" % run)
    by_path = {posix(n.path): n for n in notes}
    by_id = {n.stem: n for n in notes}
    manifest = by_path.get(posix(manifest_path))
    if not run_dir.is_dir():
        issues.append(Issue(posix(run_dir), 1, "ERROR", "RUN_MISSING", "run folder %s does not exist" % run))
        return issues
    if manifest is None:
        issues.append(Issue(posix(manifest_path), 1, "ERROR", "RUN_MANIFEST_MISSING", "run manifest %s.md is missing" % run))
        return issues
    mpath = manifest.display
    if manifest.type != "research-run":
        issues.append(Issue(mpath, manifest.line("type"), "ERROR", "RUN_MANIFEST_TYPE", "manifest type must be research-run"))
        return issues
    status = manifest.get("status")
    mode = manifest.get("mode")
    depth = manifest.get("depth")
    step_raw = manifest.get("current_step", "0")
    step = int(step_raw) if isinstance(step_raw, str) and step_raw.isdigit() else 0
    completed = status in COMPLETED_RUN_STATUSES
    agents_enum = registry["enums"]["agent_key"]
    gates = gate_ids(registry)
    lists = {k: _str_list(manifest, k) for k in (
        "agents_planned", "agents_completed", "agents_failed", "agents_unavailable",
        "agents_carried_forward", "gates_passed", "gates_failed", "gates_waived")}
    for key in sorted(lists):
        for value in lists[key]:
            if key.startswith("agents_") and value not in agents_enum:
                issues.append(Issue(mpath, manifest.line(key), "ERROR", "RUN_UNKNOWN_AGENT", "%s: %r is not an agent_key" % (key, value)))
            if key.startswith("gates_") and value not in gates:
                issues.append(Issue(mpath, manifest.line(key), "ERROR", "RUN_UNKNOWN_GATE",
                                    "%s: %r is not a gate ID (%s to %s)" % (key, value, gates[0], gates[-1])))

    # Mandatory perspectives (registry perspectives table)
    if step >= 7 or completed:
        for agent, code in sorted(perspective_codes(registry, mode, depth).items()):
            if code != "M":
                continue
            if agent in lists["agents_carried_forward"]:
                issues.append(Issue(mpath, manifest.line("agents_carried_forward"), "ERROR", "RUN_MANDATORY_PERSPECTIVE",
                                    "%s is mandatory for %s/%s and cannot be carried forward; record it as completed, "
                                    "failed or unavailable" % (agent, mode, depth)))
            elif agent not in lists["agents_planned"]:
                issues.append(Issue(mpath, manifest.line("agents_planned"), "ERROR", "RUN_MANDATORY_PERSPECTIVE",
                                    "%s is mandatory for %s/%s but not in agents_planned" % (agent, mode, depth)))

    # Agents and staging
    if step >= 9 or completed:
        for agent in lists["agents_completed"]:
            stg = run_dir / "staging" / ("STG-%s-%s.md" % (run, agent))
            snote = by_path.get(posix(stg))
            if snote is None:
                issues.append(Issue(mpath, manifest.line("agents_completed"), "ERROR", "RUN_STAGING_MISSING",
                                    "agent %s is completed but %s is missing" % (agent, posix(stg.relative_to(kb)))))
            elif snote.get("status") != "complete":
                issues.append(Issue(snote.display, snote.line("status"), "ERROR", "RUN_STAGING_STATUS",
                                    "agent %s is completed in the manifest but its staging status is %r" % (agent, snote.get("status"))))
        accounted = set(lists["agents_completed"]) | set(lists["agents_failed"]) | \
            set(lists["agents_unavailable"]) | set(lists["agents_carried_forward"])
        for agent in lists["agents_planned"]:
            if agent == "review" and step < 14 and not completed:
                continue  # review runs in step 14
            if agent not in accounted:
                issues.append(Issue(mpath, manifest.line("agents_planned"), "ERROR", "RUN_AGENT_UNACCOUNTED",
                                    "planned agent %s is in none of completed, failed, unavailable, carried_forward" % agent))

    # Reports
    if step >= 23 or completed:
        for kind in required_reports(notes, registry, run, mode, depth):
            rp = run_dir / "reports" / ("%s-%s.md" % (run, kind))
            if posix(rp) not in by_path:
                issues.append(Issue(mpath, 1, "ERROR", "RUN_REPORT_MISSING",
                                    "%s/%s requires report %s (runs/%s/reports/%s-%s.md)" % (mode, depth, kind, run, run, kind)))
        if manifest.get("execution") == SEQUENTIAL_MARKER:
            qr = by_path.get(posix(run_dir / "reports" / ("%s-quality-report.md" % run)))
            if qr is not None and SEQUENTIAL_MARKER not in qr.fm.body:
                issues.append(Issue(qr.display, qr.fm.body_start, "ERROR", "RUN_SEQUENTIAL_UNDISCLOSED",
                                    "execution is %s: the quality report must state it with the phrase '%s'"
                                    % (SEQUENTIAL_MARKER, SEQUENTIAL_MARKER)))

    # Release status of capabilities touched by this run vs the run's baseline
    baseline_id = (manifest.links("baseline") or [None])[0]
    baseline_note = by_id.get(baseline_id) if baseline_id else None
    if baseline_note is not None and baseline_note.type == "product-baseline":
        table = baseline_release_status(baseline_note)
        for note in notes:
            if note.type != "capability" or note.links("last_run") != [run] or note.fm.errors:
                continue
            release = note.get("product_release_status")
            if note.stem not in table:
                issues.append(Issue(note.display, note.line("product_release_status"), "ERROR", "RUN_RELEASE_STATUS",
                                    "%s was updated by %s but has no row in the Capability status table of %s"
                                    % (note.stem, run, baseline_id)))
            elif release != table[note.stem]:
                issues.append(Issue(note.display, note.line("product_release_status"), "ERROR", "RUN_RELEASE_STATUS",
                                    "product_release_status %r differs from %r in the Capability status table of %s"
                                    % (release, table[note.stem], baseline_id)))

    # History lines of notes this run touched (written in step 25)
    ents = set(entity_types(registry))
    if step >= 25 or completed:
        for note in notes:
            if note.type not in ents or note.links("last_run") != [run]:
                continue
            entries = [line for target, line in history_entries(note.fm) if target == run]
            if not entries:
                issues.append(Issue(note.display, note.line("last_run"), "ERROR", "RUN_HISTORY_MISSING",
                                    "last_run is %s but ## History has no line '- <date> [[%s]] ...'" % (run, run)))
            elif len(entries) > 1:
                issues.append(Issue(note.display, entries[1], "ERROR", "RUN_HISTORY_DUPLICATE",
                                    "## History has %d lines for %s; write one line per run" % (len(entries), run)))

    # Snapshot and gates
    if completed:
        snap = run_dir / ("SNAP-%s.md" % run)
        if posix(snap) not in by_path:
            issues.append(Issue(mpath, manifest.line("status"), "ERROR", "RUN_SNAPSHOT_MISSING",
                                "status %s requires runs/%s/SNAP-%s.md" % (status, run, run)))
        if manifest.get("completed") in (None, "none"):
            issues.append(Issue(mpath, manifest.line("completed"), "ERROR", "RUN_COMPLETED_DATE",
                                "status %s requires a completed date" % status))
        if step == 27:
            issues.append(Issue(mpath, manifest.line("current_step"), "WARN", "RUN_STEP_LEGACY",
                                "current_step 27 is the final step of the earlier 27-step procedure; "
                                "runs finished now build the HTML report (step 27) and end at 28"))
        elif step != 28:
            issues.append(Issue(mpath, manifest.line("current_step"), "ERROR", "RUN_STEP",
                                "status %s but current_step is %d, expected 28" % (status, step)))
        else:
            html_path = kb / "html" / ("%s.html" % run)
            if not html_path.is_file():
                issues.append(Issue(mpath, manifest.line("current_step"), "ERROR", "RUN_HTML_MISSING",
                                    "current_step 28 requires the HTML report %s (SOP step 27: "
                                    "python <skill_root>/scripts/build-html-report.py <kb> --run %s)" % (posix(html_path), run)))
        covered = set(lists["gates_passed"]) | set(lists["gates_waived"])
        if status == "completed":
            for key in ("gates_failed", "agents_failed", "agents_unavailable"):
                if lists[key]:
                    issues.append(Issue(mpath, manifest.line(key), "ERROR", "RUN_STATUS_GATES",
                                        "status completed requires %s to be empty (found %s); use completed-with-limitations"
                                        % (key, ", ".join(lists[key]))))
            missing = [g for g in gates if g not in covered]
            if missing:
                issues.append(Issue(mpath, manifest.line("gates_passed"), "ERROR", "RUN_STATUS_GATES",
                                    "status completed requires every gate passed or waived; missing %s" % ", ".join(missing)))
            if lists["gates_waived"]:
                issues.append(Issue(mpath, manifest.line("gates_waived"), "ERROR", "RUN_STATUS_GATES",
                                    "waived gates (%s) require status completed-with-limitations" % ", ".join(lists["gates_waived"])))
        else:
            missing = [g for g in gates if g not in covered and g not in lists["gates_failed"]]
            if missing:
                issues.append(Issue(mpath, manifest.line("gates_passed"), "WARN", "RUN_GATES_UNACCOUNTED",
                                    "gates in none of passed, failed, waived: %s" % ", ".join(missing)))
        # Open gaps a full-coverage run did not review
        if reviews_all_gaps(registry, mode, depth):
            closed = status_class(registry, "gap", "closed")
            for note in notes:
                if note.type != "gap" or note.fm.errors or note.get("status") in closed:
                    continue
                last = (note.links("last_run") or [None])[0]
                if last is not None and last < run:
                    issues.append(Issue(note.display, note.line("last_run"), "WARN", "RUN_GAP_NOT_REVIEWED",
                                        "open gap last reviewed by %s; a %s/%s run reassesses every open gap"
                                        % (last, mode, depth)))
    issues.extend(validate_immutability(kb, run))
    return issues


def validate_immutability(kb: Path, run: str) -> List[Issue]:
    """Files of completed runs before run must equal the Files table of their snapshot."""
    issues: List[Issue] = []
    kb = Path(kb)
    for earlier in run_folders(kb):
        if earlier >= run or run_manifest_status(kb, earlier) not in COMPLETED_RUN_STATUSES:
            continue
        snap = kb / "runs" / earlier / ("SNAP-%s.md" % earlier)
        if not snap.is_file():
            continue  # reported when that run is validated
        recorded = parse_snapshot_files(snap)
        if recorded is None:
            issues.append(Issue(posix(snap), 1, "WARN", "RUN_IMMUTABLE_UNCHECKED",
                                "snapshot of %s has no ## Files table; its files cannot be checked" % earlier))
            continue
        current = run_files(kb, earlier, None)
        for path in recorded:
            if path.startswith("baselines/") and path.endswith(".md"):
                current.update(run_files(kb, earlier, path[len("baselines/"):-3]))
        for path in sorted(set(recorded) | set(current)):
            if path not in current:
                issues.append(Issue(posix(snap), recorded[path][1], "ERROR", "RUN_IMMUTABLE",
                                    "%s of completed run %s was removed after its snapshot" % (path, earlier)))
            elif path not in recorded:
                issues.append(Issue(posix(kb / path), 1, "ERROR", "RUN_IMMUTABLE",
                                    "file added to completed run %s after its snapshot" % earlier))
            elif current[path] != recorded[path][0]:
                issues.append(Issue(posix(kb / path), 1, "ERROR", "RUN_IMMUTABLE",
                                    "file of completed run %s changed after its snapshot (sha256-12 %s, recorded %s); "
                                    "corrections go into the next run" % (earlier, current[path], recorded[path][0])))
    return issues


def required_reports(notes: List[Note], registry: dict, run: str, mode, depth) -> List[str]:
    backlog_changed = any(n.type == "backlog-candidate" and n.links("last_run") == [run] for n in notes)
    return required_report_kinds(registry, mode, depth, backlog_changed)


def _decision_backed(note: Note, decided_ids: set, decided_targets: set) -> bool:
    return note.stem in decided_targets or any(d in decided_ids for d in note.links("decision"))


def validate_entities(notes: List[Note], registry: dict, today: _dt.date, freshness_days: int) -> List[Issue]:
    """KB-wide content rules of living entities.

    Notes with frontmatter errors are skipped: their ERROR lines already say what to fix.
    """
    issues: List[Issue] = []
    by_id = {n.stem: n for n in notes}
    # Only a decision with status decided backs a human-only status (knowledge-management §6).
    decisions = [n for n in notes if n.type == "decision" and n.get("status") == "decided"]
    decided_ids = {d.stem for d in decisions}
    decided_targets = set()
    for d in decisions:
        for key in DECISION_LINK_FIELDS:
            decided_targets.update(d.links(key))
    human_priority = human_only_priority_classes(registry)
    release_map = release_to_state(registry)
    evidence_notes = [n for n in notes if n.type == "evidence"]

    for note in notes:
        if note.fm.errors:
            continue
        path = note.display
        status = note.get("status")
        t = note.type
        if t in FINDING_TYPES and isinstance(status, str) and status not in status_class(registry, t, "evidence_exempt"):
            if not note.links("evidence"):
                issues.append(Issue(path, note.line("evidence"), "ERROR", "RES_NO_EVIDENCE",
                                    "%s with status %s needs at least one evidence link" % (t, status)))
        # Human-only statuses and priority classes need a decided DEC note; a decision
        # itself is backed by decided_by and decision_source (RES_DECISION_SOURCE).
        if t != "decision" and t in registry["types"] and registry["types"][t].get("entity"):
            reasons = []
            if status in status_class(registry, t, "human_only"):
                reasons.append(("status", "status %s" % status))
            if note.get("priority_class") in human_priority:
                reasons.append(("priority_class", "priority_class %s" % note.get("priority_class")))
            if reasons and not _decision_backed(note, decided_ids, decided_targets):
                for key, what in reasons:
                    issues.append(Issue(path, note.line(key), "ERROR", "RES_NO_DECISION",
                                        "%s is set only from a human decision: link a DEC note with status decided "
                                        "in the decision field, or list %s in a decided DEC's %s"
                                        % (what, note.stem, ", ".join(DECISION_LINK_FIELDS))))
        if t == "backlog-candidate":
            if note.get("requires_po_review") != "true":
                issues.append(Issue(path, note.line("requires_po_review"), "ERROR", "RES_PO_REVIEW",
                                    "backlog candidates are proposals: requires_po_review must be true"))
            if status == "exported" and note.get("external_ref") in (None, "none", "unknown", ""):
                issues.append(Issue(path, note.line("status"), "ERROR", "RES_EXTERNAL_REF",
                                    "status exported requires external_ref (the item a human created in the product's tracker)"))
            if note.get("candidate_kind") == "delivery":
                conf = note.get("confidence")
                if conf in DELIVERY_BLOCKING_CONFIDENCE:
                    issues.append(Issue(path, note.line("confidence"), "ERROR", "RES_DELIVERY_UNVALIDATED",
                                        "a delivery candidate needs confidence medium or high, got %s; "
                                        "propose a discovery candidate instead" % conf))
                for rec_id in note.links("recommendation"):
                    rec = by_id.get(rec_id)
                    pc = rec.get("priority_class") if rec is not None else None
                    if pc in DELIVERY_BLOCKING_PRIORITY:
                        issues.append(Issue(path, note.line("candidate_kind"), "ERROR", "RES_DELIVERY_UNVALIDATED",
                                            "a delivery candidate cannot come from %s with priority_class %s; "
                                            "propose a discovery candidate instead" % (rec_id, pc)))
        if t == "decision" and status == "decided":
            for key in ("decided_by", "decision_source"):
                if note.get(key) in (None, "unknown"):
                    issues.append(Issue(path, note.line(key), "ERROR", "RES_DECISION_SOURCE",
                                        "status decided requires %s other than unknown" % key))
        if t == "gap" and status == "resolved":
            resolved_by = note.get("resolved_by")
            if resolved_by in (None, "unknown", ""):
                issues.append(Issue(path, note.line("status"), "ERROR", "RES_RESOLVED_BY",
                                    "a resolved gap requires resolved_by"))
            elif note.links("capabilities"):
                issues.extend(_check_resolved_release(note, str(resolved_by), by_id))
        if t == "capability":
            state = note.get("product_state")
            release = note.get("product_release_status")
            allowed = release_map.get(release) if isinstance(release, str) else None
            if allowed and state not in allowed:
                issues.append(Issue(path, note.line("product_state"), "ERROR", "RES_CAPABILITY_STATE",
                                    "product_state %r is inconsistent with product_release_status %r (expected %s)"
                                    % (state, release, " or ".join(allowed))))
        if t == "evidence":
            pub = parse_date(note.get("published"))
            ret = parse_date(note.get("retrieved"))
            if pub and ret and ret < pub:
                issues.append(Issue(path, note.line("retrieved"), "ERROR", "RES_EVIDENCE_DATES",
                                    "retrieved %s is before published %s" % (ret, pub)))
            # The freshness clock runs from last_reviewed (equal to retrieved at creation), evidence-policy.md §8.
            rev = parse_date(note.get("last_reviewed"))
            clock = max(d for d in (ret, rev) if d) if (ret or rev) else None
            if clock and status == "current" and (today - clock).days > freshness_days:
                issues.append(Issue(path, note.line("last_reviewed"), "WARN", "RES_STALE_EVIDENCE",
                                    "last reviewed %s, more than %d days ago; revalidate or set status stale" % (clock, freshness_days)))
        if t == "user-problem":
            raw = note.get("independent_sources")
            if isinstance(raw, str) and raw.isdigit():
                origins = set()
                for ev in note.links("evidence"):
                    evn = by_id.get(ev)
                    if evn is not None and evn.type == "evidence":
                        ok = evn.get("origin_key")
                        if isinstance(ok, str) and ok != "unknown":
                            origins.add(ok)
                if int(raw) > len(origins):
                    issues.append(Issue(path, note.line("independent_sources"), "WARN", "RES_INDEPENDENT_SOURCES",
                                        "independent_sources %s exceeds the %d distinct origin_key(s) of its evidence" % (raw, len(origins))))

    groups: Dict[str, List[Note]] = {}
    for ev in evidence_notes:
        ok = ev.get("origin_key")
        # A superseded note is an older capture of the same source (a file at an
        # earlier commit, a re-captured page): same origin by design, not a repeat.
        if isinstance(ok, str) and ok != "unknown" and ev.get("status") != "superseded":
            groups.setdefault(ok, []).append(ev)
    for ok in sorted(groups):
        group = sorted(groups[ok], key=lambda n: n.stem)
        canonical = [n for n in group if not n.links("duplicate_of")]
        for extra in canonical[1:]:
            issues.append(Issue(extra.display, extra.line("origin_key"), "WARN", "RES_DUPLICATE_ORIGIN",
                                "origin_key also used by %s; set duplicate_of on the repeat"
                                % ", ".join(n.stem for n in group if n is not extra)))
    return issues


def _check_resolved_release(gap: Note, resolved_by: str, by_id: Dict[str, Note]) -> List[Issue]:
    """A resolved gap's capabilities must be released in the baseline named in resolved_by."""
    path, line = gap.display, gap.line("resolved_by")
    ids = PB_ID_RE.findall(resolved_by)
    if not ids:
        return [Issue(path, line, "ERROR", "RES_RESOLVED_BASELINE",
                      "resolved_by %r names no baseline ID; write \"<release> (PB-YYYYMMDD-NN)\"" % resolved_by)]
    baseline = by_id.get(ids[-1])
    if baseline is None or baseline.type != "product-baseline":
        return [Issue(path, line, "ERROR", "RES_RESOLVED_BASELINE",
                      "baseline %s named in resolved_by does not exist" % ids[-1])]
    table = baseline_release_status(baseline)
    issues = []
    for cap in gap.links("capabilities"):
        if table.get(cap) != "released":
            issues.append(Issue(path, line, "ERROR", "RES_RESOLVED_NOT_RELEASED",
                                "%s is %s in %s, not released; a gap is resolved only by released work"
                                % (cap, table.get(cap, "not listed"), ids[-1])))
    return issues


def collect_research_issues(kb: Path, registry: dict, run: Optional[str], today: _dt.date,
                            freshness_days: int) -> List[Issue]:
    """Everything validate-research.py checks for a KB (without --self-check)."""
    kb = Path(kb)
    notes = load_notes(kb, registry)
    issues: List[Issue] = []
    for note in notes:
        issues.extend(validate_note_frontmatter(note, registry))
    issues.extend(validate_references(notes, registry, kb))
    issues.extend(validate_entities(notes, registry, today, freshness_days))
    import cpi_staging  # staging and merge-map checks; imported here because it imports this module
    issues.extend(cpi_staging.check_repo_origins(notes))
    run = run or latest_run(kb)
    if run:
        issues.extend(validate_run(kb, notes, registry, run))
        manifest = next((n for n in notes if n.type == "research-run" and n.stem == run), None)
        step = manifest.get("current_step") if manifest else None
        if manifest is not None and isinstance(step, str) and step.isdigit() and int(step) >= 11:
            issues.extend(cpi_staging.check_lead_changes(kb, run, manifest))
    else:
        issues.append(Issue(posix(kb / "runs"), 1, "WARN", "RUN_NONE", "no run folder found; run-level checks skipped"))
    return issues


# ---------------------------------------------------------------------------
# Self-check: registry vs schemas/*.md, templates/*.md, SKILL.md, quality-gates.md

REQUIRED_YES = ("yes", "y", "required", "true", "x", "✓", "✔", "mandatory")
REQUIRED_NO = ("no", "n", "optional", "false", "-", "")
DASHES = {"–": "-", "—": "-", "‐": "-", "‑": "-"}
PERSPECTIVE_CODES = ("M", "T", "F", "-")
STATUS_CLASSES = ("terminal", "closed", "evidence_exempt", "human_only")


def _required_cell(cell: str) -> Optional[bool]:
    v = cell.strip().strip("`*_ ").lower()
    first = v.split()[0].rstrip(",;.:()") if v else ""
    if v in REQUIRED_YES or first in REQUIRED_YES:
        return True
    if v in REQUIRED_NO or first in REQUIRED_NO:
        return False
    return None


def section_lines(body: str, heading: str) -> List[Tuple[str, int]]:
    """(line, offset) of the lines under '## heading' up to the next level-1/2 heading, code skipped."""
    lines = strip_code(body.split("\n"), inline=False)
    out: List[Tuple[str, int]] = []
    inside = False
    for i, line in enumerate(lines):
        s = line.strip()
        if re.match(r"^#{1,2}\s", s):
            inside = s == "## " + heading
            continue
        if inside:
            out.append((line, i))
    return out


def parse_enum_section(fm: Frontmatter) -> Dict[str, Tuple[List[str], int]]:
    """enum name -> (values, file line) from the '## Enums' section of a schema document.

    An enum is a top-level bullet '- `name`:' followed either by its values inline
    ('`a`, `b`, `c`', the run of backticked values right after the colon) or by
    nested bullets '  - `value`: meaning', one per value.
    """
    out: Dict[str, Tuple[List[str], int]] = {}
    current = None
    for line, offset in section_lines(fm.body, "Enums"):
        m = re.match(r"^- `([A-Za-z0-9_]+)`:(.*)$", line)
        if m:
            name, rest = m.group(1), m.group(2)
            current = None
            run = re.match(r"^\s*((?:`[^`]+`\s*,?\s*)+)", rest)
            values = re.findall(r"`([^`]+)`", run.group(1)) if run and rest.strip() else []
            out[name] = (values, fm.body_start + offset)
            if not rest.strip():
                current = name
            continue
        n = re.match(r"^\s+- `([^`]+)`", line)
        if current and n:
            out[current][0].append(n.group(1))
            continue
        if line.strip() and not line[:1].isspace():
            current = None
    return out


def _status_table_human_only(fm: Frontmatter) -> Optional[set]:
    found = find_section_table(fm, "Status lifecycle")
    if not found or found[0] is None:
        return None
    _header, rows, _ = found
    marked = set()
    for cells, _line in rows:
        if len(cells) >= 2 and cells[1].strip().startswith("**Human-only"):
            marked.add(cells[0].strip("` "))
    return marked


def _type_enums(registry: dict, t: str) -> List[str]:
    required, optional = type_fields(registry, t)
    names = [ft[5:] for ft in list(required.values()) + list(optional.values()) if ft.startswith("enum:")]
    for tspec in registry["types"][t].get("body_tables", {}).values():
        names += list(tspec.get("enum_columns", {}).values())
    return sorted(set(names))


def check_registry(registry: dict, path: str) -> List[Issue]:
    """Internal consistency of the run-level sections of registry.json."""
    issues: List[Issue] = []

    def err(msg):
        issues.append(Issue(path, 1, "ERROR", "SELF_REGISTRY", msg))

    enums = registry["enums"]
    sc = registry.get("status_classes", {})
    for t, spec in registry["types"].items():
        if not spec.get("entity"):
            continue
        classes = sc.get("types", {}).get(t)
        if classes is None:
            err("status_classes has no entry for entity type %s" % t)
            continue
        for cls in STATUS_CLASSES:
            for s in classes.get(cls, []):
                if s not in spec["status"]:
                    err("status_classes %s.%s lists %r, not a status of %s" % (t, cls, s, t))
        if not set(classes.get("terminal", [])) <= set(classes.get("closed", [])):
            err("status_classes %s: every terminal status must also be closed" % t)
    for s in sc.get("human_only_priority_classes", []):
        if s not in enums["priority_class"]:
            err("human_only_priority_classes lists %r, not a priority_class" % s)
    for s, d in sc.get("status_to_delta", {}).items():
        if d not in enums["delta"]:
            err("status_to_delta maps %s to %r, not a delta class" % (s, d))
    rts = release_to_state(registry)
    if sorted(rts) != sorted(enums["release_status"]):
        err("release_to_state keys differ from enum release_status")
    for k, states in rts.items():
        for s in states:
            if s not in enums["capability_state"]:
                err("release_to_state %s lists %r, not a capability_state" % (k, s))
    for key, kinds in registry.get("required_reports", {}).items():
        if key.startswith("$"):
            continue
        if key != "when_backlog_changed":
            mode, _, depth = key.partition("/")
            if mode not in enums["mode"] or (depth != "*" and depth not in enums["depth"]):
                err("required_reports key %r is not <mode>/<depth> or <mode>/*" % key)
        for k in kinds:
            if k not in enums["report_kind"]:
                err("required_reports %s lists %r, not a report_kind" % (key, k))
    for mode in enums["mode"]:
        for depth in enums["depth"]:
            if lookup_mode_depth(registry.get("required_reports", {}), mode, depth)[0] is None:
                err("required_reports has no entry for %s/%s" % (mode, depth))
            if perspective_column(registry, mode, depth) is None:
                err("perspectives has no column for %s/%s" % (mode, depth))
    persp = registry.get("perspectives", {})
    cols = persp.get("columns", [])
    if sorted(persp.get("agents", {})) != sorted(enums["agent_key"]):
        err("perspectives agents differ from enum agent_key")
    for agent, codes in persp.get("agents", {}).items():
        if len(codes) != len(cols) or any(c not in PERSPECTIVE_CODES for c in codes):
            err("perspectives %s needs one of %s per column (%d)" % (agent, "/".join(PERSPECTIVE_CODES), len(cols)))
    for g in gate_ids(registry):
        if not re.match(r"^QG-\d{2}$", g):
            err("gate ID %r is not QG-NN" % g)
    return issues


def check_skill_perspectives(root: Path, registry: dict) -> List[Issue]:
    """The 'Perspectives per mode' table of SKILL.md equals registry perspectives."""
    path = Path(root) / "SKILL.md"
    if not path.is_file():
        return [Issue(posix(path), 1, "ERROR", "SELF_PERSPECTIVES", "SKILL.md is missing")]
    note = Note(path)
    found = find_section_table(note.fm, "Perspectives per mode")
    if not found or found[0] is None:
        return [Issue(posix(path), 1, "ERROR", "SELF_PERSPECTIVES", "no table under '## Perspectives per mode'")]
    header, rows, hline = found
    persp = registry.get("perspectives", {})
    cols = persp.get("columns", [])
    names = [h.strip("`* ").lower().replace(" ", "/") for h in header]
    issues: List[Issue] = []
    missing_cols = [c for c in cols if c not in names]
    if missing_cols:
        return [Issue(posix(path), hline, "ERROR", "SELF_PERSPECTIVES",
                      "table lacks columns %s of registry perspectives" % ", ".join(missing_cols))]
    seen = set()
    for cells, line in rows:
        if len(cells) != len(header):
            issues.append(Issue(posix(path), line, "ERROR", "SELF_PERSPECTIVES", "row has %d cells, expected %d" % (len(cells), len(header))))
            continue
        agent = cells[0].strip("`* ")
        seen.add(agent)
        expected = persp.get("agents", {}).get(agent)
        if expected is None:
            issues.append(Issue(posix(path), line, "ERROR", "SELF_PERSPECTIVES", "agent %s is not in registry perspectives" % agent))
            continue
        for col, code in zip(cols, expected):
            cell = cells[names.index(col)].strip("`* ")
            cell = DASHES.get(cell, cell)
            if cell != code:
                issues.append(Issue(posix(path), line, "ERROR", "SELF_PERSPECTIVES",
                                    "%s %s is %r in SKILL.md but %r in registry.json" % (agent, col, cell, code)))
    for agent in sorted(set(persp.get("agents", {})) - seen):
        issues.append(Issue(posix(path), hline, "ERROR", "SELF_PERSPECTIVES", "agent %s of registry perspectives has no row" % agent))
    return issues


def check_gate_names(root: Path, registry: dict) -> List[Issue]:
    """The '## QG-NN: name' headings of references/quality-gates.md equal registry gates."""
    path = Path(root) / "references" / "quality-gates.md"
    if not path.is_file():
        return [Issue(posix(path), 1, "ERROR", "SELF_GATES", "references/quality-gates.md is missing")]
    doc = []
    for i, line in enumerate(strip_code(read_text(path).split("\n"), inline=False), 1):
        m = re.match(r"^##\s+(QG-\d{2}):\s*(.+?)\s*$", line)
        if m:
            doc.append((m.group(1), m.group(2), i))
    reg = [(g, registry["gates"][g]) for g in gate_ids(registry)]
    issues: List[Issue] = []
    if [d[0] for d in doc] != [r[0] for r in reg]:
        issues.append(Issue(posix(path), 1, "ERROR", "SELF_GATES", "gate IDs %s differ from registry gates %s"
                            % (", ".join(d[0] for d in doc), ", ".join(r[0] for r in reg))))
        return issues
    for (gid, name, line), (_rid, rname) in zip(doc, reg):
        if name != rname:
            issues.append(Issue(posix(path), line, "ERROR", "SELF_GATES", "%s is named %r here but %r in registry.json" % (gid, name, rname)))
    return issues


def self_check(root: Path, registry: dict) -> List[Issue]:
    issues: List[Issue] = []
    root = Path(root)
    schemas = root / "schemas"
    templates = root / "templates"
    issues.extend(check_registry(registry, posix(schemas / "registry.json")))
    for t in sorted(registry["types"]):
        if t not in SCHEMA_DOC_TYPES.values():
            issues.append(Issue(posix(schemas / "registry.json"), 1, "ERROR", "SELF_NO_SCHEMA_DOC", "type %s has no schema document mapping" % t))
    for doc, t in sorted(SCHEMA_DOC_TYPES.items()):
        path = schemas / ("%s.md" % doc)
        if not path.is_file():
            issues.append(Issue(posix(path), 1, "ERROR", "SELF_SCHEMA_MISSING", "schema document for type %s is missing" % t))
            continue
        if t not in registry["types"]:
            issues.append(Issue(posix(path), 1, "ERROR", "SELF_UNKNOWN_TYPE", "type %s is not in registry.json" % t))
            continue
        note = Note(path)
        issues.extend(_check_fields_table(path, note, registry, t))
        issues.extend(_check_enums_section(path, note, registry, t))
        if registry["types"][t].get("entity"):
            marked = _status_table_human_only(note.fm)
            expected = status_class(registry, t, "human_only")
            if marked is not None and marked != set(expected):
                issues.append(Issue(posix(path), 1, "ERROR", "SELF_HUMAN_ONLY",
                                    "statuses marked **Human-only.** (%s) differ from registry status_classes human_only (%s)"
                                    % (", ".join(sorted(marked)) or "none", ", ".join(sorted(expected)) or "none")))
    if schemas.is_dir():
        for p in sorted(schemas.glob("*.md")):
            if p.stem not in SCHEMA_DOC_TYPES and p.name != "README.md":
                issues.append(Issue(posix(p), 1, "WARN", "SELF_SCHEMA_UNMAPPED", "schema document is not mapped to a type"))
    for name in sorted(TEMPLATE_TYPES):
        path = templates / ("%s.md" % name)
        if not path.is_file():
            issues.append(Issue(posix(path), 1, "ERROR", "SELF_TEMPLATE_MISSING",
                                "template for type %s is missing" % TEMPLATE_TYPES[name]))
    if templates.is_dir():
        for path in sorted(templates.glob("*.md")):
            if path.name == "README.md":
                continue
            issues.extend(_check_template(path, registry))
    issues.extend(check_skill_perspectives(root, registry))
    issues.extend(check_gate_names(root, registry))
    return issues


def _check_fields_table(path: Path, note: Note, registry: dict, t: str) -> List[Issue]:
    issues: List[Issue] = []
    found = find_section_table(note.fm, "Fields")
    if not found or found[0] is None:
        return [Issue(posix(path), 1, "ERROR", "SELF_FIELDS_TABLE", "no '## Fields' table")]
    header, rows, hline = found
    norm = [h.strip("`* ").lower() for h in header]
    if "field" not in norm or "required" not in norm or "type" not in norm:
        return [Issue(posix(path), hline, "ERROR", "SELF_FIELDS_TABLE",
                      "'## Fields' table needs columns Field | Type | Required | Meaning, found %s" % " | ".join(header))]
    fi, ti, ri = norm.index("field"), norm.index("type"), norm.index("required")
    required, optional = type_fields(registry, t)
    doc_fields: Dict[str, Tuple[Optional[bool], str, int]] = {}
    for cells, line in rows:
        if len(cells) <= max(fi, ti, ri):
            issues.append(Issue(posix(path), line, "ERROR", "SELF_FIELDS_ROW", "row has too few cells"))
            continue
        name = cells[fi].strip().strip("`* ")
        req = _required_cell(cells[ri])
        if req is None:
            issues.append(Issue(posix(path), line, "ERROR", "SELF_REQUIRED_VALUE",
                                "Required cell %r for %s is not yes/no" % (cells[ri], name)))
        if name in doc_fields:
            issues.append(Issue(posix(path), line, "ERROR", "SELF_FIELD_DUPLICATE", "field %s listed twice" % name))
        doc_fields[name] = (req, cells[ti].strip().strip("`* "), line)
    for name in sorted(set(required) | set(optional)):
        if name not in doc_fields:
            issues.append(Issue(posix(path), hline, "ERROR", "SELF_FIELD_MISSING",
                                "registry field %s of type %s is not in the Fields table" % (name, t)))
            continue
        req, ftype, line = doc_fields[name]
        if req is not None and req != (name in required):
            issues.append(Issue(posix(path), line, "ERROR", "SELF_REQUIRED_MISMATCH",
                                "%s is %s in the registry but %s in the document"
                                % (name, "required" if name in required else "optional", "required" if req else "optional")))
        expected_type = required.get(name) or optional[name]
        if ftype != expected_type:
            issues.append(Issue(posix(path), line, "ERROR", "SELF_TYPE_MISMATCH",
                                "%s has type %s in the registry but %r in the document" % (name, expected_type, ftype)))
    for name in sorted(doc_fields):
        if name not in required and name not in optional:
            issues.append(Issue(posix(path), doc_fields[name][2], "ERROR", "SELF_FIELD_EXTRA",
                                "field %s is not in registry.json for type %s" % (name, t)))
    return issues


def _check_enums_section(path: Path, note: Note, registry: dict, t: str) -> List[Issue]:
    issues: List[Issue] = []
    documented = parse_enum_section(note.fm)
    for name, (values, line) in sorted(documented.items()):
        if name not in registry["enums"]:
            issues.append(Issue(posix(path), line, "ERROR", "SELF_ENUM_UNKNOWN", "## Enums lists %s, not a registry enum" % name))
            continue
        expected = registry["enums"][name]
        if values != expected:
            extra = [v for v in values if v not in expected]
            missing = [v for v in expected if v not in values]
            detail = "; ".join(p for p in ("missing %s" % ", ".join(missing) if missing else "",
                                           "extra %s" % ", ".join(extra) if extra else "") if p) or "order differs"
            issues.append(Issue(posix(path), line, "ERROR", "SELF_ENUM_MISMATCH",
                                "## Enums values of %s differ from registry.json (%s)" % (name, detail)))
    for name in _type_enums(registry, t):
        if name not in documented:
            issues.append(Issue(posix(path), 1, "ERROR", "SELF_ENUM_MISSING",
                                "enum %s used by type %s is not listed under ## Enums" % (name, t)))
    return issues


def _check_template(path: Path, registry: dict) -> List[Issue]:
    """Key-set check of one template; the type comes from its own frontmatter.

    Values are placeholders (GAP-NNNN, YYYY-MM-DD), so only the key set is checked.
    """
    issues: List[Issue] = []
    note = Note(path)
    for lineno, code, msg in note.fm.errors:
        issues.append(Issue(posix(path), lineno, "ERROR", code, msg))
    if not note.fm.present:
        return issues
    t = note.fm.data.get("type")
    if not isinstance(t, str) or t not in registry["types"]:
        issues.append(Issue(posix(path), note.fm.lines.get("type", 1), "ERROR", "SELF_TEMPLATE_TYPE",
                            "template frontmatter type %r is not a registry type" % (t,)))
        return issues
    expected = TEMPLATE_TYPES.get(path.stem)
    if expected and expected != t:
        issues.append(Issue(posix(path), note.fm.lines.get("type", 1), "WARN", "SELF_TEMPLATE_TYPE",
                            "template declares type %r; the brief maps it to %r" % (t, expected)))
    if t == "report":
        kind = note.fm.data.get("report_kind")
        if kind not in registry["enums"]["report_kind"]:
            issues.append(Issue(posix(path), note.fm.lines.get("report_kind", 1), "ERROR", "SELF_TEMPLATE_REPORT_KIND",
                                "report template report_kind %r is not a report_kind" % (kind,)))
    required, optional = type_fields(registry, t)
    for key in sorted(required):
        if key not in note.fm.data:
            issues.append(Issue(posix(path), 1, "ERROR", "SELF_TEMPLATE_KEY_MISSING",
                                "template lacks required key %s of type %s" % (key, t)))
    for key in sorted(note.fm.data):
        if key not in required and key not in optional:
            issues.append(Issue(posix(path), note.fm.lines.get(key, 1), "ERROR", "SELF_TEMPLATE_KEY_UNKNOWN",
                                "template key %s is not a field of type %s" % (key, t)))
    return issues


# ---------------------------------------------------------------------------
# Delta (generate-delta.py diff)

def previous_completed_run(kb: Path, run: str) -> Optional[str]:
    candidates = [r for r in run_folders(kb) if r < run and run_manifest_status(kb, r) in COMPLETED_RUN_STATUSES]
    return candidates[-1] if candidates else None


def classify(prev: Dict[str, object], cur: Dict[str, object], registry: dict) -> Tuple[str, str, str]:
    """Return (section, mechanical class, detail) for an entity present in both states.

    Precedence: status change, then weakened (evidence count or confidence down;
    confidence down wins over evidence up), strengthened (evidence count up),
    changed (content hash differs), unchanged. Priority class and attractiveness
    changes are always named in the detail. A status change out of a closed status
    of the type (registry status_classes) into an open one is reopened; a change
    into a status of registry status_to_delta takes that class; any other is changed.
    """
    ps, cs = prev.get("status"), cur.get("status")
    details = []
    if ps != cs:
        details.append("status %s -> %s" % (ps, cs))
    pe, ce = int(prev.get("evidence") or 0), int(cur.get("evidence") or 0)
    pc = CONFIDENCE_RANK.get(str(prev.get("confidence")), 0)
    cc = CONFIDENCE_RANK.get(str(cur.get("confidence")), 0)
    if pe != ce:
        details.append("evidence %d -> %d" % (pe, ce))
    if prev.get("confidence") != cur.get("confidence"):
        details.append("confidence %s -> %s" % (prev.get("confidence"), cur.get("confidence")))
    for key in ("priority", "attractiveness"):
        before, after = prev.get(key, "-"), cur.get(key, "-")
        if before is not None and before != after:  # None: column absent in an older snapshot
            details.append("%s %s -> %s" % (key, before, after))
    detail = "; ".join(details)
    if ps != cs:
        closed = status_class(registry, cur.get("type") or prev.get("type"), "closed")
        if ps in closed and cs not in closed:
            cls = "reopened"
        else:
            cls = status_to_delta(registry).get(str(cs), "changed")
        return "status", cls, detail
    if ce < pe or cc < pc:
        return "weakened", "weakened", detail
    if ce > pe:
        return "strengthened", "strengthened", detail
    if prev.get("hash") != cur.get("hash"):
        return "changed", "changed", (detail + "; " if detail else "") + "content hash %s -> %s" % (prev.get("hash"), cur.get("hash"))
    return "unchanged", "unchanged", detail
