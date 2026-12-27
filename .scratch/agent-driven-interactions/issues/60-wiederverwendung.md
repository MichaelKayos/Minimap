---
stage: verify
---

# 60: Eigene Komponenten ohne Zusatzcode verwenden

**What to build:** Rendere registrierte Komponenten anhand der Definition. Binde die fünf Feldtypen, Versionsauswahl und Antwortvorschau in Chat, Terminal-Link und Katalog ein.

**Type:** task

**Blocked by:** 46, 59, native-agent-sessions/47

**Status:** needs-triage

Plan: [E12, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 60](../specs/uebergabe.md#auftrag-60) · [Prüfwege](../prototype/auswahlseiten/index.html#baukasten) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs component` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Zusätzlich die Negativfälle aus component-check.mjs prüfen.

## Abnahmekriterien

- [x] Zwei Verwendungen derselben Version mit unterschiedlichen Gegenständen haben getrennte Interaktions-IDs und leere Erstantworten. Die ursprüngliche Fassung bleibt nach einer neuen Version verfügbar.
- [x] Der Host akzeptiert nur definierte Pflicht- und optionale Felder, gültige Options-IDs und endliche Zahlen. Null bleibt erhalten. Unbekannte Werte, Entwürfe und Rechte werden nicht übertragen.
- [x] Ein E2E-Test reicht von define_component bis zum bestätigten Ereignis. Ein weiterer prüft Abbruch und Wiederaufnahme nach Neustart ohne automatischen Versand. Aktive Typen werden ausschließlich bei verfügbarer Implementierung angeboten.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/main/interaction-mcp/component-use.test.ts:61`, `:101`. 2 `tests/unit/shared/interactions/quick/component.test.ts:54-115` („Null“ als Zahl 0 gelesen). 3 E2E `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/eigene-komponente-beantworten.e2e.mjs:98` von define_component über `minimap-interactions` bis „Zugestellt“ (Q96, 77c6b8ab8), Abbruch und Wiederaufnahme nach Neustart ohne Versand `:200`, aktive Typen nur mit Implementierung `component-use.test.ts:196`. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
