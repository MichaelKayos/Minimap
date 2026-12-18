# HTML-Vorschau: Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Ziel:** `.html`/`.htm`-Dateien der Umgebung laufen in der Vorschau wie im Browser, mit Skripten, abgeschottet von der App.

**Aufbau:** Der Hauptprozess liefert die Datei über ein eigenes Schema `minimap-preview:` mit eigener CSP aus. Die Adresse trägt ein Ticket statt eines Pfads. Die Vorschau zeigt sie in `<iframe sandbox="allow-scripts allow-forms">`; ein Wächter für `will-frame-navigate` hält den Rahmen bei seiner Adresse und meldet Links nach außen an die Oberfläche.

**Technik:** Electron 45.5 (`protocol.handle`, `will-frame-navigate`, `WebFrameMain.executeJavaScript`), Vue 3, TypeScript, valibot-Vertrag, vitest, wdio-E2E.

**Spec:** [spec.md](html-vorschau.md). Wer ein Ticket umsetzt, liest beides.

## Für alle Tickets

- `sandbox` am `iframe` ist genau `allow-scripts allow-forms`. Nie `allow-same-origin`, `allow-popups`, `allow-modals`, `allow-downloads`, `allow-top-navigation`. Kein `allow`-Attribut.
- CSP der Antwort, wörtlich: `sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'`. Ursprünglich stand am Ende `webrtc 'block'`; Electron 45 kennt die Direktive nicht und meldet sie nur als unbekannt, darum fiel sie in infrastructure/27 weg (WebRTC: ADR 0018, dateien/33).
- CSP der App (`src/renderer/index.html`): Es kommt nur `frame-src minimap-preview: http: https:` dazu (Entscheidung des Nutzers, 9. Dezember 2026; Grund in Spec 4.1). `tests/lint/csp-der-app.test.ts` hält sie fest.
- Grenze der gerenderten Ansicht: 20 MB (`PREVIEW_HTML_BYTES`). Quelltext bleibt bei `PREVIEW_TEXT_BYTES`.
- Jeder sichtbare Text steht im Katalog, deutsch und englisch (`src/shared/i18n/{de,en}/files.ts`; `tests/lint/feste-texte.test.ts` prüft das).
- Kommentare, Doku, Tickets und Commit-Texte deutsch. Begriffe nach `GLOSSARY.md` („Umgebung“, nicht „Workspace“).
- `process.platform` nur unter `src/main/app/`.
- Nach jedem Ticket: `npm run typecheck`, `npm run lint`, `npm test` grün; Ticket schließen wie in `docs/agents/issue-tracker.md`. Die volle E2E läuft einmal, in Ticket 05.
- Eigener Zweig `html-vorschau` vom aktuellen Stand (`codex/windows-diagnostics`).

## Dateien

| Datei | Aufgabe | Ticket |
|---|---|---|
| `src/shared/preview-frame.ts` (neu) | Schema, Adresse bauen und lesen, „ist HTML“ | 01 |
| `src/shared/explorer.ts` | `PREVIEW_HTML_BYTES`, Felder an `FilePreview`, `PreviewLinkRequest` | 01, 02 |
| `src/main/explorer/preview-tickets.ts` (neu) | Tickets ausstellen, finden, beenden | 01 |
| `src/main/explorer/preview-frame.ts` (neu) | Datei lesen, Antwort mit Kopfzeilen, Schema anmelden | 01 |
| `src/main/explorer/preview.ts` | `tooLargeToRender`, gemeinsames Öffnen | 01 |
| `src/main/explorer/preview-watch.ts` | Ticket je Hälfte, Adresse im Update | 01 |
| `src/main/window-guards.ts` | Regel für die Navigation der Rahmen | 02 |
| `src/main/explorer/preview-frame-guard.ts` (neu) | Wächter am Fenster, Link-Anfrage melden, später Klick-Wächter | 02, 04 |
| `src/shared/contract/preview.ts` | Ereignis `linkRequested` | 02 |
| `src/renderer/src/preview/html-mode.ts` (neu) | Was die Vorschau bei HTML zeigt | 03 |
| `src/renderer/src/components/HtmlView.vue` (neu) | Der Rahmen | 03 |
| `src/renderer/src/components/FilePreview.vue` | Umschalter, Leiste | 03 |
| `tests/e2e/…`, `docs/adr/0016-…` (0009 war vergeben), `GLOSSARY.md`, `README.md`, `docs/user-flows.md` | Nachweis und Doku | 05 |

## Tickets, in dieser Reihenfolge

1. [01 Ausliefern](../issues/15-ausliefern.md)
2. [02 Navigation und Links](../issues/16-navigation-und-links.md), braucht 01
3. [03 Anzeigen](../issues/17-anzeigen.md), braucht 01 und 02
4. [04 Links mit `target="_blank"`](../issues/18-links-in-neuem-fenster.md), braucht 03
5. [05 Nachweis, Doku, Abschluss](../issues/19-nachweis-und-doku.md), braucht 01 bis 04

## Worauf die Review achtet

Fälle, die die Spec nicht nennt und die jemanden treffen, der die App benutzt. Der Test steht jeweils im genannten Ticket.

1. **Leere Datei oder nur ein Fragment ohne `<!doctype>`:** Der Rahmen bleibt weiß, kein Fehler, der Umschalter geht weiter. (01: Antwort 200 mit leerem Inhalt.)
2. **Ein Agent ersetzt die Datei, während sie offen ist** (löschen, neu anlegen): Der Rahmen kommt mit dem neuen Inhalt zurück, das Ticket bleibt dasselbe, die Version steigt. (01)
3. **Dateiname mit Leerzeichen, Umlauten, `#` oder `?`:** lädt wie jede andere, weil die Adresse nur das Ticket trägt. (01)
4. **Dieselbe Datei in beiden Hälften:** zwei Tickets; die Leiste für einen Link erscheint nur in der Hälfte, aus der er kam. (01, 02)
5. **Ein Skript ruft `location.assign` in einer Schleife:** Die Oberfläche bekommt höchstens fünf Anfragen je zehn Sekunden, der Rest verfällt. (02)
