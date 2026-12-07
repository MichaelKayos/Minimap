# 03: fallow berichtend einführen

**What to build:** fallow prüft toten Code, Duplikate und Komplexität über `npm run quality`, lokal und in CI, zunächst nur berichtend; der erste Bericht liegt unter `research/fallow/`.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `fallow` ist als `devDependency` exakt gepinnt (ohne `^`) installiert; kein neuer Eintrag in `allowScripts` ohne Begründung.
- [ ] Eine fallow-Konfiguration im Repo kennt die Einstiegspunkte von Main, Preload und Renderer, die Vue-Dateien, Tests, Skripte und die E2E-Konfigurationen.
- [ ] `npm run quality` führt alle Analysen aus: ungenutzte Dateien, Exporte, Typen und Abhängigkeiten, Duplikate, Komplexität/Health.
- [ ] `npm run check` und `checks.yml` (eigener Schritt) führen `quality` aus, ohne bei Befunden abzubrechen.
- [ ] Läuft unter Windows und macOS (lokal oder in CI geprüft).
- [ ] Der erste vollständige Bericht liegt unter `.scratch/codebase-quality/research/fallow/` als Grundlage für Ticket 05.

## Comments

Entscheidungen dazu stehen in `../spec.md` („Umfang“, „Einführung“, „Grenzen“). Blockierend wird fallow erst in Ticket 06.
