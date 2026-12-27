---
stage: verify
---

# 22: Clickdummy klein und im Ausschnitt

**What to build:** Ein gebauter Clickdummy ist eine tragbare Datei von wenigen MB und zeigt seinen Ausschnitt (Seite oder Komponente im Designsystem), nicht die ganze App; die ganze App nur ausdrücklich. Der Build ist schnell und sagt, was ihn groß macht.

**Type:** improvement

**Status:** ready-for-human

Plan: [Clickdummy-Werkbank](../specs/clickdummy-werkbank.md); baut auf [16](16-clickdummy-statischer-build.md) auf.

## Was passiert

`clickdummy:build` legte mit `codeSplitting: false` jeden dynamischen Import in die Datei: alle über 200 Sprachen von Shiki (in der Seite und im Arbeits-Thread der Vorschau noch einmal), KaTeX-Schriften in drei Formaten und alles, was ein `root` mit `App.vue` erreicht. Gemessen: `mcp-server/einstellungen` 27,4 MB in 82 s, `workflow-board/anforderungen-importieren` 27 MB.

## Abnahmekriterien

- [x] Shiki färbt im Clickdummy nur eine kleine Liste von Sprachen; alle anderen kennt er weiter und zeigt sie ohne Farben, ohne Fehler.
  - Prüfung: standard · Unit-Test `tests/unit/scripts/clickdummy-klein.test.ts` (Sprache `c` außerhalb der Liste) · manual
- [x] Schriften liegen nur als woff2 in der Datei, das Skript gepackt (gzip, beim Öffnen entpackt); die Datei öffnet über `file:///` in Chromium und WebKit.
  - Prüfung: critical · `tests/web/clickdummy-static.web.mjs` grün in beiden Browsern · manual
- [x] Der Build nennt Größe, Bauzeit und die größten Teile und scheitert über dem Budget (4 MB, mit `--app` 8 MB) mit den Ketten der Importe; hängt der Clickdummy `App.vue` ein, sagt er es.
  - Prüfung: standard · Unit-Test `budgetVerdict` · manual
- [x] Skill `ui-clickdummy` und `docs/howto/clickdummy.md` machen den Ausschnitt zur Vorgabe und `--app` zur Ausnahme.
  - Prüfung: standard · Diff · manual

## Comments

- 2026-12-20: Gemessen nach der Änderung (Windows, Rechner ausgelastet): `beispiel` 0,8 MB in 10 s; `mcp-server/einstellungen` 4,9 MB in 28 s (vorher 27,4 MB in 82 s), braucht `--app`, weil `root` über `App.vue` geht; `workflow-board/anforderungen-importieren` 4,9 MB mit `--app`; Pilot `hotkeys-anzeigen/uebersicht` 4,9 MB mit `--app` (`test:web`, `checks.yml`, `flakes.yml` bauen ihn so). `tests/web/clickdummy-static.web.mjs` 10 von 10 grün in Chromium und WebKit; der Dev-Server (`npm run clickdummy -- beispiel`) lädt ohne Fehler.
- Bestehende Clickdummies mit `App.vue` als `root` bauen ohne `--app` nicht mehr; die Meldung nennt den Grund.
