#!/usr/bin/env python3
"""Render one research run and the knowledge base it leaves as a single HTML file.

Usage:
  python scripts/build-html-report.py <kb> --run <RUN> [--lang en|de] [--product NAME] [--out FILE]

Writes <kb>/html/<RUN>.html (or --out): one self-contained file that loads
nothing from the network (fonts embedded from scripts/fonts/), readable offline
and printable. It is set like a printed timetable book: important notices
first (the decisions awaiting the product owner, each with its route through
recommendation, gap and evidence), then numbered tables for recommendations,
gaps, opportunities, users, competition, market, evidence, quality and the
run's reports, and a register of every entry. Every entity note is included as
a detail sheet; wikilinks become in-page links, so any ID can be followed.

All note text is escaped: content quoted from external sources stays inert, and
passages marked [embedded-instructions] are shown as quoted data. Links leave
the page only for http(s) URLs. A small inline script adds search, filters,
sorting and the active table in the tab rail; without it the page stays
complete. Status is always written as a word beside its mark.

--lang sets the interface language (default: en); pass the configured
output.reports_language. --product defaults to the last path segment of the
baseline's repository.

Exit 0 ok, 1 run manifest missing, 2 usage error, 3 internal error.
"""

from __future__ import annotations

import argparse
import base64
import html
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import cpi_common as c  # noqa: E402

FONTS = Path(__file__).resolve().parent / "fonts"
esc = html.escape

# ---------------------------------------------------------------- vocabulary

LABELS = {
    "en": {
        "notices": "Important notices", "recommendations": "Recommendations", "gaps": "Gaps",
        "opportunities": "Opportunities", "users": "Users", "competition": "Competition", "market": "Market",
        "evidence": "Evidence", "quality": "Quality", "reports": "Reports", "register": "Register",
        "research": "Product research", "run": "Run", "mode": "Mode", "status": "Status", "gates": "Gates",
        "execution": "Execution", "baseline": "Baseline", "completed": "Completed",
        "decide": "Decisions for the product owner",
        "decide_note": "Proposed by the research; nothing here is decided.",
        "findings": "Key findings", "summary": "Full executive summary",
        "key": "Key to symbols", "timetable": "Priority timetable", "proposal": "Proposals for product-owner review, not approved requirements.",
        "backlog": "Backlog proposals", "problems": "User problems", "requests": "Feature requests", "segments": "Segments",
        "competitors": "Competitors", "matrix": "Capability matrix", "product": "Product",
        "none": "None recorded.", "close": "Close", "search": "Filter this table", "all": "All",
        "jump": "Go to ID", "route": "Route", "linked": "Linked from", "missing": "not in this report",
        "embedded": "Text addressed to AI agents, quoted as data. It was not followed.",
        "appendix": "Appendix: decisions and recommendations", "page": "page",
        "glance": "At a glance", "v_prio": "Gaps and opportunities by priority", "v_caps": "Capabilities: product and competitors",
        "v_sev": "User problems by severity", "v_ev": "Evidence base", "v_gaps": "Gaps", "v_opps": "Opportunities",
        "v_cap_full": "available", "v_cap_half": "partial or in progress", "v_cap_open": "planned", "v_cap_no": "missing or n/a",
        "v_cap_unknown": "unknown", "v_conf": "Confidence of the evidence", "v_open": "Open table",
        "v_lede": ["Decisions open", "Gaps and opportunities at competitive necessity or above", "Capabilities released in the product", "Evidence notes"], "v_of": "of",
        "colophon": "Set from the knowledge base by build-html-report.py. Every statement carries a source or is marked unknown.",
        "entries": "entries", "touched": "touched in this run", "limitations": "Limitations", "sheet": "Detail",
        "id": "No.", "title": "Title", "class": "Priority", "attr": "Attractiveness", "conf": "Confidence",
        "sev": "Severity", "align": "Alignment", "delta": "Delta", "kind": "Kind", "freq": "Frequency",
        "sources": "Sources", "count": "Requests", "fit": "Fit", "cat": "Category", "lic": "Licence",
        "dur": "Durability", "stype": "Signal type", "srctype": "Source type", "evclass": "Class",
        "published": "Published", "domain": "Domain", "addresses": "Addresses", "source": "Source",
        "passed": "passed", "waived": "waived", "failedg": "failed", "of": "of",
        "k_full": "confirmed, high confidence, available", "k_half": "partial, medium confidence",
        "k_open": "open, low confidence, planned", "k_unknown": "unknown, not backed by evidence",
        "k_no": "not available, missing, rejected", "k_dec": "awaits a decision", "k_prop": "proposal, not approved",
    },
    "de": {
        "notices": "Wichtige Hinweise", "recommendations": "Empfehlungen", "gaps": "Gaps",
        "opportunities": "Chancen", "users": "Nutzer", "competition": "Wettbewerb", "market": "Markt",
        "evidence": "Evidenz", "quality": "Qualität", "reports": "Berichte", "register": "Register",
        "research": "Produktforschung", "run": "Lauf", "mode": "Modus", "status": "Status", "gates": "Gates",
        "execution": "Ausführung", "baseline": "Baseline", "completed": "Abgeschlossen",
        "decide": "Entscheidungen für den Product Owner",
        "decide_note": "Von der Recherche vorgeschlagen; hier ist nichts entschieden.",
        "findings": "Kernbefunde", "summary": "Ganze Management-Zusammenfassung",
        "key": "Zeichenerklärung", "timetable": "Fahrplan der Prioritäten", "proposal": "Vorschläge zur Prüfung durch den Product Owner, keine freigegebenen Anforderungen.",
        "backlog": "Backlog-Vorschläge", "problems": "Nutzerprobleme", "requests": "Wünsche", "segments": "Segmente",
        "competitors": "Wettbewerber", "matrix": "Fähigkeitsmatrix", "product": "Produkt",
        "none": "Nichts erfasst.", "close": "Schließen", "search": "Tabelle filtern", "all": "Alle",
        "jump": "Zu ID springen", "route": "Strecke", "linked": "Verlinkt von", "missing": "nicht in diesem Bericht",
        "embedded": "An KI-Agenten gerichteter Text, als Daten zitiert. Er wurde nicht befolgt.",
        "appendix": "Anhang: Entscheidungen und Empfehlungen", "page": "Seite",
        "glance": "Auf einen Blick", "v_prio": "Gaps und Chancen nach Priorität", "v_caps": "Fähigkeiten: Produkt und Wettbewerb",
        "v_sev": "Nutzerprobleme nach Schwere", "v_ev": "Belegbasis", "v_gaps": "Gaps", "v_opps": "Chancen",
        "v_cap_full": "verfügbar", "v_cap_half": "teilweise oder in Arbeit", "v_cap_open": "geplant", "v_cap_no": "fehlt oder entfällt",
        "v_cap_unknown": "unbekannt", "v_conf": "Konfidenz der Belege", "v_open": "Tabelle öffnen",
        "v_lede": ["Offene Entscheidungen", "Gaps und Chancen ab wettbewerbsnotwendig", "Im Produkt veröffentlichte Fähigkeiten", "Evidenznotizen"], "v_of": "von",
        "colophon": "Aus der Wissensbasis gesetzt mit build-html-report.py. Jede Aussage hat eine Quelle oder ist als unbekannt markiert.",
        "entries": "Einträge", "touched": "in diesem Lauf berührt", "limitations": "Einschränkungen", "sheet": "Eintrag",
        "id": "Nr.", "title": "Titel", "class": "Priorität", "attr": "Attraktivität", "conf": "Konfidenz",
        "sev": "Schwere", "align": "Ausrichtung", "delta": "Delta", "kind": "Art", "freq": "Häufigkeit",
        "sources": "Quellen", "count": "Anfragen", "fit": "Passung", "cat": "Kategorie", "lic": "Lizenz",
        "dur": "Dauerhaftigkeit", "stype": "Signaltyp", "srctype": "Quellentyp", "evclass": "Klasse",
        "published": "Veröffentlicht", "domain": "Bereich", "addresses": "Adressiert", "source": "Quelle",
        "passed": "bestanden", "waived": "ausgesetzt", "failedg": "nicht bestanden", "of": "von",
        "k_full": "belegt, hohe Konfidenz, verfügbar", "k_half": "teilweise, mittlere Konfidenz",
        "k_open": "offen, niedrige Konfidenz, geplant", "k_unknown": "unbekannt, nicht belegt",
        "k_no": "nicht verfügbar, fehlt, abgelehnt", "k_dec": "wartet auf Entscheidung", "k_prop": "Vorschlag, nicht freigegeben",
    },
}

TYPES = {
    "en": {"competitor": "Competitor", "capability": "Capability", "user-problem": "User problem",
           "feature-request": "Feature request", "gap": "Gap", "opportunity": "Opportunity",
           "market-signal": "Market signal", "evidence": "Evidence", "segment": "Segment",
           "recommendation": "Recommendation", "backlog-candidate": "Backlog candidate", "decision": "Decision",
           "product-baseline": "Product baseline", "research-run": "Research run", "report": "Report"},
    "de": {"competitor": "Wettbewerber", "capability": "Fähigkeit", "user-problem": "Nutzerproblem",
           "feature-request": "Wunsch", "gap": "Gap", "opportunity": "Chance",
           "market-signal": "Marktsignal", "evidence": "Evidenz", "segment": "Segment",
           "recommendation": "Empfehlung", "backlog-candidate": "Backlog-Kandidat", "decision": "Entscheidung",
           "product-baseline": "Produkt-Baseline", "research-run": "Forschungslauf", "report": "Bericht"},
}

# Enum values as words in German; English shows the value with hyphens as spaces.
WORDS_DE = {
    "critical-gap": "kritischer Gap", "high-priority": "hohe Priorität", "competitive-necessity": "wettbewerbsnotwendig",
    "strategic-differentiator": "strategisches Merkmal", "needs-validation": "validieren", "monitor": "beobachten",
    "low-priority": "niedrige Priorität", "deferred": "zurückgestellt", "rejected": "abgelehnt", "unassessed": "nicht bewertet",
    "very-high": "sehr hoch", "high": "hoch", "medium": "mittel", "low": "niedrig", "unknown": "unbekannt",
    "critical": "kritisch", "available": "verfügbar", "partially-available": "teilweise", "planned": "geplant",
    "under-development": "in Arbeit", "not-available": "nicht verfügbar", "not-applicable": "entfällt",
    "released": "veröffentlicht", "missing": "fehlt", "hypothetical": "hypothetisch", "unverified": "ungeprüft",
    "completed": "abgeschlossen", "completed-with-limitations": "abgeschlossen mit Einschränkungen",
    "interrupted": "unterbrochen", "in-progress": "läuft", "proposed": "vorgeschlagen", "proposal": "Vorschlag",
    "decided": "entschieden", "discovery": "Erkundung", "delivery": "Umsetzung", "open": "offen", "new": "neu",
    "confirmed": "bestätigt", "candidate": "Kandidat", "hypothesized": "Hypothese", "validating": "in Prüfung",
    "identified": "erkannt", "active": "aktiv", "watch": "beobachten", "current": "aktuell", "stale": "veraltet",
    "emerging": "aufkommend", "established": "etabliert", "durable": "dauerhaft", "hype": "Hype", "unclear": "unklar",
    "strong": "stark", "partial": "teilweise", "weak": "schwach", "misaligned": "gegenläufig",
    "recurring": "wiederkehrend", "occasional": "gelegentlich", "isolated": "vereinzelt", "frequent": "häufig",
    "baseline": "Baseline", "incremental": "inkrementell", "focused": "fokussiert", "deep": "tief",
    "standard": "Standard", "light": "leicht", "parallel-subagents": "parallele Subagenten",
    "sequential-disclosed": "sequenziell (offengelegt)", "mixed": "gemischt", "final": "final", "draft": "Entwurf",
    "verified-fact": "geprüfter Fakt", "direct-user-statement": "Nutzeraussage", "repeated-signal": "wiederholtes Signal",
    "research-observation": "Beobachtung", "inference": "Schlussfolgerung", "hypothesis": "Hypothese",
    "first-party-docs": "Herstellerdoku", "release-notes": "Release Notes", "source-code": "Quellcode", "pricing-page": "Preisseite",
    "first-party-feedback": "eigenes Feedback", "independent-review": "unabhängiger Test", "community-discussion": "Community",
    "issue-tracker": "Issue-Tracker", "research-publication": "Studie", "market-analysis": "Marktanalyse",
    "social-media": "Social Media", "interview": "Interview", "survey": "Umfrage", "analytics": "Analytics",
    "internal-doc": "internes Dokument", "product-inspection": "Produktprüfung", "descriptive": "beschreibend",
    "marketing": "Marketing", "comparative": "vergleichend", "trend": "Trend", "technology": "Technologie",
    "regulation": "Regulierung", "expectation-shift": "Erwartungswandel", "competitor-move": "Wettbewerberschritt",
    "pricing-shift": "Preiswandel", "open-source": "Open Source", "source-available": "Source available",
    "commercial": "kommerziell", "freemium": "Freemium", "unchanged": "unverändert", "changed": "geändert",
    "strengthened": "gestärkt", "weakened": "geschwächt", "resolved": "gelöst", "reopened": "wieder offen",
    "requires-validation": "zu validieren", "retracted": "zurückgezogen", "superseded": "ersetzt", "unavailable": "nicht erreichbar",
}

FIELDS = {
    "de": {"status": "Status", "last_reviewed": "Zuletzt geprüft", "delta": "Delta", "confidence": "Konfidenz",
           "priority_class": "Priorität", "addresses": "Adressiert", "evidence": "Evidenz", "backlog_candidates": "Backlog-Kandidaten",
           "decision": "Entscheidung", "decisions": "Entscheidungen", "related": "Verwandt", "decided_by": "Entschieden von",
           "decided_on": "Entschieden am", "decision_source": "Quelle der Entscheidung", "recommendations": "Empfehlungen",
           "recommendation": "Empfehlung", "candidate_kind": "Art", "severity": "Schwere", "frequency": "Häufigkeit",
           "independent_sources": "Unabhängige Quellen", "segments": "Segmente", "problems": "Nutzerprobleme",
           "feature_requests": "Wünsche", "gaps": "Gaps", "opportunities": "Chancen", "competitors": "Wettbewerber",
           "capabilities": "Fähigkeiten", "market_signals": "Marktsignale", "attractiveness": "Attraktivität",
           "strategic_alignment": "Strategische Ausrichtung", "category": "Kategorie", "request_count": "Anfragen",
           "strategic_fit": "Strategische Passung", "durability": "Dauerhaftigkeit", "signal_type": "Signaltyp",
           "source_type": "Quellentyp", "evidence_class": "Evidenzklasse", "source_url": "Quelle", "published": "Veröffentlicht",
           "retrieved": "Abgerufen", "origin_key": "Ursprung", "claim_kind": "Art der Aussage", "domain": "Bereich",
           "product_release_status": "Release-Status im Produkt", "licensing": "Lizenz", "website": "Website",
           "repository": "Repository", "contradicting_evidence": "Gegenevidenz", "superseded_by": "Ersetzt durch",
           "duplicate_of": "Kopie von", "resolved_by": "Gelöst durch", "archived_url": "Archiv", "completed": "Abgeschlossen",
           "started": "Begonnen", "mode": "Modus", "depth": "Tiefe", "execution": "Ausführung", "current_step": "Schritt",
           "baseline": "Baseline", "previous_run": "Vorheriger Lauf", "window_start": "Zeitfenster ab",
           "window_end": "Zeitfenster bis", "focus": "Fokus", "budget": "Budget", "report_kind": "Berichtsart", "run": "Lauf",
           "created": "Erstellt", "personas": "Personas", "jobs": "Jobs", "rationale": "Begründung", "owner": "Verantwortlich",
           "branch": "Branch", "commit": "Commit", "release": "Release", "release_basis": "Release-Basis",
           "last_release_seen": "Letztes Release", "pricing_model": "Preismodell", "class": "Klasse", "author": "Autor",
           "limitations": "Einschränkungen", "observed": "Beobachtet", "agents_planned": "Geplante Perspektiven",
           "agents_completed": "Abgeschlossene Perspektiven", "agents_failed": "Fehlgeschlagene Perspektiven",
           "agents_unavailable": "Nicht verfügbare Perspektiven", "agents_carried_forward": "Übernommene Perspektiven",
           "gates_passed": "Bestandene Gates", "gates_failed": "Nicht bestandene Gates", "gates_waived": "Ausgesetzte Gates"},
}

SINGULAR = {
    "en": {"decision": "decision", "recommendation": "recommendation", "backlog-candidate": "backlog proposal",
           "finding": "key finding", "gap": "gap", "opportunity": "opportunity", "user-problem": "user problem",
           "feature-request": "request", "segment": "segment", "competitor": "competitor", "capability": "capability",
           "market-signal": "market signal", "evidence": "evidence note", "report": "report", "entry": "entry", "gate": "gate passed"},
    "de": {"decision": "Entscheidung", "recommendation": "Empfehlung", "backlog-candidate": "Backlog-Vorschlag",
           "finding": "Kernbefund", "gap": "Gap", "opportunity": "Chance", "user-problem": "Nutzerproblem",
           "feature-request": "Wunsch", "segment": "Segment", "competitor": "Wettbewerber", "capability": "Fähigkeit",
           "market-signal": "Marktsignal", "evidence": "Evidenznotiz", "report": "Bericht", "entry": "Eintrag", "gate": "Gate bestanden"},
}

PLURAL = {
    "en": {"decision": "decisions", "recommendation": "recommendations", "backlog-candidate": "backlog proposals",
           "finding": "key findings", "gap": "gaps", "opportunity": "opportunities", "user-problem": "user problems",
           "feature-request": "requests", "segment": "segments", "competitor": "competitors", "capability": "capabilities",
           "market-signal": "market signals", "evidence": "evidence notes", "report": "reports", "entry": "entries", "gate": "gates passed"},
    "de": {"decision": "Entscheidungen", "recommendation": "Empfehlungen", "backlog-candidate": "Backlog-Vorschläge",
           "finding": "Kernbefunde", "gap": "Gaps", "opportunity": "Chancen", "user-problem": "Nutzerprobleme",
           "feature-request": "Wünsche", "segment": "Segmente", "competitor": "Wettbewerber", "capability": "Fähigkeiten",
           "market-signal": "Marktsignale", "evidence": "Evidenznotizen", "report": "Berichte", "entry": "Einträge", "gate": "Gates bestanden"},
}

# Which drawn mark a value carries. Marks are monochrome; the word always stands beside them.
MARK = {
    "full": {"high", "very-high", "available", "released", "completed", "confirmed", "established", "durable",
             "strong", "decided", "accepted", "verified-fact", "delivery", "current", "active", "resolved"},
    "half": {"medium", "partially-available", "partial", "completed-with-limitations", "emerging", "validating",
             "under-development", "competitive-necessity", "high-priority", "critical-gap", "strategic-differentiator"},
    "open": {"low", "planned", "candidate", "hypothesized", "identified", "monitor", "low-priority", "open",
             "needs-validation", "discovery", "watch", "weak", "unclear", "hype", "draft"},
    "unknown": {"unknown", "unverified", "hypothetical", "unassessed", "not-applicable"},
    "no": {"not-available", "missing", "rejected", "misaligned", "interrupted", "stale", "retracted", "deferred"},
    "dec": {"proposed"},
    "prop": {"proposal"},
}
MARK_OF = {v: k for k, vs in MARK.items() for v in vs}

STATEMENT_TAGS = ("fact", "user-statement", "signal", "observation", "inference", "hypothesis", "recommendation", "unknown")
TAG_DE = {"fact": "Fakt", "user-statement": "Nutzer", "signal": "Signal", "observation": "Beobachtung",
          "inference": "Schluss", "hypothesis": "Hypothese", "recommendation": "Empfehlung", "unknown": "unbekannt"}
PRIORITY = ["critical-gap", "high-priority", "competitive-necessity", "strategic-differentiator", "needs-validation",
            "monitor", "low-priority", "deferred", "rejected", "unassessed"]
LEVEL = {"very-high": 0, "critical": 0, "high": 1, "medium": 2, "low": 3, "unknown": 4}
HIDDEN = {"id", "type", "title", "aliases", "tags", "first_observed", "last_run"}

SECTIONS = [("01", "notices"), ("10", "recommendations"), ("20", "gaps"), ("30", "opportunities"), ("40", "users"),
            ("50", "competition"), ("60", "market"), ("70", "evidence"), ("80", "quality"), ("90", "reports"),
            ("99", "register")]

SYMBOLS = """<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="m-full" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="currentColor" stroke="currentColor" stroke-width="1.5"/></symbol>
<symbol id="m-half" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/></symbol>
<symbol id="m-open" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/></symbol>
<symbol id="m-unknown" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.2 1.8"/></symbol>
<symbol id="m-no" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4.2 11.8 11.8 4.2" stroke="currentColor" stroke-width="1.5"/></symbol>
<symbol id="m-dec" viewBox="0 0 16 16"><path d="M8 2.2 14 13.3H2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.4v3.4" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="11.3" r=".9" fill="currentColor"/></symbol>
<symbol id="m-prop" viewBox="0 0 16 16"><path d="M8 2.3 13.7 8 8 13.7 2.3 8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></symbol>
</defs></svg>"""

CSS = """
:root{--paper:#fff;--ink:#16181b;--soft:#5d636c;--rule:#d9dbde;--hair:#eceef0;--red:#b8202f;--tint:#f6f6f4;--sel:#f3d3d6;
--sans:"Archivo","Helvetica Neue",Helvetica,Arial,sans-serif;--narrow:"Archivo Narrow","Archivo","Helvetica Neue",Arial,sans-serif}
@media (prefers-color-scheme:dark){:root{--paper:#131518;--ink:#e8e9eb;--soft:#a0a6ae;--rule:#33373d;--hair:#25282d;--red:#f06a73;--tint:#1a1d21;--sel:#5a2a2f}}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:64px;accent-color:var(--red);scrollbar-color:var(--rule) var(--paper)}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 var(--sans);font-variant-numeric:tabular-nums;font-kerning:normal}
::selection{background:var(--sel)}
a{color:inherit;text-decoration:underline;text-decoration-color:var(--red);text-decoration-thickness:1px;text-underline-offset:3px}
a:hover{text-decoration-thickness:2px}
:focus-visible{outline:2px solid var(--red);outline-offset:2px}
.mast{display:grid;grid-template-columns:150px minmax(0,1fr) auto;gap:0 32px;align-items:end;padding:26px 40px 14px;border-bottom:3px solid var(--ink)}
.mast .run{font:700 13px/1.3 var(--narrow);letter-spacing:.08em;text-transform:uppercase;color:var(--red)}
.mast h1{margin:0;font-size:32px;line-height:1.1;font-weight:700;letter-spacing:-.015em}
.mast p{margin:6px 0 0;color:var(--soft);font-size:14px}
.mast dl{display:grid;grid-template-columns:repeat(3,auto auto);gap:3px 14px;margin:0;font-size:13px}
.mast dt{color:var(--soft)}.mast dd{margin:0;font-weight:600}
.rail{position:sticky;top:0;z-index:10;background:var(--paper);border-bottom:1px solid var(--rule);display:grid;grid-template-columns:150px minmax(0,1fr);gap:0 32px;align-items:stretch;padding:0 40px}
.rail nav{display:flex;overflow-x:auto;scrollbar-width:none}
.rail a{display:flex;gap:6px;align-items:baseline;padding:11px 11px 10px;border-right:1px solid var(--rule);text-decoration:none;font-size:14px;white-space:nowrap;color:var(--soft)}
.rail a:first-child{border-left:1px solid var(--rule)}
.rail a b{font:700 13px var(--narrow);color:var(--red)}
.rail a:hover,.rail a.on{color:var(--ink)}
.rail a.on{box-shadow:inset 0 -3px 0 var(--red)}
.rail form{display:flex;align-items:center;grid-row:1;grid-column:1}
.rail nav{grid-column:2}
.rail input{font:13px var(--sans);width:100%;padding:5px 8px;border:1px solid var(--rule);background:var(--paper);color:var(--ink);border-radius:0}
.table{display:grid;grid-template-columns:150px minmax(0,1fr);gap:0 32px;padding:0 40px;border-bottom:1px solid var(--rule)}
.table>.no{border-right:1px solid var(--rule);padding:26px 16px 30px 0}
.table>.no div{position:sticky;top:64px}
.table>.no b{display:block;font:700 40px/1 var(--narrow);color:var(--red);letter-spacing:-.01em}
.table>.no span{display:block;margin-top:6px;font-weight:600;font-size:14px}
.table>.no small{display:block;margin-top:10px;color:var(--soft);font-size:13px;line-height:1.5}
.table>.no small i{display:block;font-style:normal}
.table>.body{padding:26px 0 40px;min-width:0}
main h2{font:700 13px/1.2 var(--narrow);letter-spacing:.12em;text-transform:uppercase;margin:0 0 10px;padding-bottom:7px;border-bottom:1px solid var(--ink)}
h3{font-size:17px;margin:30px 0 10px;font-weight:700}
.lede{color:var(--soft);margin:0 0 14px;max-width:70ch;font-size:15px}
.cols{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:0 40px}
:root{--v1:#16181b;--v2:#5d636c;--v3:#9aa0a8}
@media (prefers-color-scheme:dark){:root{--v1:#e8e9eb;--v2:#a0a6ae;--v3:#656b73}}
.glance{margin:0 0 34px}
.vsummary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:0 0 18px}
.vsummary div{display:flex;flex-direction:column-reverse;justify-content:flex-end;gap:2px;padding:2px 18px 2px 0}
.vsummary div+div{padding-left:18px;border-left:1px solid var(--rule)}
.vsummary dt{font-size:13px;color:var(--soft);line-height:1.35}
.vsummary dd{margin:0;font:700 28px/1.1 var(--narrow);font-variant-numeric:proportional-nums;letter-spacing:-.01em}
.vsummary dd a{text-decoration:none}.vsummary dd a:hover{color:var(--red)}
.vgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-top:2px solid var(--ink)}
.vp{padding:14px 18px 16px 0;border-right:1px solid var(--rule);min-width:0}
.vp+.vp{padding-left:18px}.vp:last-child{border-right:0;padding-right:0}
.vp h3{font:700 12px/1.3 var(--narrow);letter-spacing:.08em;text-transform:uppercase;margin:0 0 12px;display:flex;justify-content:space-between;gap:10px}
.vp h3 a{font-weight:600;letter-spacing:.02em;text-transform:none;color:var(--soft);white-space:nowrap}
.vrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 10px;align-items:center;padding:3px 0;text-decoration:none;color:inherit;border-radius:0}
.vrow>span:first-child{font-size:13px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vrow b{font:700 13px var(--narrow);text-align:right;min-width:2ch;white-space:nowrap}
.vsum{margin-top:10px;padding-top:9px;border-top:1px solid var(--hair)}
.vrow .bar{grid-column:1/-1;display:flex;gap:2px;height:8px}
a.vrow:hover .bar i,a.vrow:focus-visible .bar i{filter:brightness(1.25)}
a.vrow:hover>span:first-child{color:var(--red)}
.bar i{display:block;height:100%;min-width:2px;border-radius:0}
.bar .s1{background:var(--v1)}.bar .s2{background:var(--v2)}.bar .s3{background:var(--v3)}
.bar .s4{background:var(--paper);box-shadow:inset 0 0 0 1px var(--v2)}
.bar .s5{background:transparent;border:1px dashed var(--v2);box-sizing:border-box}
.vlegend{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:10px;font-size:12px;color:var(--soft)}
.vlegend span{display:inline-flex;align-items:center;gap:5px}
.vlegend i{display:inline-block;width:14px;height:8px}
@media (max-width:1280px){.vgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.vp:nth-child(2){border-right:0;padding-right:0}
.vp:nth-child(3){padding-left:0}.vp:nth-child(n+3){border-top:1px solid var(--rule)}}
@media (max-width:1280px){.mast dl{grid-template-columns:repeat(2,auto auto)}.vsummary{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:12px}.vsummary div:nth-child(3){padding-left:0;border-left:0}}
@media (max-width:760px){.vgrid{grid-template-columns:1fr}.vp,.vp+.vp{padding:14px 0;border-right:0}.vp+.vp{border-top:1px solid var(--rule)}}
.notice{display:grid;grid-template-columns:96px minmax(0,1fr);gap:4px 16px;padding:12px 0;border-bottom:1px solid var(--rule)}
.notice>.id{font:700 14px/1.5 var(--narrow);letter-spacing:.02em}
.notice>.q{font-weight:600;font-size:17px;line-height:1.4}
.notice>.route{grid-column:2}
.route{display:flex;flex-wrap:wrap;align-items:center;row-gap:6px;font:12.5px/1 var(--narrow);color:var(--soft)}
.route a{display:inline-flex;align-items:center;gap:5px;text-decoration:none;color:var(--soft)}
.route a:hover{color:var(--ink)}
.route i{width:11px;height:11px;border:2px solid var(--red);border-radius:50%;background:var(--paper);flex:none}
.route>i:first-child{background:var(--red)}
.route s{display:inline-block;width:20px;height:2px;background:var(--red);margin:0 5px;text-decoration:none}
.findings ol{margin:0;padding-left:0;list-style:none;counter-reset:f}
.findings li{counter-increment:f;display:grid;grid-template-columns:28px minmax(0,1fr);padding:9px 0;border-bottom:1px solid var(--hair);max-width:76ch}
.findings li::before{content:counter(f);font:700 15px var(--narrow);color:var(--red)}
.key{width:100%;border-collapse:collapse;font-size:13.5px;margin:0 0 26px}
.key td{padding:6px 4px;border-bottom:1px solid var(--hair);vertical-align:top}
.key td:last-child{text-align:right;font-weight:600}
.key td[colspan]{text-align:left;font-weight:400}
.key a{text-decoration:none}
.mk{width:15px;height:15px;vertical-align:-3px;flex:none}
.w{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.tag{font:700 12px var(--narrow);letter-spacing:.03em;text-transform:uppercase;color:var(--soft);margin-right:6px}
.tag.fact{color:var(--ink)}
.tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 10px}
.tools input{font:14px var(--sans);padding:6px 9px;border:1px solid var(--rule);background:var(--paper);color:var(--ink);min-width:240px;border-radius:0}
.chip{font:600 12.5px var(--narrow);letter-spacing:.02em;border:1px solid var(--rule);background:var(--paper);color:var(--soft);padding:5px 10px;cursor:pointer;border-radius:0}
.chip:hover{color:var(--ink);border-color:var(--ink)}
.chip[aria-pressed=true]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.count{font-size:13px;color:var(--soft);margin-left:6px}
.tw{overflow-x:auto;margin:0 0 18px}
.t thead th,.prose thead th{border-top:2px solid var(--ink)}
table.t{border-collapse:collapse;width:100%;font-size:14px}
.t th{font:700 12px/1.3 var(--narrow);letter-spacing:.06em;text-transform:uppercase;text-align:left;padding:8px 10px 7px;border-bottom:1px solid var(--ink);white-space:nowrap;cursor:pointer;user-select:none;vertical-align:bottom}
.t th:hover{color:var(--red)}
.t th[aria-sort]::after{content:"";display:inline-block;width:9px;height:9px;margin-left:6px;vertical-align:0;background:var(--red);
-webkit-mask:var(--chev) no-repeat center/contain;mask:var(--chev) no-repeat center/contain}
.t th[aria-sort=ascending]{--chev:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M1.5 7 5 3.2 8.5 7' fill='none' stroke='black' stroke-width='1.5'/%3E%3C/svg%3E")}
.t th[aria-sort=descending]{--chev:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M1.5 3 5 6.8 8.5 3' fill='none' stroke='black' stroke-width='1.5'/%3E%3C/svg%3E")}
.t td{padding:7px 10px;border-bottom:1px solid var(--hair);vertical-align:top}
.t tbody tr:hover td{background:var(--tint)}
.t td.id{font:700 13.5px var(--narrow);white-space:nowrap}
.t td.id a:hover{color:var(--red)}
.t tbody tr:nth-child(5n) td{border-bottom-color:var(--rule)}
.t td.c{text-align:center}
.matrix td{white-space:nowrap}.matrix th{white-space:normal;min-width:92px}
.matrix td.cap{white-space:normal;min-width:240px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));border-top:1px solid var(--rule);border-left:1px solid var(--rule)}
.cmp{padding:14px 16px;border-right:1px solid var(--rule);border-bottom:1px solid var(--rule)}
.cmp h3{margin:0 0 4px;font-size:16px}.cmp h3 b{font:700 13.5px var(--narrow);color:var(--red);margin-right:8px}
.cmp p{margin:4px 0 0;font-size:14px;color:var(--soft)}
.prose{max-width:76ch}
.prose h2{margin-top:28px;font-size:19px}.prose h3{font-size:16px}
.prose ul,.prose ol{padding-left:20px}.prose li{margin:4px 0}
.prose .tw{max-width:none}
.prose table{border-collapse:collapse;width:100%;font-size:14px}
.prose th{font:700 12px var(--narrow);letter-spacing:.06em;text-transform:uppercase;text-align:left;padding:7px 8px;border-bottom:1px solid var(--ink)}
.prose td{padding:6px 8px;border-bottom:1px solid var(--hair);vertical-align:top}
blockquote{margin:10px 0;padding:0 0 0 14px;border-left:2px solid var(--rule);color:var(--soft)}
pre{background:var(--tint);border:1px solid var(--hair);padding:10px 12px;overflow-x:auto;white-space:pre-wrap;font-size:13px}
code{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-size:.9em}
.embedded{border:1px dashed var(--red);padding:8px 12px;margin:10px 0}
.embedded p{margin:0 0 6px;font:700 12.5px var(--narrow);letter-spacing:.03em;color:var(--red)}
.missing{color:var(--soft);text-decoration:underline dotted;text-underline-offset:3px}
details.rep{border-bottom:1px solid var(--rule)}
details.rep summary{cursor:pointer;padding:12px 0;font-weight:600;list-style:none;display:flex;gap:12px;align-items:baseline}
details.rep summary::-webkit-details-marker{display:none}
details.rep summary::before{content:"+";font:700 16px var(--narrow);color:var(--red);width:14px}
details.rep[open] summary::before{content:"−"}
details.rep>div{padding:0 0 22px 26px}
.reg{columns:3 260px;column-gap:32px;font-size:13.5px}
.reg h3{break-after:avoid;font:700 12px var(--narrow);letter-spacing:.1em;text-transform:uppercase;margin:14px 0 4px;padding-bottom:3px;border-bottom:1px solid var(--ink)}
.reg a{display:grid;grid-template-columns:84px 1fr;gap:8px;padding:2px 0;text-decoration:none;break-inside:avoid}
.reg a b{font:700 13px var(--narrow)}.reg a:hover b{color:var(--red)}
.gates{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0 0 18px;font-size:14px}
.sheet{display:none}
.appendix{display:none}
.sheet:target{display:block;position:fixed;inset:0;z-index:30;background:rgba(14,15,17,.42)}
.sheet .pane{position:absolute;top:0;right:0;bottom:0;width:min(820px,100%);overflow-y:auto;background:var(--paper);border-left:3px solid var(--ink);padding:0 40px 48px}
@starting-style{.sheet:target .pane{transform:translateX(28px);opacity:0}}
.sheet .pane{transition:transform .22s cubic-bezier(.2,.8,.2,1),opacity .22s ease-out}
.sheet .top{position:sticky;top:0;background:var(--paper);display:flex;justify-content:flex-end;padding:14px 0 8px}
.sheet .x{font:700 13px var(--narrow);letter-spacing:.06em;text-transform:uppercase;text-decoration:none;border:1px solid var(--rule);padding:5px 10px}
.sheet .x:hover{border-color:var(--ink)}
.sheet h2.title{font:700 25px/1.2 var(--sans);letter-spacing:-.01em;text-transform:none;border:0;padding:0;margin:4px 0 6px;display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:baseline}
.sheet h2.title b{font:700 17px var(--narrow);color:var(--red);letter-spacing:.02em}
.sheet .sub{color:var(--soft);font-size:14px;margin:0 0 14px;padding-bottom:12px;border-bottom:3px solid var(--ink)}
.sheet .route{margin:0 0 14px}
dl.f{display:grid;grid-template-columns:150px 1fr;gap:4px 18px;font-size:13.5px;margin:0 0 18px;padding-bottom:14px;border-bottom:1px solid var(--rule)}
dl.f dt{color:var(--soft);font-family:var(--narrow)}dl.f dd{margin:0;min-width:0;overflow-wrap:anywhere}
.linked{font-size:13.5px;color:var(--soft);margin:0 0 16px;padding-bottom:12px;border-bottom:1px solid var(--rule)}
.linked b{display:block;font:700 12px var(--narrow);letter-spacing:.1em;text-transform:uppercase;color:var(--ink);margin-bottom:4px}
.linked p{margin:3px 0;display:grid;grid-template-columns:150px 1fr;gap:18px}
.linked span{font-family:var(--narrow)}
footer{display:grid;grid-template-columns:150px 1fr;gap:0 32px;padding:18px 40px 40px;color:var(--soft);font-size:13px;border-top:3px solid var(--ink)}
footer b{font:700 13px var(--narrow);color:var(--red);letter-spacing:.08em}
@media (min-width:1101px){.tw{overflow:visible}.t thead th{position:sticky;top:43px;background:var(--paper);z-index:2}}
@media (max-width:1100px){.cols{grid-template-columns:1fr}}
@media (max-width:760px){.mast,.table,footer{grid-template-columns:1fr;padding-left:18px;padding-right:18px}
.mast dl{margin-top:12px;grid-template-columns:auto 1fr}.table>.no{border-right:0;padding:20px 0 0}.table>.no div{position:static;display:flex;gap:12px;align-items:baseline}
.table>.no b{font-size:28px}.table>.no small{display:none}.rail{display:block;padding:0 8px}.rail nav{-webkit-mask-image:linear-gradient(to right,#000 82%,transparent);mask-image:linear-gradient(to right,#000 82%,transparent)}
.rail form{display:flex;padding:6px 0 8px;border-top:1px solid var(--hair)}
.notice{grid-template-columns:1fr}.linked p,dl.f{grid-template-columns:110px 1fr}.notice>.route{grid-column:1}.sheet .pane{padding:0 18px 40px}.mast h1{font-size:26px}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.sheet .pane{transition:none}}
@media print{@page{margin:14mm 12mm}.bar i{-webkit-print-color-adjust:exact;print-color-adjust:exact}.vgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.vp{break-inside:avoid}.rail,.tools,.sheet{display:none!important}body{font-size:10pt}
.mast,.table,footer{grid-template-columns:1fr;padding-left:0;padding-right:0}.table>.no{border-right:0;padding:14px 0 0}
.table>.no div{position:static;display:flex;gap:10px;align-items:baseline}.table>.no b{font-size:24px}.table>.no small{display:none}
.cols{grid-template-columns:1fr}.tw{overflow:visible}table.t{font-size:8.5pt}.t th,.t td{padding:4px 5px}.t th{white-space:normal}
.matrix td,.matrix th{white-space:normal}.t tr{break-inside:avoid}.notice,.findings li{break-inside:avoid}
a{text-decoration:none}details.rep>div{display:block}details.rep summary::before{content:none}
.t td a[href^="http"]::after,.prose a[href^="http"]::after{content:" " attr(href);overflow-wrap:anywhere;color:var(--soft)}
.appendix{display:block;break-before:page}.appendix h3.title{font:700 13pt/1.25 var(--sans);letter-spacing:0;text-transform:none;border:0;padding:0;margin:0 0 4px;display:grid;grid-template-columns:auto 1fr;gap:10px}
.appendix h3.title b{font-family:var(--narrow);color:var(--red)}.appendix .sub{color:var(--soft);margin:0 0 8px}.appendix .route{margin:0 0 8px}
.appendix .ap{break-inside:avoid-page;padding:12px 0;border-bottom:1px solid var(--rule)}
.appendix h3{margin:0 0 6px}}
"""

JS = r"""
(function(){
var d=document;
d.querySelectorAll('[data-for]').forEach(function(box){
  var t=d.getElementById(box.getAttribute('data-for'));if(!t)return;
  var inp=box.querySelector('input'),chips=box.querySelectorAll('.chip'),out=box.querySelector('.count'),g='';
  function apply(){var q=(inp&&inp.value||'').toLowerCase(),n=0;
    t.querySelectorAll('tbody tr').forEach(function(tr){var ok=(!q||tr.textContent.toLowerCase().indexOf(q)>-1)&&(!g||tr.getAttribute('data-g')===g);
      tr.hidden=!ok;if(ok)n++;});if(out)out.textContent=n+' / '+t.tBodies[0].rows.length;}
  if(inp)inp.addEventListener('input',apply);
  chips.forEach(function(ch){ch.addEventListener('click',function(){chips.forEach(function(x){x.setAttribute('aria-pressed','false')});
    ch.setAttribute('aria-pressed','true');g=ch.getAttribute('data-g')||'';apply();});});
});
d.querySelectorAll('table.t th').forEach(function(th){th.tabIndex=0;function sort(){
  var tb=th.closest('table').tBodies[0],i=Array.prototype.indexOf.call(th.parentNode.children,th),
  dir=th.getAttribute('aria-sort')==='ascending'?'descending':'ascending';
  th.parentNode.querySelectorAll('th').forEach(function(x){x.removeAttribute('aria-sort')});th.setAttribute('aria-sort',dir);
  var rows=Array.prototype.slice.call(tb.rows);rows.sort(function(a,b){
    var x=a.cells[i].getAttribute('data-s')||a.cells[i].textContent.trim(),y=b.cells[i].getAttribute('data-s')||b.cells[i].textContent.trim();
    var r=x.localeCompare(y,undefined,{numeric:true});return dir==='ascending'?r:-r;});
  rows.forEach(function(r){tb.appendChild(r)});}
  th.addEventListener('click',sort);th.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();sort();}});});
var tabs=d.querySelectorAll('.rail nav a'),secs=Array.prototype.map.call(tabs,function(a){return d.getElementById(a.getAttribute('href').slice(1))});
if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){
  tabs.forEach(function(a){a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id);if(a.classList.contains('on'))a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');});}});},
  {rootMargin:'-70px 0px -70% 0px'});secs.forEach(function(s){if(s)io.observe(s)});}
d.querySelectorAll('[data-chip]').forEach(function(a){a.addEventListener('click',function(){
  var p=a.getAttribute('data-chip').split(':'),ch=d.querySelector('.tools[data-for="'+p[0]+'"] .chip[data-g="'+p[1]+'"]');if(ch)ch.click();});});
var jf=d.getElementById('jump');if(jf)jf.addEventListener('submit',function(e){e.preventDefault();
  var v=jf.querySelector('input').value.trim().toUpperCase();if(d.getElementById(v))location.hash=v;else jf.querySelector('input').setCustomValidity('?'),jf.reportValidity(),setTimeout(function(){jf.querySelector('input').setCustomValidity('')},1200);});
d.addEventListener('keydown',function(e){if(e.key==='Escape'&&d.querySelector('.sheet:target')){var m=location.hash.slice(1);
  history.pushState('',d.title,location.pathname+location.search);var s=d.getElementById(m);if(s)s.style.display='';window.dispatchEvent(new HashChangeEvent('hashchange'));}});
})();
"""

WIKILINK_RE = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]")
MDLINK_RE = re.compile(r"\[([^\]\[]+)\]\((https?://[^)\s]+)\)")
URL_RE = re.compile(r"https?://[^\s<>()\"']+[^\s<>()\"'.,;:!?]")
TAG_RE = re.compile(r"\[(%s)\]" % "|".join(re.escape(t) for t in STATEMENT_TAGS))
BOLD_RE = re.compile(r"\*\*([^*]+)\*\*")


def font_faces() -> str:
    """@font-face rules with the WOFF2 files of scripts/fonts embedded as data URIs."""
    ranges = {
        "latin": "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
        "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF",
    }
    out = []
    for family, stem in (("Archivo", "archivo"), ("Archivo Narrow", "archivo-narrow")):
        for subset, rng in ranges.items():
            path = FONTS / ("%s-%s.woff2" % (stem, subset))
            if not path.is_file():
                continue
            data = base64.b64encode(path.read_bytes()).decode("ascii")
            out.append('@font-face{font-family:"%s";font-style:normal;font-weight:100 900;font-display:swap;'
                       'src:url(data:font/woff2;base64,%s) format("woff2");unicode-range:%s}' % (family, data, rng))
    return "".join(out)


class Text:
    """The KB's Markdown subset (headings, lists, tables, quotes, code) as escaped HTML."""

    def __init__(self, known, lang):
        self.known, self.lang = known, lang
        self.L = LABELS[lang]

    def link(self, target, text=None):
        target = target.strip()
        label = esc(text if text else target)
        if target in self.known:
            return '<a href="#%s" title="%s">%s</a>' % (esc(target), esc(self.known[target]), label)
        return '<span class="missing" title="%s">%s</span>' % (esc(self.L["missing"]), label)

    def inline(self, text):
        slots = []

        def keep(fragment):
            slots.append(fragment)
            return "\x00%d\x00" % (len(slots) - 1)

        out = []
        for part in re.split(r"(`[^`]+`)", text):
            if len(part) > 1 and part.startswith("`") and part.endswith("`"):
                out.append(keep("<code>%s</code>" % esc(part[1:-1])))
                continue
            part = WIKILINK_RE.sub(lambda m: keep(self.link(m.group(1), m.group(2))), part)
            part = MDLINK_RE.sub(lambda m: keep('<a href="%s" rel="noopener noreferrer">%s</a>' % (esc(m.group(2)), esc(m.group(1)))), part)
            part = URL_RE.sub(lambda m: keep('<a href="%s" rel="noopener noreferrer">%s</a>' % (esc(m.group(0)), esc(m.group(0)))), part)
            part = TAG_RE.sub(lambda m: keep('<span class="tag %s">%s</span>' % (
                m.group(1), esc(TAG_DE.get(m.group(1), m.group(1)) if self.lang == "de" else m.group(1)))), part)
            part = BOLD_RE.sub(lambda m: keep("<strong>%s</strong>" % esc(m.group(1))), part)
            out.append(esc(part, quote=False))
        return re.sub("\x00(\\d+)\x00", lambda m: slots[int(m.group(1))], "".join(out))

    def block(self, text, shift=1):
        lines, out, para, i, embedded = text.split("\n"), [], [], 0, False

        def flush():
            if para:
                out.append("<p>%s</p>" % self.inline(" ".join(s.strip() for s in para)))
                para.clear()

        while i < len(lines):
            line = lines[i]
            s = line.strip()
            if s.startswith("```"):
                flush()
                j, code = i + 1, []
                while j < len(lines) and not lines[j].strip().startswith("```"):
                    code.append(lines[j])
                    j += 1
                pre = "<pre><code>%s</code></pre>" % esc("\n".join(code))
                if embedded:
                    pre = '<div class="embedded"><p>%s</p>%s</div>' % (esc(self.L["embedded"]), pre)
                    embedded = False
                out.append(pre)
                i = j + 1
            elif s == "[embedded-instructions]":
                flush()
                embedded = True
                i += 1
            elif re.match(r"^#{1,6}\s", s):
                flush()
                m = re.match(r"^(#{1,6})\s+(.*)$", s)
                lv = min(6, len(m.group(1)) + shift)
                out.append("<h%d>%s</h%d>" % (lv, self.inline(m.group(2)), lv))
                i += 1
            elif s.startswith("|") and i + 1 < len(lines) and re.match(r"^\s*\|?[\s:|-]+\|[\s:|-]*$", lines[i + 1]):
                flush()
                rows = []
                while i < len(lines) and lines[i].strip().startswith("|"):
                    rows.append(c.split_table_row(lines[i].strip()))
                    i += 1
                head = "".join("<th>%s</th>" % self.inline(x) for x in rows[0])
                body = "".join("<tr>%s</tr>" % "".join("<td>%s</td>" % self.inline(x) for x in r) for r in rows[2:])
                out.append('<div class="tw"><table><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (head, body))
            elif s.startswith(">"):
                flush()
                quote = []
                while i < len(lines) and lines[i].strip().startswith(">"):
                    quote.append(re.sub(r"^\s*>\s?", "", lines[i]))
                    i += 1
                out.append("<blockquote>%s</blockquote>" % self.block("\n".join(quote), shift))
            elif re.match(r"^\s*([-*]|\d+\.)\s+", line):
                flush()
                items = []
                while i < len(lines) and (re.match(r"^\s*([-*]|\d+\.)\s+", lines[i]) or (items and lines[i].startswith("  ") and lines[i].strip())):
                    items.append(lines[i])
                    i += 1
                out.append(self.listing(items))
            else:
                if s:
                    para.append(line)
                else:
                    flush()
                i += 1
        flush()
        return "\n".join(out)

    def listing(self, items):
        parts, stack = [], []
        for raw in items:
            m = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", raw)
            if not m:
                if parts and parts[-1].endswith("</li>"):
                    parts[-1] = parts[-1][:-5] + " " + self.inline(raw.strip()) + "</li>"
                continue
            depth = len(m.group(1).replace("\t", "  ")) // 2
            tag = "ol" if m.group(2)[0].isdigit() else "ul"
            while len(stack) > depth + 1:
                parts.append("</li></%s>" % stack.pop())
            if len(stack) == depth + 1 and stack[-1] != tag:
                parts.append("</%s>" % stack.pop())
            if len(stack) < depth + 1:
                if parts and parts[-1].endswith("</li>"):
                    parts[-1] = parts[-1][:-5]
                while len(stack) < depth + 1:
                    parts.append("<%s>" % tag)
                    stack.append(tag)
            content = m.group(3)
            box = re.match(r"^\[( |x|X)\]\s+(.*)$", content)
            if box:
                content = ("[x] " if box.group(1).lower() == "x" else "[ ] ") + box.group(2)
            parts.append("<li>%s</li>" % self.inline(content))
        while stack:
            parts.append("</%s>" % stack.pop())
            if stack:
                parts.append("</li>")
        return "".join(parts)


class Report:
    def __init__(self, kb, run, lang, product):
        self.kb, self.run, self.lang = Path(kb), run, lang
        self.L, self.T = LABELS[lang], TYPES[lang]
        registry = c.load_registry()
        notes = [n for n in c.load_notes(self.kb, registry) if not n.is_in_staging()]
        self.manifest = next((n for n in notes if n.type == "research-run" and n.stem == run), None)
        self.reports = sorted((n for n in notes if n.type == "report" and n.links("run") == [run]), key=lambda n: n.stem)
        self.by = {}
        for n in notes:
            if n.type in TYPES["en"] and n.type not in ("research-run", "report"):
                self.by.setdefault(n.type, []).append(n)
        for v in self.by.values():
            v.sort(key=lambda n: n.stem)
        base = self.manifest.links("baseline") if self.manifest else []
        self.baseline = next((n for n in self.by.get("product-baseline", []) if base and n.stem == base[0]), None)
        self.sheets = [n for t in TYPES["en"] for n in self.by.get(t, [])] + self.reports + ([self.manifest] if self.manifest else [])
        self.index = {n.stem: n for n in self.sheets}
        self.tx = Text({k: str(n.get("title", k)) for k, n in self.index.items()}, lang)
        self.backlinks = {}
        for n in self.sheets:
            for m in WIKILINK_RE.finditer(n.text):
                t = m.group(1).strip()
                if t in self.index and t != n.stem:
                    self.backlinks.setdefault(t, set()).add(n.stem)
        if not product:
            repo = str(self.baseline.get("repository", "")) if self.baseline else ""
            product = re.sub(r"\.git$", "", repo.rstrip("/").split("/")[-1]) or "Product"
        self.product = product

    # ------------------------------------------------------------ helpers
    def t(self, typ):
        return self.by.get(typ, [])

    def v(self, n, key, default="unknown"):
        val = n.get(key, default) if n else default
        if isinstance(val, list):
            return ", ".join(str(x) for x in val) if val else default
        return str(val)

    def say(self, value):
        value = str(value)
        if self.lang == "de":
            return WORDS_DE.get(value, value.replace("-", " "))
        return value.replace("-", " ")

    def word(self, value):
        value = str(value) if value not in (None, "") else "unknown"
        mark = MARK_OF.get(value)
        svg = '<svg class="mk" aria-hidden="true"><use href="#m-%s"/></svg>' % mark if mark else ""
        return '<span class="w">%s%s</span>' % (svg, esc(self.say(value)))

    def date(self, value):
        return esc(value) if re.match(r"^\d{4}-\d{2}-\d{2}$", value) else self.word("unknown")

    def field(self, key):
        return FIELDS.get(self.lang, {}).get(key) or key.replace("_", " ").capitalize()

    def report(self, kind):
        return next((n for n in self.reports if n.get("report_kind") == kind), None)

    def title(self, n):
        return esc(str(n.get("title", n.stem)))

    def links(self, n, key):
        return ", ".join(self.tx.link(x) for x in n.links(key)) or "–"

    def body(self, n):
        return re.sub(r"^# .*\n", "", n.fm.body.lstrip("\n"), count=1)

    def counts(self, *pairs):
        P = PLURAL[self.lang]
        S = SINGULAR[self.lang]
        return "".join("<i>%d %s</i>" % (n, esc(S[k] if n == 1 else P[k])) for n, k in pairs)

    def section(self, num, key, sub, content):
        return ('<section class="table" id="t%s" aria-labelledby="h%s"><div class="no"><div><b>%s</b><span>%s</span><small>%s</small></div></div>'
                '<div class="body">%s</div></section>') % (num, num, num, esc(self.L[key]), sub, content)

    def h2(self, num, text):
        return '<h2 id="h%s">%s</h2>' % (num, esc(text))

    def grid(self, tid, heads, rows, groups=()):
        if not rows:
            return '<p class="lede">%s</p>' % esc(self.L["none"])
        chips = ""
        if groups:
            chips = '<button type="button" class="chip" data-g="" aria-pressed="true">%s</button>' % esc(self.L["all"]) + "".join(
                '<button type="button" class="chip" data-g="%s" aria-pressed="false">%s</button>' % (esc(g), esc(self.say(g))) for g in groups)
        tools = '<div class="tools" data-for="%s"><input type="search" placeholder="%s" aria-label="%s">%s<span class="count" aria-live="polite">%d</span></div>' % (
            tid, esc(self.L["search"]), esc(self.L["search"]), chips, len(rows))
        head = "".join('<th scope="col">%s</th>' % esc(h) for h in heads)
        return '%s<div class="tw"><table class="t" id="%s"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (
            tools, tid, head, "".join(rows))

    def idc(self, n):
        return '<td class="id"><a href="#%s">%s</a></td>' % (esc(n.stem), esc(n.stem))

    def lvl(self, value):
        return '<td data-s="%d">%s</td>' % (LEVEL.get(str(value), 5), self.word(value))

    def prio(self, value):
        return '<td data-s="%02d">%s</td>' % (PRIORITY.index(value) if value in PRIORITY else 99, self.word(value))

    def route(self, n):
        """Stops from a decision or recommendation to the evidence behind it."""
        stops = [n.stem]
        recs = n.links("recommendations") if n.type == "decision" else ([n.stem] if n.type == "recommendation" else n.links("recommendation"))
        for r in recs:
            if r not in stops:
                stops.append(r)
        targets, evidence = [], []
        for r in recs:
            rn = self.index.get(r)
            if rn:
                targets += rn.links("addresses")
                evidence += rn.links("evidence")[:1]
        if not recs:
            targets = [x for x in n.links("related") + n.links("gaps") + n.links("opportunities")]
            evidence = n.links("evidence")[:1]
        for x in targets[:3] + evidence[:2]:
            if x not in stops:
                stops.append(x)
        if len(stops) < 2:
            return ""
        parts = []
        for k, s in enumerate(stops):
            if k == 0:
                parts.append("<i></i>")
                continue
            parts.append("<s></s>")
            parts.append('<a href="#%s"><i></i>%s</a>' % (esc(s), esc(s)) if s in self.index else '<span class="missing">%s</span>' % esc(s))
        return '<div class="route" aria-label="%s">%s</div>' % (esc(self.L["route"]), "".join(parts))

    # ------------------------------------------------------------ parts
    def masthead(self):
        m = self.manifest
        status = self.v(m, "status")
        gates = len(m.get("gates_passed", []) or []) if m else 0
        total = sum(len(m.get(k, []) or []) for k in ("gates_passed", "gates_waived", "gates_failed")) if m else 0
        mode = "%s · %s" % (self.say(self.v(m, "mode")), self.say(self.v(m, "depth")))
        sub = "%d %s · %s %s" % (sum(len(v) for k, v in self.by.items() if k != "product-baseline"), self.L["entries"],
                                 self.L["completed"], self.v(m, "completed", "–"))
        return ('<header class="mast"><div class="run">%s<br>%s</div><div><h1>%s · %s</h1><p>%s</p></div>'
                '<dl><dt>%s</dt><dd>%s</dd><dt>%s</dt><dd>%s</dd><dt>%s</dt><dd>%d %s %d</dd><dt>%s</dt><dd>%s</dd><dt>%s</dt><dd>%s</dd></dl></header>') % (
            esc(self.L["run"]), esc(self.run), esc(self.product), esc(self.L["research"]), esc(sub),
            esc(self.L["status"]), self.word(status), esc(self.L["mode"]), esc(mode), esc(self.L["gates"]), gates, esc(self.L["of"]), total,
            esc(self.L["execution"]), esc(self.say(self.v(m, "execution"))), esc(self.L["baseline"]),
            self.tx.link(self.baseline.stem) if self.baseline else "–")

    def rail(self):
        tabs = "".join('<a href="#t%s"><b>%s</b>%s</a>' % (n, n, esc(self.L[k])) for n, k in SECTIONS)
        return ('<div class="rail"><nav aria-label="%s">%s</nav><form id="jump" role="search"><input name="id" placeholder="%s" aria-label="%s" autocomplete="off"></form></div>') % (
            esc(self.L["register"]), tabs, esc(self.L["jump"]), esc(self.L["jump"]))

    def notices(self):
        decs = [n for n in self.t("decision") if n.get("status") == "proposed"]
        rows = "".join('<div class="notice"><span class="id"><a href="#%s">%s</a></span><span class="q">%s</span>%s</div>' % (
            esc(n.stem), esc(n.stem), self.title(n), self.route(n)) for n in decs) or '<p class="lede">%s</p>' % esc(self.L["none"])
        summary = self.report("executive-summary") or self.report("research-report")
        findings, rest = "", ""
        if summary:
            body = self.body(summary)
            chunks = re.split(r"(?m)^(?=## )", body)
            intro = [ch for ch in chunks if not ch.startswith("## ")]
            secs = [ch for ch in chunks if ch.startswith("## ")]
            if secs:
                first = secs[0].split("\n", 1)
                items = [ln[2:] for ln in first[1].split("\n") if ln.startswith("- ")]
                findings = '<div class="findings"><h3>%s</h3><ol>%s</ol></div>' % (
                    esc(self.L["findings"]), "".join("<li><span>%s</span></li>" % self.tx.inline(x) for x in items))
                rest = '<details class="rep"><summary>%s</summary><div class="prose">%s</div></details>' % (
                    esc(self.L["summary"]), self.tx.block("".join(intro[1:] if intro else []) + "".join(secs[1:]), 1))
        key = "".join('<tr><td colspan="2"><span class="w"><svg class="mk" aria-hidden="true"><use href="#m-%s"/></svg>%s</span></td></tr>' % (m, esc(self.L["k_" + m]))
                      for m in ("full", "half", "open", "unknown", "no", "dec", "prop"))
        counts = {}
        for n in self.t("gap") + self.t("opportunity"):
            p = self.v(n, "priority_class")
            counts[p] = counts.get(p, 0) + 1
        plan = "".join('<tr><td><a href="#t20">%s</a></td><td>%d</td></tr>' % (self.word(p), counts[p]) for p in PRIORITY if p in counts)
        aside = '<aside><h2>%s</h2><table class="key">%s</table><h2>%s</h2><table class="key">%s</table></aside>' % (
            esc(self.L["key"]), key, esc(self.L["timetable"]), plan or '<tr><td>–</td><td></td></tr>')
        main = '%s<p class="lede">%s</p>%s%s%s' % (self.h2("01", self.L["decide"]), esc(self.L["decide_note"]), rows, findings, rest)
        nfind = findings.count("<li>")
        sub = self.counts((len(decs), "decision"), (len(self.t("recommendation")), "recommendation"), (nfind, "finding"))
        return self.section("01", "notices", sub, '%s<div class="cols"><div>%s</div>%s</div>' % (self.overview(), main, aside))

    def vrow(self, label, segments, total, href, chip=None, title=None, figure=None, cls="vrow"):
        """One labelled row: name, figure, and a bar whose segments are (count, class, word)."""
        width = sum(n for n, _, _ in segments)
        shown = figure if figure is not None else str(width)
        bar = "".join('<i class="%s" style="width:%.2f%%" title="%s: %d"></i>' % (cls, 100.0 * n / total, esc(word), n)
                      for n, cls, word in segments if n)
        aria = ", ".join("%s %d" % (word, n) for n, _, word in segments if n)
        return '<a class="%s" href="%s"%s aria-label="%s: %s"><span>%s</span><b>%s</b><span class="bar" aria-hidden="true">%s</span></a>' % (
            cls, href, ' data-chip="%s"' % esc(chip) if chip else "", esc(title or label), esc(aria), esc(label), esc(shown), bar)

    def legend(self, items):
        return '<div class="vlegend" aria-hidden="true">%s</div>' % "".join(
            '<span><i class="bar"><i class="%s" style="width:100%%"></i></i>%s</span>' % (cls, esc(word)) for cls, word in items)

    def overview(self):
        L = self.L
        gaps, opps = self.t("gap"), self.t("opportunity")
        # 1. priority classes
        rows, top = [], 1
        counts = []
        for p in PRIORITY:
            g = sum(1 for n in gaps if self.v(n, "priority_class") == p)
            o = sum(1 for n in opps if self.v(n, "priority_class") == p)
            if g or o:
                counts.append((p, g, o))
                top = max(top, g + o)
        for p, g, o in counts:
            chip = "g-gap:%s" % p if g else "g-opportunity:%s" % p
            rows.append(self.vrow(self.say(p), [(g, "s1", L["v_gaps"]), (o, "s3", L["v_opps"])], top, "#t20" if g else "#t30", chip))
        p1 = self.panel(L["v_prio"], "#t20", "".join(rows) + self.legend([("s1", L["v_gaps"]), ("s3", L["v_opps"])]))
        # 2. capability states
        group = {"full": "s1", "half": "s2", "open": "s3", "no": "s4", "unknown": "s5"}
        def bucket(value):
            m = MARK_OF.get(value, "unknown")
            if value in ("planned",):
                return "open"
            if value in ("not-applicable", "missing", "not-available", "rejected"):
                return "no"
            return {"full": "full", "half": "half", "open": "open", "no": "no"}.get(m, "unknown")
        caps, cmps = self.t("capability"), self.t("competitor")
        states = {x.stem: {} for x in cmps}
        for cap in caps:
            found = c.find_section_table(cap.fm, "Competitor states")
            if found and found[0]:
                for cells, _ in found[1]:
                    ids = c.cell_links(cells[0]) if cells else []
                    if ids and ids[0] in states and len(cells) > 1:
                        states[ids[0]][cap.stem] = cells[1].strip("` ")
        order = ["full", "half", "open", "no", "unknown"]
        words = {k: L["v_cap_" + k] for k in order}
        def full(values):
            return "%d / %d" % (sum(1 for v in values if bucket(v) == "full"), len(values))

        def segs(values):
            tally = {k: 0 for k in order}
            for v in values:
                tally[bucket(v)] += 1
            return [(tally[k], group[k], words[k]) for k in order]
        mine = [self.v(x, "product_release_status") for x in caps]
        rows = [self.vrow(self.product, segs(mine), max(1, len(caps)), "#t50", figure=full(mine))]
        for x in cmps:
            name = re.sub(r"\s*\(.*?\)", "", str(x.get("title", x.stem)))
            theirs = [states[x.stem].get(cap.stem, "unknown") for cap in caps]
            rows.append(self.vrow(name, segs(theirs), max(1, len(caps)), "#%s" % x.stem, title="%s %s" % (x.stem, name), figure=full(theirs)))
        p2 = self.panel(L["v_caps"], "#g-cap", "".join(rows) + self.legend([(group[k], words[k]) for k in order]))
        # 3. severity
        sev = ["critical", "high", "medium", "low", "unknown"]
        ups = self.t("user-problem")
        tally = [(k, sum(1 for n in ups if self.v(n, "severity") == k)) for k in sev]
        top = max([n for _, n in tally] + [1])
        shade = {"critical": "s1", "high": "s1", "medium": "s2", "low": "s3", "unknown": "s5"}
        rows = [self.vrow(self.say(k), [(n, shade[k], self.say(k))], top, "#t40") for k, n in tally if n]
        p3 = self.panel(L["v_sev"], "#t40", "".join(rows))
        # 4. evidence
        evs = self.t("evidence")
        classes = {}
        for n in evs:
            classes[self.v(n, "evidence_class")] = classes.get(self.v(n, "evidence_class"), 0) + 1
        top = max(list(classes.values()) + [1])
        rows = [self.vrow(self.say(k), [(v, "s2", self.say(k))], top, "#t70", "g-ev:%s" % k)
                for k, v in sorted(classes.items(), key=lambda kv: -kv[1])]
        conf = [(sum(1 for n in evs if self.v(n, "confidence") == k), cls, self.say(k))
                for k, cls in (("high", "s1"), ("medium", "s2"), ("low", "s3"), ("unknown", "s5"))]
        rows.append(self.vrow(L["v_conf"], conf, max(1, len(evs)), "#t70", cls="vrow vsum"))
        p4 = self.panel(L["v_ev"], "#t70", "".join(rows))
        urgent = sum(g + o for p, g, o in counts if p in PRIORITY[:3])
        released = sum(1 for x in caps if self.v(x, "product_release_status") == "released")
        decs = sum(1 for n in self.t("decision") if n.get("status") == "proposed")
        values = [str(decs), str(urgent), "%d %s %d" % (released, L["v_of"], len(caps)), str(len(evs))]
        targets = ["#h01", "#t20", "#g-cap", "#t70"]
        lede = "".join('<div><dt>%s</dt><dd><a href="%s">%s</a></dd></div>' % (esc(k), h, esc(v)) for k, v, h in zip(L["v_lede"], values, targets))
        return '<div class="glance"><h2 id="h00">%s</h2><dl class="vsummary">%s</dl><div class="vgrid">%s%s%s%s</div></div>' % (
            esc(L["glance"]), lede, p1, p2, p3, p4)

    def panel(self, title, href, body):
        return '<div class="vp"><h3><span>%s</span><a href="%s">%s</a></h3>%s</div>' % (esc(title), href, esc(self.L["v_open"]), body)

    def recommendations(self):
        L = self.L
        rows = ['<tr data-g="%s">%s<td>%s</td>%s%s<td>%s</td><td>%s</td></tr>' % (
            esc(self.v(n, "priority_class")), self.idc(n), self.title(n), self.prio(self.v(n, "priority_class")),
            self.lvl(self.v(n, "confidence")), self.links(n, "addresses"), self.word(self.v(n, "status"))) for n in self.t("recommendation")]
        brows = ['<tr data-g="%s">%s<td>%s</td><td>%s</td><td>%s</td>%s<td>%s</td></tr>' % (
            esc(self.v(n, "candidate_kind")), self.idc(n), self.title(n), self.word(self.v(n, "candidate_kind")),
            self.links(n, "recommendation"), self.lvl(self.v(n, "confidence")), self.word(self.v(n, "status"))) for n in self.t("backlog-candidate")]
        groups = [p for p in PRIORITY if any(self.v(n, "priority_class") == p for n in self.t("recommendation"))]
        content = "%s<p class=\"lede\">%s</p>%s<h3>%s</h3>%s" % (
            self.h2("10", L["recommendations"]), esc(L["proposal"]),
            self.grid("g-rec", [L["id"], L["title"], L["class"], L["conf"], L["addresses"], L["status"]], rows, groups),
            esc(L["backlog"]),
            self.grid("g-blc", [L["id"], L["title"], L["kind"], L["recommendations"], L["conf"], L["status"]], brows,
                      sorted({self.v(n, "candidate_kind") for n in self.t("backlog-candidate")})))
        return self.section("10", "recommendations", self.counts((len(rows), "recommendation"), (len(brows), "backlog-candidate")), content)

    def prioritized(self, num, typ, key, third, third_label):
        L = self.L
        notes = sorted(self.t(typ), key=lambda n: (PRIORITY.index(self.v(n, "priority_class")) if self.v(n, "priority_class") in PRIORITY else 99,
                                                  LEVEL.get(self.v(n, "attractiveness"), 5), n.stem))
        rows = ['<tr data-g="%s">%s<td>%s</td>%s%s%s%s<td>%s</td></tr>' % (
            esc(self.v(n, "priority_class")), self.idc(n), self.title(n), self.prio(self.v(n, "priority_class")),
            self.lvl(self.v(n, "attractiveness")), self.lvl(self.v(n, "confidence")), self.lvl(self.v(n, third)),
            self.word(self.v(n, "status"))) for n in notes]
        groups = [p for p in PRIORITY if any(self.v(n, "priority_class") == p for n in notes)]
        content = self.h2(num, L[key]) + self.grid("g-" + typ, [L["id"], L["title"], L["class"], L["attr"], L["conf"], third_label, L["status"]], rows, groups)
        return self.section(num, key, self.counts((len(rows), typ)), content)

    def users(self):
        L = self.L
        up = ['<tr data-g="%s">%s<td>%s</td>%s<td>%s</td><td data-s="%04d" class="c">%s</td>%s<td>%s</td></tr>' % (
            esc(self.v(n, "category")), self.idc(n), self.title(n), self.lvl(self.v(n, "severity")), esc(self.say(self.v(n, "frequency"))),
            int(self.v(n, "independent_sources", "0")) if self.v(n, "independent_sources", "0").isdigit() else 0,
            esc(self.v(n, "independent_sources")), self.lvl(self.v(n, "confidence")), self.links(n, "segments")) for n in self.t("user-problem")]
        fr = ['<tr data-g="%s">%s<td>%s</td><td>%s</td><td class="c">%s</td><td>%s</td>%s</tr>' % (
            esc(self.v(n, "category")), self.idc(n), self.title(n), self.links(n, "problems"), esc(self.v(n, "request_count")),
            self.word(self.v(n, "strategic_fit")), self.lvl(self.v(n, "confidence"))) for n in self.t("feature-request")]
        sg = ['<tr>%s<td>%s</td><td>%s</td>%s</tr>' % (self.idc(n), self.title(n), self.word(self.v(n, "status")),
                                                      self.lvl(self.v(n, "confidence"))) for n in self.t("segment")]
        content = "%s%s<h3>%s</h3>%s<h3>%s</h3>%s" % (
            self.h2("40", L["problems"]),
            self.grid("g-up", [L["id"], L["title"], L["sev"], L["freq"], L["sources"], L["conf"], L["segments"]], up,
                      sorted({self.v(n, "category") for n in self.t("user-problem")})),
            esc(L["requests"]),
            self.grid("g-fr", [L["id"], L["title"], L["problems"], L["count"], L["fit"], L["conf"]], fr,
                      sorted({self.v(n, "category") for n in self.t("feature-request")})),
            esc(L["segments"]), self.grid("g-seg", [L["id"], L["title"], L["status"], L["conf"]], sg))
        return self.section("40", "users", self.counts((len(up), "user-problem"), (len(fr), "feature-request"), (len(sg), "segment")), content)

    def lead_text(self, n, limit=240):
        for heading in ("Summary", "Positioning", "Description", "Overview"):
            lines = c.section_lines(n.fm.body, heading)
            text = " ".join(l.strip()[2:] if l.strip().startswith("- ") else l.strip() for l, _ in lines if l.strip())
            text = TAG_RE.sub("", text).strip()
            if text:
                return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + " …"
        return ""

    def competition(self):
        L = self.L
        cmps = self.t("competitor")
        cards = "".join('<div class="cmp"><h3><b><a href="#%s">%s</a></b>%s</h3><p>%s · %s · %s</p><p>%s</p></div>' % (
            esc(n.stem), esc(n.stem), self.title(n), esc(self.say(self.v(n, "category"))), esc(self.say(self.v(n, "licensing"))),
            self.word(self.v(n, "status")), self.tx.inline(self.lead_text(n))) for n in cmps)
        rows = []
        for cap in self.t("capability"):
            states = {}
            found = c.find_section_table(cap.fm, "Competitor states")
            if found and found[0]:
                for cells, _ in found[1]:
                    ids = c.cell_links(cells[0]) if cells else []
                    if ids and len(cells) > 1:
                        states[ids[0]] = cells[1].strip("` ")
            cells = "".join("<td>%s</td>" % self.word(states.get(x.stem, "unknown")) for x in cmps)
            rows.append('<tr data-g="%s">%s<td class="cap">%s</td><td>%s</td>%s</tr>' % (
                esc(self.v(cap, "domain")), self.idc(cap), self.title(cap), self.word(self.v(cap, "product_release_status")), cells))
        head = [L["id"], L["title"], L["product"]] + ["%s %s" % (n.stem, re.sub(r"\s*\(.*?\)", "", str(n.get("title", "")))) for n in cmps]
        legend = '<p class="lede">%s</p>' % " · ".join('%s %s' % (esc(n.stem), self.title(n)) for n in cmps)
        content = "%s<div class=\"cards\">%s</div><h3>%s</h3>%s%s" % (
            self.h2("50", L["competitors"]), cards or '<p class="lede">%s</p>' % esc(L["none"]), esc(L["matrix"]), legend,
            self.grid("g-cap", head, rows, sorted({self.v(n, "domain") for n in self.t("capability")})).replace('class="t"', 'class="t matrix"', 1))
        return self.section("50", "competition", self.counts((len(cmps), "competitor"), (len(rows), "capability")), content)

    def market(self):
        L = self.L
        rows = ['<tr data-g="%s">%s<td>%s</td><td>%s</td><td>%s</td>%s</tr>' % (
            esc(self.v(n, "durability")), self.idc(n), self.title(n), esc(self.say(self.v(n, "signal_type"))),
            self.word(self.v(n, "durability")), self.lvl(self.v(n, "confidence"))) for n in self.t("market-signal")]
        content = self.h2("60", L["market"]) + self.grid("g-ms", [L["id"], L["title"], L["stype"], L["dur"], L["conf"]], rows,
                                                         sorted({self.v(n, "durability") for n in self.t("market-signal")}))
        return self.section("60", "market", self.counts((len(rows), "market-signal")), content)

    def evidence(self):
        L = self.L
        rows = []
        for n in self.t("evidence"):
            url = self.v(n, "source_url", "")
            src = '<a href="%s" rel="noopener noreferrer">%s</a>' % (esc(url), esc(re.sub(r"^https?://(www\.)?", "", url).split("/")[0])) if re.match(r"^https?://", url) else esc(url)
            rows.append('<tr data-g="%s">%s<td>%s</td><td>%s</td><td>%s</td><td>%s</td>%s<td>%s</td></tr>' % (
                esc(self.v(n, "evidence_class")), self.idc(n), self.title(n), esc(self.say(self.v(n, "source_type"))),
                esc(self.say(self.v(n, "evidence_class"))), self.date(self.v(n, "published")), self.lvl(self.v(n, "confidence")), src))
        content = self.h2("70", L["evidence"]) + self.grid("g-ev", [L["id"], L["title"], L["srctype"], L["evclass"], L["published"], L["conf"], L["source"]],
                                                           rows, sorted({self.v(n, "evidence_class") for n in self.t("evidence")}))
        return self.section("70", "evidence", self.counts((len(rows), "evidence")), content)

    def quality(self):
        L = self.L
        m = self.manifest
        gates = ""
        if m:
            for key, lab in (("gates_passed", "passed"), ("gates_waived", "waived"), ("gates_failed", "failedg")):
                vals = m.get(key, []) or []
                if vals:
                    mark = {"passed": "completed", "waived": "completed-with-limitations", "failedg": "interrupted"}[lab]
                    gates += "<span>%s</span><span>%s</span>" % (self.word(mark).replace(esc(self.say(mark)), "%d %s" % (len(vals), esc(L[lab]))), esc(", ".join(vals)))
            lim = c.section_lines(m.fm.body, "Limitations")
            lim_html = '<h3>%s</h3><div class="prose">%s</div>' % (esc(L["limitations"]), self.tx.block("\n".join(l for l, _ in lim))) if lim else ""
        else:
            lim_html = ""
        qr = self.report("quality-report")
        content = "%s<div class=\"gates\">%s</div>%s%s" % (self.h2("80", L["quality"]), gates, lim_html,
                                                          '<h3>%s</h3><div class="prose">%s</div>' % (self.title(qr), self.tx.block(self.body(qr), 2)) if qr else "")
        return self.section("80", "quality", "<i>%s</i>" % esc(self.say(self.v(m, "status"))), content)

    def reports_part(self):
        items = "".join('<details class="rep"><summary>%s</summary><div class="prose">%s</div></details>' % (
            self.title(n), self.tx.block(self.body(n), 1)) for n in self.reports)
        return self.section("90", "reports", self.counts((len(self.reports), "report")), self.h2("90", self.L["reports"]) + (items or '<p class="lede">%s</p>' % esc(self.L["none"])))

    def register(self):
        groups = []
        for typ, label in self.T.items():
            notes = self.by.get(typ, [])
            if typ == "report":
                notes = self.reports
            elif typ == "research-run":
                notes = [self.manifest] if self.manifest else []
            if notes:
                groups.append("<h3>%s</h3>%s" % (esc(label), "".join('<a href="#%s"><b>%s</b><span>%s</span></a>' % (
                    esc(n.stem), esc(n.stem if typ not in ("report",) else n.get("report_kind", n.stem)), self.title(n)) for n in notes)))
        return self.section("99", "register", self.counts((len(self.sheets), "entry")), self.h2("99", self.L["register"]) + '<div class="reg">%s</div>' % "".join(groups))

    def sheet(self, n):
        L = self.L
        return ('<section class="sheet" id="%s" role="dialog" aria-modal="true" aria-labelledby="s-%s"><div class="pane"><div class="top">'
                '<a class="x" href="#">%s</a></div>%s</div></section>') % (esc(n.stem), esc(n.stem), esc(L["close"]), self.sheet_body(n, "s-"))

    def sheet_body(self, n, prefix, prose=True):
        L = self.L
        fields = []
        for key, value in n.fm.data.items():
            if key in HIDDEN or value in (None, [], ""):
                continue
            if isinstance(value, list):
                shown = ", ".join(self.tx.link(t) if t else esc(str(v)) for t, v in ((c.parse_link_value(v), v) for v in value))
            else:
                sv, t = str(value), c.parse_link_value(value)
                if t:
                    shown = self.tx.link(t)
                elif re.match(r"^https?://", sv):
                    shown = '<a href="%s" rel="noopener noreferrer">%s</a>' % (esc(sv), esc(sv))
                elif sv in MARK_OF or (self.lang == "de" and sv in WORDS_DE):
                    shown = self.word(sv)
                elif re.match(r"^\d{4}-\d{2}-\d{2}$", sv) or sv == "none":
                    shown = esc(sv) if sv != "none" else "–"
                else:
                    shown = esc(sv)
            fields.append("<dt>%s</dt><dd>%s</dd>" % (esc(self.field(key)), shown))
        back = sorted(self.backlinks.get(n.stem, []))
        groups = {}
        for b in back:
            groups.setdefault(self.index[b].type, []).append(b)
        linked = ('<div class="linked"><b>%s</b>%s</div>' % (esc(L["linked"]), "".join(
            "<p><span>%s</span><span>%s</span></p>" % (esc(self.T.get(t, t)), ", ".join(self.tx.link(x) for x in groups[t]))
            for t in TYPES["en"] if t in groups))) if back else ""
        route = self.route(n) if n.type in ("decision", "recommendation", "backlog-candidate") else ""
        sub = " · ".join(x for x in (esc(self.T.get(n.type, n.type or "")), self.word(self.v(n, "status")) if n.get("status") else "",
                                      ("%s %s" % (esc(L["conf"]), self.word(self.v(n, "confidence")))) if n.get("confidence") else "") if x)
        tag = "h2" if prose else "h3"
        return ('<%s class="title" id="%s%s"><b>%s</b><span>%s</span></%s><p class="sub">%s</p>%s<dl class="f">%s</dl>%s%s') % (
            tag, prefix, esc(n.stem), esc(n.stem), self.title(n), tag, sub, route, "".join(fields), linked if prose else "",
            '<div class="prose">%s</div>' % self.tx.block(self.body(n), 1) if prose else "")

    def appendix(self):
        notes = [n for n in self.t("decision") if n.get("status") == "proposed"] + self.t("recommendation")
        if not notes:
            return ""
        return '<section class="appendix" aria-hidden="true"><h2>%s</h2>%s</section>' % (
            esc(self.L["appendix"]), "".join('<div class="ap">%s</div>' % self.sheet_body(n, "p-", prose=False) for n in notes))

    def render(self):
        L = self.L
        parts = [self.notices(), self.recommendations(), self.prioritized("20", "gap", "gaps", "severity", L["sev"]),
                 self.prioritized("30", "opportunity", "opportunities", "strategic_alignment", L["align"]),
                 self.users(), self.competition(), self.market(), self.evidence(), self.quality(), self.reports_part(), self.register()]
        csp = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'"
        doc = ['<!DOCTYPE html>', '<html lang="%s"><head><meta charset="utf-8">' % self.lang,
               '<meta name="viewport" content="width=device-width,initial-scale=1">',
               '<meta http-equiv="Content-Security-Policy" content="%s"><meta name="referrer" content="no-referrer">' % csp,
               '<meta name="color-scheme" content="light dark"><title>%s · %s</title>' % (esc(self.product), esc(self.run)),
               "<style>", font_faces(), CSS,
               '@media print{@page{@bottom-left{content:"%s · %s";font:8pt sans-serif;color:#5d636c}@bottom-right{content:"%s " counter(page);font:8pt sans-serif;color:#5d636c}}}' % (
                   self.product.replace('"', "'").replace("\\", ""), self.run, L["page"]),
               "</style></head><body>", SYMBOLS, self.masthead(), self.rail(), "<main>", "\n".join(parts), self.appendix(), "</main>",
               '<footer><b>%s</b><span>%s</span></footer>' % (esc(self.run), esc(L["colophon"])),
               "".join(self.sheet(n) for n in self.sheets), "<script>", JS, "</script></body></html>", ""]
        return "\n".join(doc)


class _Parser(argparse.ArgumentParser):
    def error(self, message):
        self.print_usage(sys.stderr)
        print("%s: error: %s" % (self.prog, message), file=sys.stderr)
        raise SystemExit(2)


def main(argv) -> int:
    c.setup_stdio()
    ap = _Parser(prog="build-html-report.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("kb")
    ap.add_argument("--run", required=True)
    ap.add_argument("--lang", default="en", choices=sorted(LABELS))
    ap.add_argument("--product")
    ap.add_argument("--out")
    args = ap.parse_args(argv)
    if not c.RUN_ID_RE.match(args.run):
        ap.error("--run must look like RUN-YYYYMMDD-NN")
    kb = Path(args.kb)
    manifest = kb / "runs" / args.run / ("%s.md" % args.run)
    if not manifest.is_file():
        print("%s:1: ERROR HTML_RUN_MISSING no manifest for %s" % (c.posix(manifest), args.run))
        return 1
    report = Report(kb, args.run, args.lang, args.product)
    out = Path(args.out) if args.out else kb / "html" / ("%s.html" % args.run)
    c.write_text(out, report.render())
    print("wrote %s (%d detail sheets, %d reports)" % (c.posix(out), len(report.sheets), len(report.reports)))
    return 0


if __name__ == "__main__":
    sys.exit(c.run_main(main, sys.argv[1:]))
