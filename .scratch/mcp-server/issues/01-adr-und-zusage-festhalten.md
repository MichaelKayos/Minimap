---
stage: verify
---

# 01: ADR und Zusage festhalten

**What to build:** Ergebnis des Grillings vom 2026-12-18 festhalten: Spec mit Q1–Q21, ADR 0028, Ausnahme in `PRODUCT.md`, Begriffe im Glossar, Tickets 02–12; nach dem Merge von PR #49 auch `docs/erweiterungs-api.md` ergänzen.

**Type:** grilling

**Status:** ready-for-human

Plan: [spec.md](../spec.md), Q1–Q21.

## Abnahmekriterien

- [x] `.scratch/mcp-server/spec.md` mit Frontmatter (`title`, `description`, `epic: "integrations"`), Ausgangslage, Nicht im Umfang und den Entscheidungen Q1–Q21, je mit Grund.
  - Prüfung: review · Jede Entscheidung des Nutzers steht als Q-Nummer mit einem Satz Grund · manual
  - Beleg: manuell · Spec auf Branch `docs/mcp-server` angelegt
- [x] ADR 0028 „Eigene Einträge in Projektdateien von Agenten“: nur der eigene Eintrag, nur auf Klick, Diff vorher, entfernbar; Hooks und `settings.json` von Claude bleiben unberührt.
  - Prüfung: critical · Die Ausnahme ist eng gefasst und nennt, was unberührt bleibt · manual
  - Beleg: manuell · `docs/adr/0028-eigene-eintraege-in-projektdateien-von-agenten.md`
- [x] `PRODUCT.md` nennt die Ausnahme in der Zusage „Restrained toward Claude Code“ in einem Satzteil mit Verweis auf ADR 0028.
  - Prüfung: critical · Zusage und ADR widersprechen sich nicht · manual
  - Beleg: manuell · `PRODUCT.md`, Abschnitt „Capabilities and Constraints“
- [x] `GLOSSARY.md` kennt *MCP-Endpunkt* und *Projekteintrag*.
  - Prüfung: standard · Begriffe im Stil des Glossars, mit _Avoid_ · manual
  - Beleg: manuell · `GLOSSARY.md`
- [x] Tickets 02–12 im Format von `docs/agents/issue-tracker.md`, mit Prüfung je Kriterium.
  - Prüfung: review · Jedes Ticket hat What to build, Type, Status, Kriterien mit Prüfung · manual
  - Beleg: manuell · `.scratch/mcp-server/issues/`
- [x] Nach dem Merge von PR #49: `docs/erweiterungs-api.md` („Keine Hooks, kein Eintrag in `.mcp.json`, keine Änderung an der Konfiguration von Claude Code.“) nennt die Ausnahme nach ADR 0028; die Sperrliste der Erweiterungs-API (erweiterungen Q6) bleibt.
  - Prüfung: critical · Doku der Erweiterungs-API und ADR 0028 widersprechen sich nicht · manual
  - Beleg: manuell · `docs/erweiterungs-api.md`, Abschnitt „Werkzeuge für Agenten über MCP“: Ausnahme nach ADR 0028 (nur eigene Einträge, nur auf Klick, nie über die Erweiterungs-API), Sperrliste erweiterungen Q6 unverändert genannt · gebaut mit mcp-server/04

## Comments
- 2026-12-18, Übergabe: Alle Kriterien abgehakt (Spec, ADR 0028, PRODUCT.md, Glossar, Tickets 02–12, `docs/erweiterungs-api.md`). Nach den Regeln für Wegfindungstickets würde ein Grilling sich selbst schließen; auf Wunsch bleibt es offen und steht mit dem Bau in der Prüfspalte (`stage: verify`), Status unverändert. Schlussprüfung des Zweigs: siehe die Kommentare in 03–11 (HEAD 21631e299, alles grün bis auf zwei E2E-Flakes ohne Bezug).
