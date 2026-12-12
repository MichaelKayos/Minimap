"""Staging files, merge map and origin keys: parsing and the checks built on them.

Shared by validate-research.py (RES_REPO_ORIGIN, RUN_LEAD_CHANGE) and
staging-digest.py. Standard library only. Staging text is research material:
it is parsed, never interpreted.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import cpi_common as c

BLOCK_RE = re.compile(r"^###\s+([A-Z][A-Z0-9]*-[FE]\d{3})\b\s*(.*)$")
FIELD_RE = re.compile(r"^-\s+([a-z_]+):\s*(.*)$")
MERGE_RE = re.compile(r"^-\s+([A-Z][A-Z0-9]*-[FE]\d{3})\s+->\s+(.*)$")
TAG_RE = re.compile(r"^\[([a-z-]+)\]")
BLOCK_SECTIONS = ("## Findings", "## Evidence candidates", "## Follow-up")
TRACKING = re.compile(r"^(utm_.*|ref|source|fbclid|gclid|mc_cid|mc_eid)$")
KEEP_FRAGMENT = re.compile(r"^(comment|issuecomment|discussion_r|answer|r\d|post|reply|c\d)", re.I)
REPO_PATH_RE = re.compile(r"/(?:blob|tree|raw)/[^/]+/(.+)$")
COMMIT_RE = re.compile(r"(@[0-9a-f]{7,40}\b|#L\d+.*$)", re.I)
REPO_SOURCE_TYPES = ("source-code", "internal-doc")


# ---------------------------------------------------------------- origin keys

def canonical_origin(key: str) -> str:
    """origin_key canonicalised per evidence-policy §5, so equal origins compare equal."""
    key = (key or "").strip().strip('"')
    if re.match(r"^https?://", key, re.I):
        parts = urlsplit(key)
        host = (parts.hostname or "").lower()
        if host.startswith("www."):
            host = host[4:]
        if parts.port and parts.port not in (80, 443):
            host = "%s:%d" % (host, parts.port)
        query = urlencode([(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if not TRACKING.match(k)])
        fragment = parts.fragment if KEEP_FRAGMENT.match(parts.fragment or "") else ""
        path = parts.path.rstrip("/")
        return urlunsplit(("https", host, path, query, fragment))
    if key.startswith("repo:"):
        return "repo:" + COMMIT_RE.sub("", key[5:]).strip("/")
    return key


def repo_urls(notes) -> List[str]:
    """Canonical URLs of the own repository, from every baseline's `repository`."""
    out = []
    for note in notes:
        if note.type == "product-baseline":
            repo = note.get("repository")
            if isinstance(repo, str) and re.match(r"^https?://", repo):
                url = canonical_origin(re.sub(r"\.git$", "", repo))
                if url not in out:
                    out.append(url)
    return out


def repo_key_for(url: str, repos: List[str]) -> Optional[str]:
    """`repo:<path>` for a URL of a file or folder in the own repository, else None."""
    canon = canonical_origin(url)
    for repo in repos:
        if canon.startswith(repo + "/"):
            m = REPO_PATH_RE.search(canon[len(repo):])
            if m:  # a file or folder; issues, pull requests and releases are not repository files
                return "repo:" + m.group(1)
    return None


# ---------------------------------------------------------------- staging files

def parse_staging(path: Path) -> Dict[str, object]:
    """Findings and evidence candidates of one staging file, keyed by provisional ID."""
    text = c.read_text(path)
    note = c.Note(path)
    findings: Dict[str, dict] = {}
    evidence: Dict[str, dict] = {}
    section, current = None, None
    lines = text.split("\n")
    body_start = note.fm.body_start if note.fm else 1
    fence = False
    for n, line in enumerate(lines, 1):
        if n < body_start:
            continue
        if line.lstrip().startswith("```"):
            fence = not fence
            continue
        if fence:
            continue
        if line.startswith("## "):
            section = line.strip() if line.strip().startswith(BLOCK_SECTIONS) else None
            current = None
            continue
        if section is None:
            continue
        m = BLOCK_RE.match(line)
        if m:
            pid = m.group(1)
            current = {"id": pid, "title": m.group(2).strip(), "line": n, "agent": note.get("agent", "")}
            (findings if "-F" in pid else evidence)[pid] = current
            continue
        if line.startswith("### "):
            current = None
            continue
        f = FIELD_RE.match(line)
        if current is not None and f and not current.get(f.group(1)):
            current[f.group(1)] = f.group(2).strip()
    for item in findings.values():
        tag = TAG_RE.match(item.get("statement", ""))
        item["tag"] = tag.group(1) if tag else ""
        item["evidence_ids"] = [x.strip() for x in re.split(r"[,;]", item.get("evidence", "")) if x.strip() and x.strip() != "none"]
    return {"agent": note.get("agent", ""), "status": note.get("status", ""), "path": path,
            "findings": findings, "evidence": evidence}


def staging_files(kb: Path, run: str) -> List[Path]:
    folder = Path(kb) / "runs" / run / "staging"
    return sorted(folder.glob("STG-*.md")) if folder.is_dir() else []


def merge_map(manifest) -> Dict[str, Tuple[dict, int]]:
    """Merge-map lines of a manifest: provisional ID -> (segments, line)."""
    out: Dict[str, Tuple[dict, int]] = {}
    inside = False
    for n, line in enumerate(manifest.text.split("\n"), 1):
        if line.startswith("## "):
            inside = line.strip() == "## Merge map"
            continue
        if not inside:
            continue
        m = MERGE_RE.match(line.strip())
        if not m:
            continue
        segs = [s.strip() for s in m.group(2).split(" | ")]
        entry = {"target": segs[0], "lead": []}
        for seg in segs[1:]:
            if seg.startswith("lead:"):
                entry["lead"].append(seg[5:].strip())
            elif " " in seg:
                k, v = seg.split(" ", 1)
                entry.setdefault(k, v.strip())
        out[m.group(1)] = (entry, n)
    return out


# ---------------------------------------------------------------- checks

def check_repo_origins(notes) -> List[c.Issue]:
    """RES_REPO_ORIGIN: files of the own repository are keyed repo:<path>, without commit."""
    repos = repo_urls(notes)
    issues = []
    for ev in notes:
        if ev.type != "evidence":
            continue
        key = ev.get("origin_key")
        if not isinstance(key, str) or key == "unknown":
            continue
        url = ev.get("source_url") if isinstance(ev.get("source_url"), str) else ""
        stype = ev.get("source_type")
        line = ev.line("origin_key")
        if key.startswith("repo:"):
            if COMMIT_RE.search(key[5:]):
                issues.append(c.Issue(ev.display, line, "WARN", "RES_REPO_ORIGIN",
                                      "origin_key %s names a commit or lines; use %s and put the commit in observed"
                                      % (key, canonical_origin(key))))
            continue
        suggested = repo_key_for(url, repos) if url else None
        if suggested is not None:
            issues.append(c.Issue(ev.display, line, "WARN", "RES_REPO_ORIGIN",
                                  "source_url is a file of the own repository; key it %s, not %s" % (suggested, key)))
        elif key.startswith("observation:product:") and stype in REPO_SOURCE_TYPES:
            issues.append(c.Issue(ev.display, line, "WARN", "RES_REPO_ORIGIN",
                                  "source_type %s is a repository file; key it repo:<path>, not %s" % (stype, key)))
    return issues


def check_lead_changes(kb: Path, run: str, manifest) -> List[c.Issue]:
    """RUN_LEAD_CHANGE: a merge-map value differing from the staging value carries `lead: ..., cause: ...`."""
    staged: Dict[str, dict] = {}
    for path in staging_files(kb, run):
        staged.update(parse_staging(path)["findings"])
    issues = []
    for pid, (entry, line) in sorted(merge_map(manifest).items()):
        for change in entry["lead"]:
            if "cause:" not in change:
                issues.append(c.Issue(manifest.display, line, "WARN", "RUN_LEAD_CHANGE",
                                      "%s: lead change '%s' names no cause; write 'lead: <field> <old> -> <new>, cause: <reason>'"
                                      % (pid, change)))
        if entry["target"].startswith("dropped") or pid not in staged or entry["lead"]:
            continue
        for field in ("confidence", "kind"):
            old, new = staged[pid].get(field, ""), entry.get(field, "")
            if old and new and old.split()[0] != new.split()[0]:
                issues.append(c.Issue(manifest.display, line, "WARN", "RUN_LEAD_CHANGE",
                                      "%s: %s is %s in staging but %s in the merge map; record "
                                      "'| lead: %s %s -> %s, cause: <reason>'" % (pid, field, old, new, field, old, new)))
    return issues
