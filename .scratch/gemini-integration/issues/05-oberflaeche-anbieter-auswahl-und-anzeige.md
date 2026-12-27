---
stage: verify
---
# 05: Oberfläche — Anbieter-Auswahl beim Start sowie Anzeige in Baum, Raster und Details

**What to build:** Die am Clickdummy abgenommene Benutzeroberfläche für Multi-Provider umsetzen: Anbieter-Auswahl („Claude“ / „Gemini“) überall beim Session-Start sowie Anbieter-Icon im Baum und Anbieter-Badge im Raster und in den Details.

**Type:** task

**Blocked by:** 02, 04

**Status:** ready-for-agent

## Beschreibung

Umsetzung gemäß den abgenommenen Entscheidungen aus `.scratch/gemini-integration/spec.md` und dem Clickdummy (`.scratch/gemini-integration/prototype/gemini-integration/clickdummy.html`):

- **Überall beim Session-Start** (Dialog „Neue Session“, Board/Tickets/Features/Epics, Datei-Explorer, Worktrees, Einrichtungs-Session): Segment-Auswahl zwischen „Claude“ und „Gemini“ (nicht „Antigravity“) mit Verfügbarkeitsstatus; dynamische Start-Optionen je Anbieter (für Gemini: Modell, Modus `auto`/`accept-edits`/`plan`, Aufwand `effort`); bei Ticket-Vorgabe erscheinen Anbieter und Optionen in der eingeklappten Zusammenfassungszeile.
- **Erkennbarkeit**: Im Session-Baum (Seitenleiste) ein kompaktes **Anbieter-Icon**; im Raster (Kacheln) und in den Session-Details ein neutrales **Anbieter-Badge mit Wort** („Claude“ / „Gemini“), ohne Status-Farben zu belegen.
- **i18n**: Alle sichtbaren Texte vollständig im Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`.

## Abnahmekriterien

- [x] An jedem Einstiegspunkt zum Starten einer Session ist der Anbieter („Claude“ / „Gemini“) samt anbieterspezifischen Optionen wählbar; nicht verfügbare Anbieter sind klar als Wort markiert und blockieren nicht den Start mit verfügbaren Anbietern.
- [x] Der Session-Baum zeigt das kompakte Anbieter-Icon; Raster-Kacheln und Session-Details zeigen das neutrale Anbieter-Badge mit Wort („Claude“ / „Gemini“).
- [x] Bei Ticket-Vorgabe zeigt die eingeklappte Optionen-Zeile Anbieter und gewählte Optionen an und lässt sich zum Anpassen aufklappen.
- [x] Alle UI-Texte liegen auf Deutsch und Englisch im i18n-Katalog; feste Farben/Abstände nutzen ausschließlich Design-Tokens (`tokens.css`).
- [x] Komponenten- und Unit-Tests decken Anbieter-Wechsel, Options-Anzeige und Erkennbarkeit ab.
- [x] `npm run check` und `npm run quality:change` sind grün.

## Comments

- Commits: `d4bc437af`, `bc6b4da78` — gebaut in Welle 4, Prüfung am Ende.
- Gesamtprüfung & Review-Fixes (`51fbb299c`, `6b531f785`, `1ae8e61c1`, `6e47d1975`): `format:check`, `typecheck`, `oxlint`, `eslint .`, alle 1331 Unit-/Lint-Testdateien (`npm test --coverage`), `build`, `budget`, `npm run quality:change -- --base 607506466` (0 Befunde) sowie Fake-E2E grün. Manuell prüfen: neue Screens gegen Clickdummy (`clickdummy.html`) bei 1280 px und 1030 px.
