#!/usr/bin/env python3
"""Validate one research item folder of the feature-discovery-research skill.

Usage:
    python scripts/validate-dossier.py <item-folder> [--iteration ITER-NN]
    python scripts/validate-dossier.py --self-check

Reads ../schemas/registry.json relative to this script. Python 3.9+ standard library only.
Output: one line per finding, "path:line: LEVEL CODE message" (LEVEL is ERROR or WARN),
then a summary on stderr. Exit 0 without errors, 1 with errors, 2 on usage errors.
"""

import argparse
import datetime
import json
import os
import re
import sys
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit, urlunsplit

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SKILL_ROOT = os.path.dirname(SCRIPT_DIR)
REGISTRY_PATH = os.path.join(SKILL_ROOT, "schemas", "registry.json")

ITER_RE = re.compile(r"^ITER-\d{2}$")
EVIDENCE_ID_RE = re.compile(r"^E-\d{3,}$")
KEY_RE = re.compile(r"^([a-z_][a-z0-9_]*):(.*)$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
SEARCH_LOG_RE = re.compile(r"\(search log: (ITER-\d{2})/staging/([a-z-]+)\.md\)")
CITATION_RE = re.compile(r"(?<![A-Za-z0-9_-])E-\d{3,}(?![A-Za-z0-9_-])")
# Provisional IDs: any upper-case <KEY>-F<n>/<KEY>-E<n>, plus the agent keys in any case
# (problem-f1, Product-Fit-E02); the agent-key pattern is built from the registry.
PROVISIONAL_RE = re.compile(r"(?<![A-Za-z0-9_-])[A-Z][A-Z-]*-[FE]\d+(?![A-Za-z0-9_-])")
HEARTBEAT_RE = re.compile(r"^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$")
FENCE_OPEN_RE = re.compile(r"^\s*(`{3,}|~{3,})(.*)$")
FENCE_CLOSE_RE = re.compile(r"^\s*(`{3,}|~{3,})\s*$")
TRACKING_PARAMS = ("ref", "fbclid", "gclid")
MULTILINE_RE = re.compile(r"^[|>][-+]?\d*$")
SPECIAL_START = ("[", "{", "*", "&", "!", "%", "@", "`")
FINAL_ITER_STATUSES = ("completed", "completed-with-limitations")
OPEN_ITER_STATUSES = ("in-progress", "interrupted")
# YAML double-quoted escapes: single-character ones and their decoded value; \x, \u, \U take hex digits.
YAML_ESCAPES = {"0": "\0", "a": "\a", "b": "\b", "t": "\t", "\t": "\t", "n": "\n", "v": "\v", "f": "\f",
                "r": "\r", "e": "\x1b", " ": " ", '"': '"', "/": "/", "\\": "\\", "N": "\x85",
                "_": "\xa0", "L": "\u2028", "P": "\u2029"}
YAML_HEX_ESCAPES = {"x": 2, "u": 4, "U": 8}
LIST_ITEM_LEAD = r"^\s*(?:[-*+]|\d+\.)\s+(?:\*\*)?"
TABLE_LEAD = r"^\|\s*(?:\*\*)?"
HEADING_LEAD = r"^#{2,6}\s+(?:\*\*)?"


# --------------------------------------------------------------------------- reporting


class Report:
    def __init__(self):
        self.items = []

    def add(self, path, line, level, code, message):
        self.items.append((path, int(line or 1), level, code, message))

    def error(self, path, line, code, message):
        self.add(path, line, "ERROR", code, message)

    def warn(self, path, line, code, message):
        self.add(path, line, "WARN", code, message)

    def errors(self):
        return sum(1 for item in self.items if item[2] == "ERROR")

    def emit(self):
        seen = set()
        for path, line, level, code, message in sorted(self.items, key=lambda i: (i[0], i[1])):
            text = "%s:%d: %s %s %s" % (path, line, level, code, message)
            if text in seen:
                continue
            seen.add(text)
            print(text)
        warnings = sum(1 for item in self.items if item[2] == "WARN")
        sys.stderr.write("%d error(s), %d warning(s)\n" % (self.errors(), warnings))


# --------------------------------------------------------------------------- files


def read_lines(path):
    with open(path, "r", encoding="utf-8-sig", newline="") as handle:
        text = handle.read()
    return text.replace("\r\n", "\n").replace("\r", "\n").split("\n")


def is_date(value):
    if not DATE_RE.match(value):
        return False
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        return False
    return True


# --------------------------------------------------------------------------- frontmatter


class Value:
    def __init__(self, kind, value, quoted, line):
        self.kind = kind  # "scalar" or "list"
        self.value = value  # str or list of str
        self.quoted = quoted
        self.line = line


def parse_scalar(raw):
    """Return (value, quoted, error) for one scalar of the flat subset."""
    val = raw.strip()
    if val.startswith('"'):
        out = []
        i = 1
        while i < len(val):
            ch = val[i]
            if ch == "\\":
                if i + 1 >= len(val):
                    return None, True, "backslash at the end of a double-quoted string"
                code = val[i + 1]
                if code in YAML_HEX_ESCAPES:
                    digits = val[i + 2:i + 2 + YAML_HEX_ESCAPES[code]]
                    if len(digits) != YAML_HEX_ESCAPES[code] or not re.match(r"^[0-9A-Fa-f]+$", digits):
                        return None, True, "escape \\%s needs %d hex digits" % (code, YAML_HEX_ESCAPES[code])
                    point = int(digits, 16)
                    if point > 0x10FFFF:
                        return None, True, "escape \\%s%s is not a Unicode code point" % (code, digits)
                    out.append(chr(point))
                    i += 2 + len(digits)
                    continue
                if code not in YAML_ESCAPES:
                    return None, True, "invalid escape \\%s in a double-quoted string (YAML escapes only; write a backslash as \\\\)" % code
                out.append(YAML_ESCAPES[code])
                i += 2
                continue
            if ch == '"':
                rest = val[i + 1:].strip()
                if rest:
                    if rest.startswith("#"):
                        return None, True, "comment after value (comments are not allowed)"
                    return None, True, "text after closing quote"
                text = "".join(out)
                if "\n" in text or "\r" in text or "\x85" in text or "\u2028" in text or "\u2029" in text:
                    return None, True, "escaped line break (multi-line strings are not allowed)"
                return text, True, None
            out.append(ch)
            i += 1
        return None, True, "unterminated double-quoted string (multi-line strings are not allowed)"
    if val == "[]":
        return None, False, "empty-list"
    if val.startswith("["):
        return None, False, "inline list (use a block list, or [] when empty)"
    if val.startswith("{"):
        return None, False, "nested map (inline map) is not allowed"
    if MULTILINE_RE.match(val):
        return None, False, "multi-line scalar is not allowed"
    if val.startswith("#") or " #" in val:
        return None, False, "comment (comments are not allowed; quote strings containing #)"
    if "#" in val:
        return None, False, "string containing # must be double-quoted"
    if ": " in val or val.endswith(":"):
        return None, False, "string containing ': ' must be double-quoted (nested maps are not allowed)"
    if val.startswith(SPECIAL_START):
        return None, False, "string starting with %s must be double-quoted" % val[0]
    return val, False, None


def parse_frontmatter(lines):
    """Strictly parse the flat frontmatter subset.

    Returns (fields, body_start_index, errors) where errors is a list of (line, message)
    and fields is None when no frontmatter block could be found.
    """
    errors = []
    if not lines or lines[0].strip() != "---":
        return None, 0, [(1, "file does not start with a --- frontmatter block")]
    end = None
    for idx in range(1, len(lines)):
        if lines[idx].rstrip() == "---":
            end = idx
            break
    if end is None:
        return None, 0, [(1, "frontmatter block is not closed with ---")]
    fields = {}
    current = None  # key of the list being filled
    for idx in range(1, end):
        line = lines[idx]
        lineno = idx + 1
        if "\t" in line:
            errors.append((lineno, "tab character (tabs are not allowed)"))
            continue
        if not line.strip():
            continue
        if line.lstrip().startswith("#"):
            errors.append((lineno, "comment line (comments are not allowed)"))
            continue
        item = re.match(r"^\s*-(?:\s+(.*))?$", line)
        if item:
            if current is None:
                errors.append((lineno, "list item without a list key above it"))
                continue
            raw = item.group(1) or ""
            if not raw.strip():
                errors.append((lineno, "empty list item"))
                continue
            value, _quoted, err = parse_scalar(raw)
            if err == "empty-list":
                err = "nested list is not allowed"
            if err:
                errors.append((lineno, err))
                continue
            fields[current].value.append(value)
            continue
        if line[0] == " ":
            if re.match(r"^\s+[A-Za-z_][\w-]*:(\s|$)", line):
                errors.append((lineno, "indented key: nested maps are not allowed"))
            else:
                errors.append((lineno, "indented continuation line: multi-line scalars are not allowed"))
            continue
        match = KEY_RE.match(line)
        if not match:
            errors.append((lineno, "line is not 'key: value' (keys are lowercase a-z, 0-9, _)"))
            current = None
            continue
        key, rest = match.group(1), match.group(2)
        if key in fields:
            errors.append((lineno, "duplicate key '%s'" % key))
            current = None
            continue
        if rest and not rest.startswith(" "):
            errors.append((lineno, "missing space after ':' in key '%s'" % key))
            current = None
            continue
        if not rest.strip():
            fields[key] = Value("list", [], False, lineno)
            current = key
            continue
        current = None
        value, quoted, err = parse_scalar(rest)
        if err == "empty-list":
            fields[key] = Value("list", [], False, lineno)
            fields[key].explicit_empty = True
            continue
        if err:
            errors.append((lineno, "key '%s': %s" % (key, err)))
            fields[key] = Value("invalid", None, False, lineno)  # reported once, as FM_PARSE
            continue
        fields[key] = Value("scalar", value, quoted, lineno)
    for key, val in fields.items():
        if val.kind == "list" and not val.value and not getattr(val, "explicit_empty", False):
            errors.append((val.line, "key '%s' has no value (use 'unknown' for strings, [] for empty lists)" % key))
    return fields, end + 1, errors


def check_value(ftype, val, status_list, enums):
    """Return an error message, or None when the value fits the field type."""
    if ftype == "string-list":
        if val.kind != "list":
            return "must be a block list (or [])"
        for item in val.value:
            if not item.strip():
                return "list items must be non-empty"
        return None
    if val.kind != "scalar":
        return "must be a scalar, not a list"
    text = val.value
    if not text.strip():
        return "must not be empty (use unknown)"
    if ftype == "string":
        return None
    if ftype == "int":
        if val.quoted or not re.match(r"^\d+$", text):
            return "must be a non-negative integer, got '%s'" % text
        return None
    if ftype == "date":
        return None if is_date(text) else "must be an ISO date YYYY-MM-DD, got '%s'" % text
    if ftype == "date-or-none":
        return None if (text == "none" or is_date(text)) else "must be an ISO date or none, got '%s'" % text
    if ftype == "bool":
        if val.quoted or text not in ("true", "false"):
            return "must be true or false, got '%s'" % text
        return None
    if ftype == "status":
        return None if text in status_list else "status '%s' not in %s" % (text, ", ".join(status_list))
    if ftype.startswith("enum:"):
        name = ftype[5:]
        allowed = enums.get(name, [])
        return None if text in allowed else "'%s' not in enum %s (%s)" % (text, name, ", ".join(allowed))
    return "unknown field type '%s' in registry" % ftype


def check_fields(fields, type_name, reg, path, report, unknown_level="WARN", check_values=True):
    """Required keys, unknown keys, type value and value types of one frontmatter block."""
    spec = reg["types"][type_name]
    required = spec["required"]
    optional = spec.get("optional", {})
    for key in required:
        if key not in fields:
            report.error(path, 1, "FM_MISSING", "required key '%s' missing for type %s" % (key, type_name))
    for key, val in fields.items():
        if key not in required and key not in optional:
            report.add(path, val.line, unknown_level, "FM_UNKNOWN_KEY", "key '%s' is not a field of type %s" % (key, type_name))
    type_val = fields.get("type")
    if type_val is not None and (type_val.kind != "scalar" or type_val.value != type_name):
        report.error(path, type_val.line, "FM_TYPE", "type must be '%s'" % type_name)
    if not check_values:
        return
    for key, val in fields.items():
        ftype = required.get(key) or optional.get(key)
        if ftype is None or val.kind == "invalid":
            continue
        msg = check_value(ftype, val, spec.get("status", []), reg["enums"])
        if msg:
            code = "FM_ENUM" if (ftype.startswith("enum:") or ftype == "status") else "FM_VALUE"
            report.error(path, val.line, code, "%s: %s" % (key, msg))


def scalar(fields, key):
    val = fields.get(key) if fields else None
    if val is None or val.kind != "scalar":
        return None
    return val.value


def listval(fields, key):
    val = fields.get(key) if fields else None
    if val is None or val.kind != "list":
        return []
    return val.value


def line_of(fields, key):
    val = fields.get(key) if fields else None
    return val.line if val is not None else 1


def check_recommendation(doc, report, final_iteration=False):
    """confidence: unknown pairs with recommendation: pending; pending never in a closed iteration."""
    if doc is None or doc.fields is None:
        return
    rec = scalar(doc.fields, "recommendation")
    conf = scalar(doc.fields, "confidence")
    if rec is None or conf is None:
        return
    if (rec == "pending") != (conf == "unknown"):
        report.error(doc.display, line_of(doc.fields, "confidence"), "RECOMMENDATION",
                     "confidence: unknown goes only with recommendation: pending, and pending only with unknown")
    if rec == "go" and scalar(doc.fields, "mode") == "quick":
        report.error(doc.display, line_of(doc.fields, "recommendation"), "RECOMMENDATION",
                     "a quick iteration never recommends go (feasibility and risk were not researched)")
    if rec == "pending" and final_iteration:
        report.error(doc.display, line_of(doc.fields, "recommendation"), "RECOMMENDATION",
                     "recommendation: pending is not allowed in a frozen dossier or a completed iteration")


# --------------------------------------------------------------------------- documents


class Doc:
    def __init__(self, abspath, display, type_name):
        self.abspath = abspath
        self.display = display
        self.type_name = type_name
        self.lines = []
        self.fields = None
        self.body_start = 0


def load_doc(abspath, display, type_name, reg, report):
    doc = Doc(abspath, display, type_name)
    try:
        doc.lines = read_lines(abspath)
    except (OSError, UnicodeDecodeError) as exc:
        report.error(display, 1, "FILE_READ", "cannot read file: %s" % exc.__class__.__name__)
        return doc
    fields, body_start, errors = parse_frontmatter(doc.lines)
    for lineno, msg in errors:
        report.error(display, lineno, "FM_PARSE", msg)
    doc.fields = fields
    doc.body_start = body_start
    check_unclosed(doc.lines, body_start, display, report)
    if fields is not None:
        check_fields(fields, type_name, reg, display, report)
        pattern = reg["types"][type_name].get("id_pattern")
        ident = scalar(fields, "id")
        if pattern and ident is not None and not re.match(pattern, ident):
            report.error(display, line_of(fields, "id"), "ID_FORMAT", "id '%s' does not match %s" % (ident, pattern))
        for key in ("iteration", "previous_iteration"):
            value = scalar(fields, key)
            if value is not None and not ITER_RE.match(value) and not (key == "previous_iteration" and value == "none"):
                report.error(display, line_of(fields, key), "ID_FORMAT", "%s '%s' is not ITER-NN" % (key, value))
    return doc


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


def scan_markdown(lines, keep_comments=False):
    """Return (rows, unclosed) for Markdown lines.

    rows are (lineno, text) for every line outside fenced code blocks; HTML comments are
    blanked unless keep_comments is set. A fence opens with three or more backticks or
    tildes (a backtick fence's info string has no backtick) and closes, as in CommonMark,
    with a line of only the same character, at least as many of them. unclosed is None, or
    (kind, lineno) of a fence or HTML comment still open at the end of the lines.
    """
    rows = []
    fence = None  # (char, length, lineno) of the open fence
    comment_line = None  # lineno where the open HTML comment started
    for idx, line in enumerate(lines):
        lineno = idx + 1
        if fence is not None:
            close = FENCE_CLOSE_RE.match(line)
            if close and close.group(1)[0] == fence[0] and len(close.group(1)) >= fence[1]:
                fence = None
            continue
        if comment_line is None:
            opening = FENCE_OPEN_RE.match(line)
            if opening and not (opening.group(1)[0] == "`" and "`" in opening.group(2)):
                fence = (opening.group(1)[0], len(opening.group(1)), lineno)
                continue
        text = ""
        rest = line
        while rest:
            if comment_line is not None:
                end = rest.find("-->")
                if end < 0:
                    rest = ""
                else:
                    rest = rest[end + 3:]
                    comment_line = None
            else:
                start = comment_start(rest)
                if start < 0:
                    text += rest
                    rest = ""
                else:
                    text += rest[:start]
                    rest = rest[start + 4:]
                    comment_line = lineno
        rows.append((lineno, line if keep_comments else text))
    unclosed = None
    if fence is not None:
        unclosed = ("fence", fence[2])
    elif comment_line is not None:
        unclosed = ("comment", comment_line)
    return rows, unclosed


def scannable_lines(lines):
    """(lineno, text) outside fenced code blocks, with HTML comments blanked."""
    return scan_markdown(lines)[0]


def check_unclosed(lines, offset, display, report):
    """ERROR FENCE_UNCLOSED for a fence or HTML comment still open at the end of the file."""
    unclosed = scan_markdown(lines[offset:])[1]
    if unclosed is not None:
        what = "code fence" if unclosed[0] == "fence" else "HTML comment"
        report.error(display, unclosed[1] + offset, "FENCE_UNCLOSED",
                     "%s opened here is never closed; everything after it is skipped by the checks" % what)


def section_lines(lines, start, heading):
    """Yield (lineno, text) of the '## heading' section (until the next '## ')."""
    inside = False
    for lineno, text in scannable_lines(lines[start:]):
        real = lineno + start
        if re.match(r"^##\s", text):
            inside = text.strip()[2:].strip().lower() == heading.lower()
            continue
        if inside:
            yield real, text


# --------------------------------------------------------------------------- evidence register


def parse_evidence(doc, reg, report):
    """Return dict id -> {field: value} of the register's blocks, reporting block errors."""
    spec = reg["evidence_block"]
    required = spec["required"]
    enums = spec["enums"]
    blocks = {}
    order = []
    current = None
    path = doc.display
    for lineno, text in scannable_lines(doc.lines[doc.body_start:]):
        lineno += doc.body_start
        if text.startswith("### "):
            ident = text[4:].strip()
            if not EVIDENCE_ID_RE.match(ident):
                report.error(path, lineno, "EV_BLOCK", "heading '%s' is not an evidence ID E-nnn" % ident)
                current = None
                continue
            if ident in blocks:
                report.error(path, lineno, "ID_DUPLICATE", "evidence ID %s used twice" % ident)
                current = None
                continue
            current = {"_line": lineno, "_lines": {}}
            blocks[ident] = current
            order.append(ident)
            continue
        if re.match(r"^#{1,2}\s", text):
            current = None
            continue
        if current is None:
            continue
        bullet = re.match(r"^- ([a-z_]+):(?:\s(.*))?$", text.rstrip())
        if not bullet:
            continue
        key, value = bullet.group(1), (bullet.group(2) or "").strip()
        if key in current:
            report.error(path, lineno, "EV_FIELD", "%s: key '%s' given twice" % (ident_of(blocks, current), key))
            continue
        current[key] = value
        current["_lines"][key] = lineno
    for ident in order:
        block = blocks[ident]
        bline = block["_line"]
        for key in required:
            if key not in block:
                report.error(path, bline, "EV_FIELD", "%s: required key '%s' missing" % (ident, key))
            elif not block[key]:
                report.error(path, block["_lines"][key], "EV_FIELD", "%s: key '%s' is empty (use unknown)" % (ident, key))
        for key in block:
            if not key.startswith("_") and key not in required:
                report.warn(path, block["_lines"][key], "EV_FIELD", "%s: unknown key '%s'" % (ident, key))
        for key, allowed in enums.items():
            value = block.get(key)
            if value and value not in allowed:
                report.error(path, block["_lines"][key], "EV_ENUM", "%s: %s '%s' not in %s" % (ident, key, value, ", ".join(allowed)))
        published = block.get("published")
        retrieved = block.get("retrieved")
        if published and published != "unknown" and not is_date(published):
            report.error(path, block["_lines"]["published"], "EV_DATE", "%s: published must be YYYY-MM-DD or unknown" % ident)
        if retrieved and not is_date(retrieved):
            report.error(path, block["_lines"]["retrieved"], "EV_DATE", "%s: retrieved must be YYYY-MM-DD" % ident)
        if published and retrieved and is_date(published) and is_date(retrieved) and retrieved < published:
            report.error(path, block["_lines"]["retrieved"], "EV_DATE", "%s: retrieved %s is before published %s" % (ident, retrieved, published))
        source_url = block.get("source_url")
        if source_url and not re.match(r"^(https?://|repo:|tracker:|doc:)\S", source_url):
            report.warn(path, block["_lines"]["source_url"], "EV_SOURCE", "%s: source_url should be a URL, repo:<path>@<commit>, tracker:<ref> or doc:<path-or-id>" % ident)
        iteration = block.get("iteration")
        if iteration and not ITER_RE.match(iteration):
            report.error(path, block["_lines"]["iteration"], "ID_FORMAT", "%s: iteration '%s' is not ITER-NN" % (ident, iteration))
        dup = block.get("duplicate_of")
        if dup and dup != "none":
            if not EVIDENCE_ID_RE.match(dup):
                report.error(path, block["_lines"]["duplicate_of"], "EV_DUPLICATE_OF", "%s: duplicate_of must be E-nnn or none" % ident)
            elif dup == ident:
                report.error(path, block["_lines"]["duplicate_of"], "EV_DUPLICATE_OF", "%s: duplicate_of points to itself" % ident)
            elif dup not in blocks:
                report.error(path, block["_lines"]["duplicate_of"], "EV_DUPLICATE_OF", "%s: duplicate_of %s has no block" % (ident, dup))
    originals = {}
    for ident in order:
        block = blocks[ident]
        origin = block.get("origin_key")
        if not origin or block.get("duplicate_of", "none") != "none":
            continue
        key = normalize_origin(origin)
        if key in originals:
            report.error(path, block["_lines"]["origin_key"], "EV_DUPLICATE_ORIGIN",
                         "%s: origin_key (normalized %s) also used by %s; set duplicate_of: %s" % (ident, key, originals[key], originals[key]))
        else:
            originals[key] = ident
    return blocks


def normalize_origin(origin):
    """Canonical form of an http(s) origin_key; repo:, tracker: and doc: keys stay verbatim.

    Lower-cases scheme and host, drops the default port, the fragment, a trailing slash of
    the path and the tracking parameters utm_*, ref, fbclid and gclid; the other query
    parameters keep their order.
    """
    origin = origin.strip()
    if not re.match(r"^https?://", origin, re.I):
        return origin
    try:
        parts = urlsplit(origin)
        host = (parts.hostname or "").lower()
        port = parts.port
    except ValueError:
        return origin
    scheme = parts.scheme.lower()
    if port is not None and not ((scheme == "http" and port == 80) or (scheme == "https" and port == 443)):
        host = "%s:%d" % (host, port)
    path = parts.path.rstrip("/")
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if not k.lower().startswith("utm_") and k.lower() not in TRACKING_PARAMS]
    return urlunsplit((scheme, host, path, urlencode(query), ""))


def ident_of(blocks, block):
    for key, value in blocks.items():
        if value is block:
            return key
    return "?"


# --------------------------------------------------------------------------- item checks


def defined_ids(doc, prefix, digits, report, section=None):
    """Collect definitions of prefix-nn IDs: leading token of a list item, table row or heading."""
    pattern = re.compile("(?:%s|%s|%s)(%s-\\d+)\\b" % (LIST_ITEM_LEAD, TABLE_LEAD, HEADING_LEAD, prefix))
    found = {}
    if section is None:
        source = ((n + doc.body_start, t) for n, t in scannable_lines(doc.lines[doc.body_start:]))
    else:
        source = section_lines(doc.lines, doc.body_start, section)
    for lineno, text in source:
        match = pattern.match(text)
        if not match:
            continue
        ident = match.group(1)
        if not re.match(r"^%s-\d{%d,}$" % (prefix, digits), ident):
            report.error(doc.display, lineno, "ID_FORMAT", "%s does not match %s-%s" % (ident, prefix, "n" * digits))
            continue
        if ident in found:
            report.error(doc.display, lineno, "ID_DUPLICATE", "%s defined twice (first on line %d)" % (ident, found[ident]))
            continue
        found[ident] = lineno
    return found


def check_citations(doc, evidence, report, folder=None):
    for lineno, text in scannable_lines(doc.lines):
        if folder is not None:
            for match in SEARCH_LOG_RE.finditer(text):
                target = os.path.join(folder, "iterations", match.group(1), "staging", match.group(2) + ".md")
                if not os.path.isfile(target):
                    report.warn(doc.display, lineno, "REF_UNKNOWN", "search log %s/staging/%s.md not found" % (match.group(1), match.group(2)))
        for match in CITATION_RE.finditer(text):
            if match.group(0) not in evidence:
                report.error(doc.display, lineno, "CITE_UNRESOLVED", "%s has no block in evidence-register.md" % match.group(0))


def provisional_agent_re(reg):
    keys = sorted((re.escape(k) for k in reg["enums"]["agent_key"]), key=len, reverse=True)
    return re.compile(r"(?<![A-Za-z0-9_-])(?:%s)-[FE]\d+(?![A-Za-z0-9_-])" % "|".join(keys), re.I)


def check_provisional(abspath, display, report, agent_re):
    """Provisional IDs outside fences, also inside HTML comments; FENCE_UNCLOSED as a side check."""
    try:
        lines = read_lines(abspath)
    except (OSError, UnicodeDecodeError):
        return
    check_unclosed(lines, 0, display, report)
    for lineno, text in scan_markdown(lines, keep_comments=True)[0]:
        found = {}
        for regex in (PROVISIONAL_RE, agent_re):
            for match in regex.finditer(text):
                found[match.start()] = match.group(0)
        for _pos, ident in sorted(found.items()):
            report.error(display, lineno, "PROVISIONAL_LEAK",
                         "provisional ID %s outside iterations/*/staging/; mint a stable ID" % ident)


def dossier_sections():
    path = os.path.join(SKILL_ROOT, "templates", "dossier.md")
    if not os.path.isfile(path):
        return []
    return [t.strip()[3:].strip() for _n, t in scannable_lines(read_lines(path)) if re.match(r"^##\s", t)]


# Sections a mode may leave out of the dossier without a DOSSIER_SECTION warning.
OPTIONAL_SECTIONS_BY_MODE = {"quick": ("Story proposals",)}


def list_md(folder):
    if not os.path.isdir(folder):
        return []
    return sorted(name for name in os.listdir(folder) if name.endswith(".md") and os.path.isfile(os.path.join(folder, name)))


def check_dossier(doc, evidence, folder, iter_names, report, frozen_name=None):
    """Checks shared by the living dossier and its frozen copies; returns the A-nn definitions.

    frozen_name is the ITER-NN folder of a frozen copy: its iteration must name that folder.
    A frozen copy's relative Markdown links must resolve from its folder (WARN FROZEN_LINK).
    """
    if doc is None or doc.fields is None:
        return {}
    fields = doc.fields
    writeback = scalar(fields, "writeback")
    ref = scalar(fields, "writeback_ref")
    if writeback == "done" and (ref is None or not ref.strip() or ref.strip() == "unknown"):
        report.error(doc.display, line_of(fields, "writeback_ref" if "writeback_ref" in fields else "writeback"), "WRITEBACK_REF",
                     "writeback: done requires writeback_ref naming where the write-back went (not empty, not unknown)")
    if writeback not in (None, "done") and ref:
        report.warn(doc.display, line_of(fields, "writeback_ref"), "WRITEBACK_REF", "writeback_ref goes only with writeback: done")
    current = scalar(fields, "iteration")
    if frozen_name is not None:
        if current is not None and current != frozen_name:
            report.error(doc.display, line_of(fields, "iteration"), "ID_MISMATCH",
                         "frozen copy of %s has iteration '%s'" % (frozen_name, current))
    elif current and ITER_RE.match(current) and iter_names and current not in iter_names:
        report.warn(doc.display, line_of(fields, "iteration"), "REF_UNKNOWN", "iteration %s has no folder under iterations/" % current)
    defined_ids(doc, "F", 3, report, section="Findings")
    assumption_ids = defined_ids(doc, "A", 2, report, section="Assumptions")
    present = set(t.strip()[3:].strip() for _n, t in scannable_lines(doc.lines[doc.body_start:]) if re.match(r"^##\s", t))
    optional = OPTIONAL_SECTIONS_BY_MODE.get(scalar(fields, "mode"), ())
    for heading in dossier_sections():
        if heading not in present and heading not in optional:
            report.warn(doc.display, doc.body_start + 1, "DOSSIER_SECTION", "section '## %s' missing (see templates/dossier.md)" % heading)
    if evidence is not None and doc.lines:
        check_citations(doc, evidence, report, folder)
    if frozen_name is not None:
        check_frozen_links(doc, report)
    return assumption_ids


MD_LINK_RE = re.compile(r"\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
URL_SCHEME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9+.-]*:")


def check_frozen_links(doc, report):
    """WARN FROZEN_LINK for a relative Markdown link of a frozen dossier that does not resolve from its folder."""
    base = os.path.dirname(doc.abspath)
    for lineno, text in scannable_lines(doc.lines[doc.body_start:]):
        text = INLINE_CODE_SPAN_RE.sub(lambda m: " " * len(m.group(0)), text)
        for match in MD_LINK_RE.finditer(text):
            target = match.group(1)
            if URL_SCHEME_RE.match(target) or target.startswith(("#", "/")):
                continue
            path = unquote(target.split("#", 1)[0].split("?", 1)[0])
            if path and not os.path.exists(os.path.normpath(os.path.join(base, path))):
                report.warn(doc.display, lineno + doc.body_start, "FROZEN_LINK",
                            "link %s does not resolve from the iteration folder; prefix it with ../../ when freezing" % target)


def manifest_status(folder, name):
    """Status of an iteration manifest without reporting (for the cross-iteration lock check)."""
    path = os.path.join(folder, "iterations", name, name + ".md")
    if not os.path.isfile(path):
        return None, 1
    try:
        fields, _body, _errors = parse_frontmatter(read_lines(path))
    except (OSError, UnicodeDecodeError):
        return None, 1
    return scalar(fields, "status"), line_of(fields, "status")


def validate_item(folder, only_iteration, reg, report):
    base = folder.replace("\\", "/").rstrip("/")

    def disp(rel):
        return "%s/%s" % (base, rel)

    def absp(rel):
        return os.path.join(folder, *rel.split("/"))

    docs = {}
    for type_name in ("dossier", "opportunity-tree", "evidence-register"):
        rel = reg["types"][type_name]["file"]
        if not os.path.isfile(absp(rel)):
            report.error(disp(rel), 1, "FILE_MISSING", "%s is missing" % rel)
            continue
        docs[type_name] = load_doc(absp(rel), disp(rel), type_name, reg, report)

    evidence = None
    if "evidence-register" in docs:
        evidence = {}
        if docs["evidence-register"].fields is not None:
            evidence = parse_evidence(docs["evidence-register"], reg, report)

    iterations_dir = absp("iterations")
    iter_names = []
    if os.path.isdir(iterations_dir):
        for name in sorted(os.listdir(iterations_dir)):
            if not os.path.isdir(os.path.join(iterations_dir, name)):
                continue
            if ITER_RE.match(name):
                iter_names.append(name)
            else:
                report.warn(disp("iterations/" + name), 1, "ID_FORMAT", "folder name is not ITER-NN")
    if not iter_names:
        report.error(disp("iterations"), 1, "FILE_MISSING", "no iterations/ITER-NN folder")

    # dossier (citations included)
    dossier = docs.get("dossier")
    assumption_ids = check_dossier(dossier, evidence, folder, iter_names, report)

    tree = docs.get("opportunity-tree")
    opportunity_ids = {}
    if tree is not None and tree.fields is not None:
        opportunity_ids = defined_ids(tree, "O", 2, report)

    # experiments and stories
    item_docs = [tree] if tree is not None else []
    story_ids = set()
    folder_docs = []
    for type_name in ("experiment", "story-proposal"):
        sub = reg["types"][type_name]["folder"]
        for name in list_md(absp(sub)):
            rel = "%s/%s" % (sub, name)
            doc = load_doc(absp(rel), disp(rel), type_name, reg, report)
            folder_docs.append(doc)
            if doc.fields is None:
                continue
            ident = scalar(doc.fields, "id")
            if ident is not None and ident != name[:-3]:
                report.error(doc.display, line_of(doc.fields, "id"), "ID_MISMATCH", "id '%s' differs from file name %s" % (ident, name))
            if type_name == "story-proposal" and ident:
                story_ids.add(ident)
    for doc in folder_docs:
        if doc.fields is None:
            continue
        fields = doc.fields
        if scalar(fields, "requires_po_review") != "true":
            report.error(doc.display, line_of(fields, "requires_po_review"), "PO_REVIEW", "%s requires requires_po_review: true" % doc.type_name)
        for item in listval(fields, "evidence"):
            if not EVIDENCE_ID_RE.match(item):
                report.error(doc.display, line_of(fields, "evidence"), "ID_FORMAT", "evidence item '%s' is not E-nnn" % item)
        if doc.type_name == "experiment":
            for item in listval(fields, "assumptions"):
                if not re.match(r"^A-\d{2,}$", item):
                    report.error(doc.display, line_of(fields, "assumptions"), "ID_FORMAT", "assumption '%s' is not A-nn" % item)
                elif dossier is not None and item not in assumption_ids:
                    report.warn(doc.display, line_of(fields, "assumptions"), "REF_UNKNOWN", "%s is not defined in the dossier's Assumptions" % item)
            check_outcome(doc, report)
        else:
            if scalar(fields, "status") == "exported" and not scalar(fields, "external_ref"):
                report.error(doc.display, line_of(fields, "status"), "EXTERNAL_REF", "status exported requires external_ref")
            for item in listval(fields, "opportunities"):
                if not re.match(r"^O-\d{2,}$", item):
                    report.error(doc.display, line_of(fields, "opportunities"), "ID_FORMAT", "opportunity '%s' is not O-nn" % item)
                elif tree is not None and item not in opportunity_ids:
                    report.warn(doc.display, line_of(fields, "opportunities"), "REF_UNKNOWN", "%s is not defined in opportunity-tree.md" % item)
            for item in listval(fields, "depends_on"):
                if re.match(r"^STORY-\d{2,}$", item) and item not in story_ids:
                    report.warn(doc.display, line_of(fields, "depends_on"), "REF_UNKNOWN", "%s has no file under stories/" % item)
    item_docs.extend(folder_docs)

    # citations: tree, experiments, stories (the dossier's ran in check_dossier)
    if evidence is not None:
        for doc in item_docs:
            if doc.lines:
                check_citations(doc, evidence, report, folder)

    # iterations
    selected = iter_names
    if only_iteration:
        selected = [n for n in iter_names if n == only_iteration]
        if not selected:
            report.error(disp("iterations/" + only_iteration), 1, "FILE_MISSING", "iteration folder %s not found" % only_iteration)
    statuses = {}
    for name in selected:
        statuses[name] = validate_iteration(folder, base, name, reg, report, evidence, iter_names)
    if dossier is not None and dossier.fields is not None:
        current = scalar(dossier.fields, "iteration")
        status = statuses.get(current) if current in statuses else manifest_status(folder, current)[0] if current in iter_names else None
        check_recommendation(dossier, report, final_iteration=status in FINAL_ITER_STATUSES)

    # lock: at most one iteration in-progress or interrupted (all iterations, even with --iteration)
    open_iters = []
    for name in iter_names:
        status, line = manifest_status(folder, name)
        if status in OPEN_ITER_STATUSES:
            open_iters.append((name, status, line))
    if len(open_iters) > 1:
        names = ", ".join("%s (%s)" % (n, st) for n, st, _l in open_iters)
        for name, _status, line in open_iters:
            report.error(disp("iterations/%s/%s.md" % (name, name)), line, "ITER_CONCURRENT",
                         "more than one non-final iteration: %s; finish or close all but one" % names)

    # provisional IDs anywhere outside iterations/*/staging/, also inside HTML comments
    agent_re = provisional_agent_re(reg)
    for dirpath, dirnames, filenames in os.walk(folder):
        rel_dir = os.path.relpath(dirpath, folder).replace("\\", "/")
        parts = [] if rel_dir == "." else rel_dir.split("/")
        if len(parts) >= 3 and parts[0] == "iterations" and parts[2] == "staging":
            dirnames[:] = []
            continue
        dirnames.sort()
        for name in sorted(filenames):
            if not name.endswith(".md"):
                continue
            rel = "/".join(parts + [name])
            check_provisional(os.path.join(dirpath, name), disp(rel), report, agent_re)


def check_outcome(doc, report):
    """outcome pairs with the experiment status: a verdict only when concluded, not-run never when concluded."""
    fields = doc.fields
    status = scalar(fields, "status")
    outcome = scalar(fields, "outcome")
    if outcome in ("supported", "contradicted", "inconclusive") and status != "concluded":
        report.error(doc.display, line_of(fields, "outcome"), "EXP_OUTCOME", "outcome %s requires status: concluded" % outcome)
    if status == "concluded" and outcome == "not-run":
        report.error(doc.display, line_of(fields, "outcome"), "EXP_OUTCOME", "a concluded experiment has outcome supported, contradicted or inconclusive, not not-run")
    if status == "concluded" and outcome is None:
        report.warn(doc.display, line_of(fields, "status"), "EXP_OUTCOME", "concluded experiment without outcome (supported, contradicted or inconclusive)")
    if status == "concluded" and not scalar(fields, "result"):
        report.warn(doc.display, line_of(fields, "status"), "EXP_OUTCOME", "concluded experiment without result")


def validate_iteration(folder, base, name, reg, report, evidence=None, iter_names=()):
    rel_dir = "iterations/" + name
    abs_dir = os.path.join(folder, "iterations", name)

    def disp(rel):
        return "%s/%s/%s" % (base, rel_dir, rel)

    manifest_rel = name + ".md"
    manifest = None
    if os.path.isfile(os.path.join(abs_dir, manifest_rel)):
        manifest = load_doc(os.path.join(abs_dir, manifest_rel), disp(manifest_rel), "iteration", reg, report)
    else:
        report.error(disp(manifest_rel), 1, "FILE_MISSING", "iteration manifest %s is missing" % manifest_rel)

    intake_path = os.path.join(abs_dir, "intake.md")
    if os.path.isfile(intake_path):
        intake = load_doc(intake_path, disp("intake.md"), "intake", reg, report)
        ident = scalar(intake.fields, "id")
        if ident is not None and ident != "INTAKE-" + name:
            report.error(intake.display, line_of(intake.fields, "id"), "ID_MISMATCH", "id must be INTAKE-%s" % name)
    else:
        report.error(disp("intake.md"), 1, "FILE_MISSING", "intake.md is missing")

    staging = {}
    staging_dir = os.path.join(abs_dir, "staging")
    for fname in list_md(staging_dir):
        doc = load_doc(os.path.join(staging_dir, fname), disp("staging/" + fname), "staging", reg, report)
        agent_key = fname[:-3]
        staging[agent_key] = doc
        if doc.fields is None:
            continue
        if agent_key not in reg["enums"]["agent_key"]:
            report.warn(doc.display, 1, "ID_FORMAT", "file name '%s' is not an agent key" % fname)
        ident = scalar(doc.fields, "id")
        if ident is not None and ident != "STG-%s-%s" % (name, agent_key):
            report.error(doc.display, line_of(doc.fields, "id"), "ID_MISMATCH", "id must be STG-%s-%s" % (name, agent_key))
        agent = scalar(doc.fields, "agent")
        if agent is not None and agent != agent_key:
            report.error(doc.display, line_of(doc.fields, "agent"), "ID_MISMATCH", "agent '%s' differs from file name %s" % (agent, fname))
        iteration = scalar(doc.fields, "iteration")
        if iteration is not None and iteration != name:
            report.error(doc.display, line_of(doc.fields, "iteration"), "ID_MISMATCH", "iteration '%s' differs from folder %s" % (iteration, name))

    frozen_rel = "dossier-%s.md" % name
    frozen_exists = os.path.isfile(os.path.join(abs_dir, frozen_rel))
    if frozen_exists:
        frozen = load_doc(os.path.join(abs_dir, frozen_rel), disp(frozen_rel), "dossier", reg, report)
        check_dossier(frozen, evidence, folder, iter_names, report, frozen_name=name)
        check_recommendation(frozen, report, final_iteration=True)

    if manifest is None or manifest.fields is None:
        return None
    fields = manifest.fields
    path = manifest.display
    ident = scalar(fields, "id")
    if ident is not None and ident != name:
        report.error(path, line_of(fields, "id"), "ID_MISMATCH", "id '%s' differs from folder %s" % (ident, name))
    status = scalar(fields, "status")
    mode = scalar(fields, "mode")

    # lock fields
    heartbeat = scalar(fields, "heartbeat")
    if heartbeat is not None and heartbeat.strip():
        match = HEARTBEAT_RE.match(heartbeat)
        if not match or not is_date(match.group(1)):
            report.error(path, line_of(fields, "heartbeat"), "FM_VALUE",
                         "heartbeat: must be an ISO date-time with zone, e.g. 2026-03-10T09:14:00Z, got '%s'" % heartbeat)
    if status == "in-progress":
        for key in ("run_id", "heartbeat"):
            value = scalar(fields, key)
            if value is None or not value.strip() or value == "unknown":
                report.error(path, line_of(fields, "status"), "ITER_LOCK", "status in-progress requires %s (the lock of the running run)" % key)

    # agents
    agents = reg["enums"]["agent_key"]
    agent_lists = ("agents_completed", "agents_failed", "agents_unavailable")
    for key in ("agents_planned",) + agent_lists:
        for item in listval(fields, key):
            if item not in agents:
                report.error(path, line_of(fields, key), "ITER_AGENT", "%s: '%s' is not an agent key" % (key, item))
    placed = {}
    for key in agent_lists:
        for item in listval(fields, key):
            if item not in agents:
                continue
            if item in placed and placed[item] != key:
                report.error(path, line_of(fields, key), "ITER_AGENT", "%s is in both %s and %s" % (item, placed[item], key))
            else:
                placed[item] = key
    planned = [a for a in listval(fields, "agents_planned") if a in agents]
    if status in FINAL_ITER_STATUSES:
        for item in planned:
            if item not in placed:
                report.error(path, line_of(fields, "agents_planned"), "ITER_AGENT",
                             "%s is planned but in none of agents_completed, agents_failed, agents_unavailable" % item)
        for item, key in placed.items():
            if item not in planned:
                report.error(path, line_of(fields, key), "ITER_AGENT", "%s: %s is not in agents_planned" % (key, item))

    # gates
    gates = reg["gates"]
    gate_lists = ("gates_passed", "gates_failed", "gates_waived")
    seen = {}
    for key in gate_lists:
        for item in listval(fields, key):
            if item not in gates:
                report.error(path, line_of(fields, key), "ITER_GATE", "%s: '%s' is not a quality gate" % (key, item))
            elif item in seen and seen[item] != key:
                report.warn(path, line_of(fields, key), "ITER_GATE", "%s is in both %s and %s" % (item, seen[item], key))
            else:
                seen[item] = key
    for item in listval(fields, "gates_waived"):
        if item in reg.get("non_waivable_gates", []):
            report.error(path, line_of(fields, "gates_waived"), "ITER_WAIVER", "%s is never waivable; record it in gates_failed" % item)
        elif item in reg.get("quick_waivable_gates", []) and mode != "quick":
            report.error(path, line_of(fields, "gates_waived"), "ITER_WAIVER",
                         "%s is waivable only in mode quick (this iteration: %s); record it in gates_failed" % (item, mode))
    problems = []
    for key in ("gates_failed", "gates_waived", "agents_failed", "agents_unavailable"):
        if listval(fields, key):
            problems.append("%s not empty" % key)
    missing_gates = [g for g in gates if g not in listval(fields, "gates_passed")]
    if missing_gates:
        problems.append("gates not passed: %s" % ", ".join(missing_gates))
    if status == "completed" and problems:
        report.error(path, line_of(fields, "status"), "ITER_STATUS",
                     "status completed requires all gates passed and no failed, waived or unavailable items (%s); use completed-with-limitations" % "; ".join(problems))
    if status == "completed-with-limitations" and not problems:
        report.warn(path, line_of(fields, "status"), "ITER_STATUS", "nothing limits this iteration; status could be completed")
    if status in FINAL_ITER_STATUSES:
        if not frozen_exists:
            report.error(disp(frozen_rel), 1, "ITER_FROZEN", "%s iteration needs the frozen copy %s" % (status, frozen_rel))
        if scalar(fields, "completed") == "none":
            report.warn(path, line_of(fields, "completed"), "ITER_STATUS", "final status but completed: none")

    # staging files against the agent lists
    current_step = scalar(fields, "current_step")
    step = int(current_step) if current_step and current_step.isdigit() else 0
    for agent in listval(fields, "agents_completed"):
        if agent not in agents:
            continue
        if agent == "review" and step < 10:
            continue
        doc = staging.get(agent)
        if doc is None:
            report.error(disp("staging/%s.md" % agent), 1, "STAGING_MISSING", "agents_completed lists %s but its staging file is missing" % agent)
        elif doc.fields is not None and scalar(doc.fields, "status") != "complete":
            report.error(doc.display, line_of(doc.fields, "status"), "STAGING_STATUS", "agents_completed lists %s but its staging status is not complete" % agent)
    failed = listval(fields, "agents_failed")
    for agent in failed:
        doc = staging.get(agent)
        if doc is not None and doc.fields is not None and scalar(doc.fields, "status") != "failed":
            report.error(doc.display, line_of(doc.fields, "status"), "STAGING_STATUS",
                         "agents_failed lists %s but its staging status is %s, not failed" % (agent, scalar(doc.fields, "status")))
    if status in FINAL_ITER_STATUSES:
        for agent, doc in sorted(staging.items()):
            if doc.fields is not None and scalar(doc.fields, "status") == "failed" and agent not in failed:
                report.error(doc.display, line_of(doc.fields, "status"), "STAGING_STATUS",
                             "staging status failed but %s is not in agents_failed of the closed iteration" % agent)
    return status



# --------------------------------------------------------------------------- self-check


SCHEMA_SECTIONS = ("Fields", "Status lifecycle", "Validation", "Example")


def parse_table(lines, heading):
    """Return (header_line_no, rows) of the first table under '## heading'; rows are (lineno, cells)."""
    inside = False
    header = None
    rows = []
    for idx, line in enumerate(lines):
        if line.startswith("## "):
            if inside and header is not None:
                break
            inside = line[3:].strip() == heading
            continue
        if not inside:
            continue
        if line.startswith("|"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if header is None:
                header = (idx + 1, cells)
                continue
            if all(re.match(r"^:?-+:?$", c) for c in cells if c):
                continue
            rows.append((idx + 1, cells))
        elif header is not None and line.strip():
            break
    return header, rows


def self_check(reg, report):
    schemas_dir = os.path.join(SKILL_ROOT, "schemas")
    templates_dir = os.path.join(SKILL_ROOT, "templates")
    if not os.path.isfile(os.path.join(schemas_dir, "README.md")):
        report.error("schemas/README.md", 1, "SELF_MISSING", "schemas/README.md is missing")
    for type_name, spec in reg["types"].items():
        rel = "schemas/%s.md" % type_name
        path = os.path.join(SKILL_ROOT, rel)
        if not os.path.isfile(path):
            report.error(rel, 1, "SELF_MISSING", "schema document for type %s is missing" % type_name)
            continue
        lines = read_lines(path)
        headings = [l[3:].strip() for l in lines if l.startswith("## ")]
        for section in SCHEMA_SECTIONS:
            if section not in headings:
                report.error(rel, 1, "SELF_SECTION", "section '## %s' missing" % section)
        header, rows = parse_table(lines, "Fields")
        if header is None:
            report.error(rel, 1, "SELF_FIELDS", "no table under ## Fields")
        else:
            if header[1] != ["Field", "Type", "Required", "Meaning"]:
                report.error(rel, header[0], "SELF_FIELDS", "Fields table columns must be Field | Type | Required | Meaning")
            expected = {}
            for key, ftype in spec["required"].items():
                expected[key] = (ftype, "yes")
            for key, ftype in spec.get("optional", {}).items():
                expected[key] = (ftype, "no")
            documented = {}
            for lineno, cells in rows:
                if len(cells) < 4:
                    report.error(rel, lineno, "SELF_FIELDS", "Fields row needs 4 cells")
                    continue
                field, ftype, req = cells[0], cells[1], cells[2].lower()
                if field in documented:
                    report.error(rel, lineno, "SELF_FIELDS", "field '%s' listed twice" % field)
                    continue
                documented[field] = lineno
                if field not in expected:
                    report.error(rel, lineno, "SELF_FIELDS", "field '%s' is not in registry type %s" % (field, type_name))
                    continue
                if ftype != expected[field][0]:
                    report.error(rel, lineno, "SELF_FIELDS", "field '%s' type '%s', registry says '%s'" % (field, ftype, expected[field][0]))
                if req != expected[field][1]:
                    report.error(rel, lineno, "SELF_FIELDS", "field '%s' Required '%s', registry says '%s'" % (field, cells[2], expected[field][1]))
            for field in expected:
                if field not in documented:
                    report.error(rel, header[0], "SELF_FIELDS", "registry field '%s' missing from Fields table" % field)
        lifecycle = []
        inside = False
        for line in lines:
            if line.startswith("## "):
                inside = line[3:].strip() == "Status lifecycle"
                continue
            if inside:
                lifecycle.append(line)
        lifecycle_text = "\n".join(lifecycle)
        for status in spec.get("status", []):
            if "`%s`" % status not in lifecycle_text:
                report.error(rel, 1, "SELF_STATUS", "status '%s' not described under ## Status lifecycle" % status)
        check_example(lines, rel, type_name, reg, report)
        if type_name == "evidence-register":
            header, rows = parse_table(lines, "Evidence block fields")
            if header is None:
                report.error(rel, 1, "SELF_FIELDS", "no table under ## Evidence block fields")
            else:
                names = {}
                for lineno, cells in rows:
                    if len(cells) < 4:
                        continue
                    names[cells[0]] = lineno
                    if cells[0] not in reg["evidence_block"]["required"]:
                        report.error(rel, lineno, "SELF_FIELDS", "block field '%s' is not in registry evidence_block" % cells[0])
                    elif cells[2].lower() != "yes":
                        report.error(rel, lineno, "SELF_FIELDS", "block field '%s' is required in the registry" % cells[0])
                for key in reg["evidence_block"]["required"]:
                    if key not in names:
                        report.error(rel, header[0], "SELF_FIELDS", "block field '%s' missing from Evidence block fields" % key)

    gates = reg.get("gates", [])
    for key in ("non_waivable_gates", "quick_waivable_gates"):
        for gate in reg.get(key, []):
            if gate not in gates:
                report.error("schemas/registry.json", 1, "SELF_REGISTRY", "%s: '%s' is not in gates" % (key, gate))
    for gate in set(reg.get("non_waivable_gates", [])) & set(reg.get("quick_waivable_gates", [])):
        report.error("schemas/registry.json", 1, "SELF_REGISTRY", "%s is both non-waivable and quick-waivable" % gate)
    check_codes_documented(report)

    mapped = {}
    for name in list_md(templates_dir):
        if name == "README.md":
            continue
        rel = "templates/" + name
        lines = read_lines(os.path.join(templates_dir, name))
        if not lines or lines[0].strip() != "---":
            continue  # no frontmatter (writeback-summary.md)
        fields, _body, errors = parse_frontmatter(lines)
        for lineno, msg in errors:
            report.error(rel, lineno, "SELF_TEMPLATE", msg)
        if fields is None:
            continue
        type_name = scalar(fields, "type")
        if type_name not in reg["types"]:
            report.error(rel, line_of(fields, "type"), "SELF_TEMPLATE", "type '%s' is not a registry type" % type_name)
            continue
        if type_name in mapped:
            report.error(rel, line_of(fields, "type"), "SELF_TEMPLATE", "type %s also used by %s" % (type_name, mapped[type_name]))
        mapped[type_name] = rel
        check_fields(fields, type_name, reg, rel, report, unknown_level="ERROR", check_values=False)
    for type_name in reg["types"]:
        if type_name not in mapped:
            report.error("templates/README.md", 1, "SELF_TEMPLATE", "no template with type %s" % type_name)


def validator_codes():
    """Every finding code this script can emit, read from its own source."""
    with open(os.path.abspath(__file__), "r", encoding="utf-8") as handle:
        source = handle.read()
    codes = set(re.findall(r'"([A-Z][A-Z_]{3,})"', source))
    return sorted(c for c in codes if c not in NOT_CODES)


# Upper-case string literals in this script that are not finding codes.
NOT_CODES = ("ERROR", "WARN")


def check_codes_documented(report):
    """Every code appears in the ## Validation codes table of schemas/README.md."""
    rel = "schemas/README.md"
    path = os.path.join(SKILL_ROOT, rel)
    if not os.path.isfile(path):
        return
    header, rows = parse_table(read_lines(path), "Validation codes")
    if header is None:
        report.error(rel, 1, "SELF_CODES", "no table under ## Validation codes")
        return
    documented = set(cells[0].strip("`") for _n, cells in rows if cells)
    for code in validator_codes():
        if code not in documented:
            report.error(rel, header[0], "SELF_CODES", "validator code %s missing from ## Validation codes" % code)
    for code in sorted(documented - set(validator_codes())):
        report.error(rel, header[0], "SELF_CODES", "code %s in ## Validation codes is not emitted by the validator" % code)


def check_example(lines, rel, type_name, reg, report):
    inside = False
    block = None
    start = 0
    for idx, line in enumerate(lines):
        if line.startswith("## "):
            if inside:
                break
            inside = line[3:].strip() == "Example"
            continue
        if not inside:
            continue
        if block is None and line.lstrip().startswith("```"):
            block = []
            start = idx + 1
            continue
        if block is not None:
            if line.lstrip().startswith("```"):
                break
            block.append(line)
    if not block:
        report.error(rel, 1, "SELF_EXAMPLE", "no fenced frontmatter example under ## Example")
        return
    fields, _body, errors = parse_frontmatter(block)
    for lineno, msg in errors:
        report.error(rel, start + lineno, "SELF_EXAMPLE", msg)
    if fields is None:
        return
    sub = Report()
    check_fields(fields, type_name, reg, rel, sub, unknown_level="ERROR")
    for _path, lineno, level, code, message in sub.items:
        report.add(rel, start + lineno if lineno > 1 else start + 1, level, "SELF_EXAMPLE", "%s %s" % (code, message))


# --------------------------------------------------------------------------- main


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="backslashreplace")
    parser = argparse.ArgumentParser(description="Validate a feature-discovery-research item folder.")
    parser.add_argument("folder", nargs="?", help="item folder, e.g. docs/research/feature-research/tb-142-offline-mode")
    parser.add_argument("--iteration", help="limit iteration checks to ITER-NN")
    parser.add_argument("--self-check", action="store_true", help="compare registry.json with schemas/*.md and templates/*.md")
    args = parser.parse_args(argv)
    try:
        with open(REGISTRY_PATH, "r", encoding="utf-8-sig") as handle:
            reg = json.load(handle)
    except (OSError, ValueError) as exc:
        sys.stderr.write("cannot read registry %s: %s\n" % (REGISTRY_PATH, exc))
        return 2
    report = Report()
    if args.self_check:
        if args.folder or args.iteration:
            parser.print_usage(sys.stderr)
            sys.stderr.write("--self-check takes no folder\n")
            return 2
        self_check(reg, report)
    else:
        if not args.folder:
            parser.print_usage(sys.stderr)
            return 2
        if args.iteration and not ITER_RE.match(args.iteration):
            sys.stderr.write("--iteration must be ITER-NN\n")
            return 2
        if not os.path.isdir(args.folder):
            sys.stderr.write("item folder not found: %s\n" % args.folder)
            return 2
        validate_item(args.folder, args.iteration, reg, report)
    report.emit()
    return 1 if report.errors() else 0


if __name__ == "__main__":
    sys.exit(main())
