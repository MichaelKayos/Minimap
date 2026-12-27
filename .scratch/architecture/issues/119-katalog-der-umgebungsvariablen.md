---
stage: verify
---
# 119: Katalog der Umgebungsvariablen

**Früher:** `architecture/119`

**What to build:** Ein Katalog aller `MINIMAP_*`-Variablen als Valibot-Schema, einmal am Start am Rand gelesen und als Teil weitergereicht; ein Lint verbietet `process.env` außerhalb davon und der Adapter, die es für Kindprozesse brauchen.

**Type:** task

**Status:** ready-for-agent

Plan: [12-Factor](../specs/twelve-factor.md), [docs/twelve-factor.md](../../../docs/twelve-factor.md).

## Abnahmekriterien

- [x] Jede heutige Variable steht im Katalog mit Zweck, Vorgabe und Art (Entwicklung, Test, Diagnose); Liste in `docs/twelve-factor.md` oder daneben.
- [x] Ungültig fällt auf die Vorgabe mit einer Zeile im Protokoll; unbekanntes `MINIMAP_*` gibt eine Warnung; Werte mit Geheimnissen stehen nie im Protokoll (Test).
- [x] Keine Einstellung für Nutzer über Umgebungsvariablen.
- [x] Lint mit Test unter `tests/lint/`; `PATH` und die Umgebung der Kindprozesse bleiben in ihren Adaptern.

## Comments

2026-12-16: Gebaut in Welle 1, Prüfung am Ende (Commits 7c72d1571, 091e2cc6f, 87d5d3e3f, 0bb3ec402). check:fast grün. Abweichung: `MINIMAP_LANGUAGE` wird bei jeder Frage neu gelesen (`fixedLanguage`), weil der E2E-Treiber die Variable im laufenden Prozess setzt; die Warnung für unbekannte Variablen steht bis architecture/120 als `info`.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: keine für dieses Ticket. Von Hand bleibt nichts.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
