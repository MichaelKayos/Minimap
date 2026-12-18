---
stage: verify
---
# 06: App-Einstellungen und Session-Vorlagen für mehrere Anbieter

**What to build:** Einen globalen Standard-Anbieter samt CLI-Status-Übersicht in den App-Einstellungen bereitstellen und Session-Vorlagen (`.minimap/templates/`) um optionale `provider`- und `model`-Vorgaben erweitern.

**Type:** task

**Blocked by:** 02, 05

**Status:** ready-for-agent

## Beschreibung

- **App-Einstellungen**: Neue Einstellung in `SETTINGS` (`src/shared/settings.ts`) für den Standard-Anbieter (`defaultProvider`), der im „Neue Session“-Dialog vorausgewählt ist (falls keine Vorlage einen anderen Anbieter vorgibt und der Anbieter verfügbar ist; sonst Fallback auf einen verfügbaren Anbieter).
- **CLI-Status-Übersicht**: In den Einstellungen werden alle registrierten Anbieter (Claude Code `claude`, Gemini `agy`) mit ihrem aktuellen Status als Wort und ggf. konkretem Hinweis (z. B. `agy login`) angezeigt.
- **Session-Vorlagen (`.minimap/templates/`)**: Optionale Frontmatter-Felder `provider` und `model` werden beim Lesen/Schreiben unterstützt (inkl. Valibot-Validierung, unbekannte Werte werden ignoriert), im Vorlagen-Editor bearbeitbar gemacht und im Start-Dialog vorausgefüllt (dort weiterhin überschreibbar). `docs/agents/issue-tracker.md` wird entsprechend ergänzt.

## Abnahmekriterien

- [x] Globaler Standard-Anbieter lässt sich in den App-Einstellungen wählen, wird dauerhaft gespeichert und im „Neue Session“-Dialog vorausgewählt.
- [x] Einstellungen zeigen den Verfügbarkeits- und Auth-Status aller Anbieter als Wort inkl. Login-Hinweis bei abgemeldetem `agy`.
- [x] Session-Vorlagen unter `.minimap/templates/` unterstützen optional `provider` und `model` beim Lesen, Schreiben, im Vorlagen-Editor und beim Starten (im Dialog überschreibbar).
- [x] Bestehende Vorlagen ohne `provider`/`model` funktionieren unverändert weiter.
- [x] Unit-Tests decken Settings, Vorlagen-Parser/-Writer und Dialog-Vorbefüllung ab; `npm run check` und `npm run quality:change` sind grün.

## Comments

- Commits: `6e462b793`, `8640a8af0`, `8faf9b9ba` — gebaut in Welle 5, Prüfung am Ende.
- Gesamtprüfung & Review-Fixes (`51fbb299c`, `6b531f785`, `1ae8e61c1`, `6e47d1975`): `format:check`, `typecheck`, `oxlint`, `eslint .`, alle 1331 Unit-/Lint-Testdateien (`npm test --coverage`), `build`, `budget`, `npm run quality:change -- --base 607506466` (0 Befunde) sowie Fake-E2E grün. Manuell prüfen: Standard-Anbieter in den Einstellungen umstellen, App neu laden und Vorlage mit `provider: gemini` im Start-Dialog überschreiben.
