---
resolved_from: ready-for-agent
stage: verify
---

# 18: Gemeinsamer Vertrag für Agent-Provider

**What to build:** Ein providerneutraler Port mit den Fähigkeiten *Sessions* und *Turns*, hinter dem Claude Code beide heutigen Wege bedient und Codex später andockt; Inbox, Autopilot und Sessions sprechen nur noch mit ihm.

**Type:** task

**Blocked by:** 03

**Status:** resolved

Plan: [spec.md](../spec.md), Q6, Q9, Q24, Q33, Q34; `docs/adr/0007`, `0015`; heutige Ports `src/main/ports/claude-cli.ts`, `src/main/ports/claude-data.ts`.

## Abnahmekriterien

- [x] ADR „Ein Vertrag für Agent-Provider“: zwei Fähigkeiten, was je Provider gemeldet wird, warum TanStack AI (oder der eigene Adapter) nur hinter dem Port steht.
- [x] Port in `src/main/ports/` mit den Fähigkeiten *Sessions* (starten, fortsetzen, übernehmen, auflisten, stoppen, entfernen, Transkript lesen) und *Turns* (Turn mit neuer oder fortgesetzter Session, Rechteprofil, strukturiertes Ergebnis, Ereignisse während des Turns, Abbruch); ein Provider meldet seine Fähigkeiten und seinen Anmeldezustand.
- [x] Typen, Ereignisse eines Turns und Gründe als Schemas in `src/shared/` (geschlossene Menge, Ergebnisse statt Ausnahmen); keine Typen von TanStack AI, Agent SDK oder `claude` über den Port.
- [x] Der Claude-Provider setzt *Sessions* mit dem heutigen `ClaudeCli`/`ClaudeData` um, ohne Verhaltensänderung; die bestehenden Tests bleiben grün.
- [x] Rechteprofile (`read-only`, `edit`, `full`) sind Teil des Vertrags; kein Provider kann sie auf „alles erlauben“ abbilden (Q9).
- [x] Anmeldung nur über den Provider selbst; der Vertrag kennt keinen API-Key (Q24).
- [x] Vertragstests, die gegen jeden Provider laufen (zuerst Claude und ein Ersatz-Provider); ESLint lässt TanStack AI und das Agent SDK nur in ihrem Adapter zu (Tabelle in `docs/architecture.md` ergänzt).

## Comments

- Providervertrag, Valibot-Schemas, ADR und Einbindung der bisherigen Sessions gebaut. Die Tests verwenden ausschließlich Ersatz-CLI und Ersatz-Provider. Die Claude-Turns folgen in 09.
- Die erste lokale Typprüfung meldete eine ES2023-inkompatible Test-Hilfsfunktion, die erste Prüfung der Importregel eine verschachtelte Musterkonfiguration. Beide Stellen wurden korrigiert.
- `npm run check:fast`: Typprüfung und oxlint ohne Befund. 189 Testdateien mit 2579 bestandenen und vier übersprungenen Tests. Drei unbehandelte Fehler `ReferenceError: FontFace is not defined` in `EnvironmentView.worktrees.test.ts` führen zu Exit 1. Der gleiche Einzelfall scheitert im unveränderten Projektcheck­out ebenfalls dreimal an `FontFace`.
- ESLint für die geänderten Dateien meldete zunächst einen ungenutzten Typimport in `shared/claude/claude-cli.ts`; der Import wurde entfernt.

- Vertrags-, Session- und Ersatz-Provider-Tests bestanden. Der direkte Claude-Turn-Adapter benutzt keine TanStack- oder Agent-SDK-Typen über den Port.

- CI zu `16ca08c5`: Der Web-Rauchtest für Karten- und Tabellenansicht scheitert unter Windows und macOS mit Node 26 am Statusfilter „1 läuft“. Der gleiche Timeout am selben Selektor in `tests/web/smoke.web.mjs:52` ist in Chromium auf `a4278d35` reproduziert. Die unveränderte Web-Fixture liefert drei laufende Sessions. [Prüfjobs](https://github.com/MichaelKayos/Minimap/actions/runs/48838176593).

- Nachprüfung auf `427124dc`: Alle elf Provider-Tests bestanden. Der Vertrag kapselt weiterhin Anmeldung, Sessions und Turns. Die Aufrufe für die Inbox bleiben hinter dem Provider-Port. 03 ist geschlossen. Abnahme bestanden.
