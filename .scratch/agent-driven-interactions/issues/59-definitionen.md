---
stage: verify
---

# 59: Komponenten über MCP definieren und versionieren

**What to build:** Erweitere den lokalen Katalog um define_component mit validate und save. Nutze strikte Valibot-Schemas, unveränderliche Versionen und den bestehenden Berechtigungsrahmen.

**Type:** task

**Blocked by:** 13, 23, 42

**Status:** needs-triage

Plan: [E12, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 59](../specs/uebergabe.md#auftrag-59) · [Prüfwege](../prototype/auswahlseiten/index.html#baukasten) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs define` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Zusätzlich die Negativfälle aus component-check.mjs prüfen.

## Abnahmekriterien

- [x] Die Beispieldefinition lässt sich prüfen, speichern und mit gleicher Version idempotent wiederholen. Geänderte Inhalte unter derselben Version liefern conflict. validate hinterlässt keinen Eintrag.
- [x] Unbekannte Felder, Skripte, Rechte, Antworten, doppelte Feld- oder Options-IDs und Größenüberschreitungen werden vor der Speicherung mit Feldpfad und Regel abgelehnt.
- [x] Suche und Abruf zeigen nur berechtigte Definitionen mit ID, Herkunft und Version. Projekt- oder Teamveröffentlichung verlangt die Bereinigungsprüfung aus 23. Keine automatischen Schreibrechte.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/main/interaction-mcp/define-component.test.ts:52`, `:64`, `:86`, `component-library.test.ts:50`. 2 Negativtabelle mit Pfad und Regel, nichts gespeichert (`define-component.test.ts:128-223`). 3 Suche und Abruf nur in der eigenen Umgebung mit ID, Herkunft und Version (`define-component.test.ts:267`, `:330`), keine Schreibrechte über die Eingabe (`:256`). Entscheidung: Definitionen haben nur Herkunft „own“ (Q95); ein Weg zu Projekt oder Team besteht für Komponenten nicht, Vorlagen aus einer Komponente sperrt die Bereinigung aus 23 mit `component_definition` (I5, `tests/unit/shared/interactions/templates/library.test.ts:97`). Bitte im Review bestätigen, dass das die Bereinigungspflicht erfüllt. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
