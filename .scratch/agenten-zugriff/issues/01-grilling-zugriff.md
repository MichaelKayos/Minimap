---
stage: verify
---

# 01: Grilling: Zugriff von Agenten auf Ansicht, Blick und Steuerung

**What to build:** Die offenen Entscheidungen D1–D7 der [Agenten-API](../specs/agenten-api.md) und E1–E10 der [Spec](../spec.md) mit dem Nutzer klären und als Q-Liste in der Spec festhalten; D4 beantwortet zugleich [architecture/116](../../architecture/issues/116-grilling-live-zugriff.md).

**Type:** grilling

**Status:** ready-for-agent

## Abnahmekriterien

- [x] D1–D7 sind entschieden oder ausdrücklich vertagt, zuerst D1 (Wörter Agent, Session, Chat) und D3 (Freigabe für fremde Agenten).
  - Prüfung: review · Jede D hat eine Antwort oder „vertagt“ mit Grund · manual
  - Beleg: manuell · Q1–Q7 in der Spec, Grilling mit dem Nutzer am 2026-12-20
- [x] architecture/116 ist mit Verweis auf die Antworten triagiert, und agents-actors-and-personas/39 kennt die Entscheidung zu D1.
  - Prüfung: standard · Kommentar in beiden Tickets · manual
  - Beleg: manuell · Kommentar in architecture/116 und agents-actors-and-personas/39
- [x] E1–E10 sind entschieden oder ausdrücklich vertagt, jede mit Begründung, in der Spec als Q1 ff.
  - Prüfung: review · Jede E hat eine Antwort oder „vertagt“ mit Grund · manual
  - Beleg: manuell · Q8–Q15 in der Spec
- [x] Die Begriffe Minimap-Agent, Aufrufer, Ansicht, Blick und Zugriff stehen mit Abgrenzung in `GLOSSARY.md`.
  - Prüfung: standard · Einträge vorhanden, keine Doppelung zu „Seite“ und „Verbindung“ · manual
  - Beleg: manuell · `GLOSSARY.md`: Minimap-Agent, Mini-Brain, Big-Brain, Gedanke, Takt, Agenten-API, Aufrufer, Ansicht, Blick, Zugriff; Chat und Agentenprofil ergänzt
- [x] Die Tickets 02–17 sind an die Antworten angepasst (Kriterien, Blocker, gestrichene Tickets als `wontfix`).
  - Prüfung: review · Kein Ticket widerspricht einer Antwort · manual
  - Beleg: manuell · 07 geteilt in 07 (Kern) und 17 (Oberfläche), 15 um Client-Token, triagiert nach [Umsetzungsplan](../specs/anwendungsfall-1-plan.md)

## Comments

- 2026-12-20: Gegrillt, alle Vorschläge angenommen; Q3 (Client-Token) und Q12 (Studio nach Spike) wie vorgeschlagen. Ergebnis in [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md).
- 2026-12-20: `npm run check` (mit `MINIMAP_TEST_WORKERS=4`) scheiterte am ersten Schritt (Abhängigkeiten): In diesem Worktree fehlt `node_modules`, `npm error missing: happy-dom@21.0.4 … vue@3.5.47`, Exitcode 1. Die Änderung ist nur Markdown; die Kriterien sind manuell belegt. Kein CI-Lauf, nichts gepusht.
