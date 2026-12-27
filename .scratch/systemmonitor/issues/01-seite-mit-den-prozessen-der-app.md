---
stage: verify
---
# 01: Seite „Systemmonitor“ mit den Prozessen von Electron

**What to build:** Eine app-weite Seite im Hauptbereich zeigt die Prozesse von Electron (Hauptprozess, Fenster, GPU, Hilfsprozesse, Worker) mit CPU, Speicher, Art als Wort, Summe und einem Verlauf von 60 s, alle 2 s aktualisiert, solange sie sichtbar ist.

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md).

## Abnahmekriterien

- [x] Werte über einen Port (Adapter mit `app.getAppMetrics()` unter `src/main/adapters/electron/`), nicht aus `diagnostics.ts` kopiert; Ersatz in `tests/fakes/` und Beispieldaten für `dev:web`.
- [x] Vertrag `monitor.*` mit Schemas; Abo über `poll`, das endet, wenn die Seite zu ist oder das Fenster verborgen (Test mit falscher Uhr: keine Messung ohne Abo).
- [x] Seite im Register `pages.ts` und `MainPages.vue`; Eintrag im Menü „Diagnose“, Befehl im Register mit Kürzel (Rezept `docs/howto/menuebefehl-mit-kuerzel.md`).
- [ ] Texte de und en; Werte und Art als Wort, keine Farben für Bewertungen; Tastatur vollständig, Tabelle mit Überschriften für Screenreader.
- [x] Live geprüft mit `npm run live`.

## Comments

2026-12-16: Gebaut in Welle 1, Prüfung am Ende (Commits f6d0a9560, 181d5abd4, cf00a5de6). check:fast gegen origin/main grün (9644 bestanden, 25 übersprungen). Kriterium „live geprüft“ steht aus (Orchestrator am Ende). Auslegungen zur Abnahme: Kürzel Strg+Umschalt+J (M, P, S, T, U vergeben); Prozesse aus `utilityProcess.fork` heißen „Hilfsprozess“, die übrigen Dienste von Chromium „Worker“; jeder Renderer gilt als „Fenster“, auch Seiten im Studio. Die Seite wird direkt importiert (Fokus auf der Überschrift), `npm run budget` zeigt am Ende, ob der Einstieg reicht. Im Vertrag nur `minValue(0)` statt `finite`, endliche Werte sichert der Adapter.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: 30845eed0 (Messung je Takt nur bei sichtbarem Fenster, `WindowRegistry.pageShown`), de24fe1c7 (Tabellen ohne Duplikate). Offen: Kriterium 4 (Tastatur vollständig und Screenreader-Überschriften nicht von Hand geprüft). Live gesehen: Hauptprozess, Fenster, GPU, Worker mit CPU, Speicher und Summe; auffällig: „Claude Code (Hintergrunddienst)“ wird in der Spalte abgeschnitten. Von Hand: Kürzel Strg+Umschalt+J (natives Menü; Aufruf über die Suche geht), schmale Breiten.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
