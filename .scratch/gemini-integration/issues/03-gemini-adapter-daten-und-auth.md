---
stage: verify
---
# 03: Gemini-Adapter — Verfügbarkeit, Auth, Modelle und lokale Konversationen

**What to build:** Einen neuen Adapter unter `src/main/adapters/gemini-provider/` implementieren, der `AgentProvider` für `id: 'gemini'` bereitstellt und `agy`-Verfügbarkeit, Auth-Status, Modelle, gespeicherte Unterhaltungen sowie Transkripte passiv ausliest.

**Type:** task

**Blocked by:** 01, 02

**Status:** ready-for-agent

## Beschreibung

- Adapter unter `src/main/adapters/gemini-provider/` gemäß `docs/architecture.md` (nur Ports und `shared` importieren, Ergebnisse als `SessionResult`/`Refused` statt Exceptions, Valibot-Schemas für alle CLI-Ausgaben und JSONL-Dateien).
- Implementiert `authStatus()`, Modell-Abfrage (`agy models`), Auflisten gespeicherter Unterhaltungen (`listSessions`) mit Zuordnung zum Arbeitsordner (`cwd`), sowie `TranscriptIndex` / `SessionMetadata` für Verlauf (Leseansicht), Änderungsbeobachtung und Status-Erkennung.
- Grundsatz „zurückhaltend gegenüber `agy`“: keine Änderungen an `~/.gemini/antigravity-cli/settings.json`, keine Hooks oder Plugins installieren.

## Abnahmekriterien

- [x] `src/main/adapters/gemini-provider/` implementiert `AgentProvider` (`id: 'gemini'`) und ist in der Provider-Registry registriert.
- [x] `authStatus()` unterscheidet zuverlässig `signed-in`, `signed-out` und `unavailable` (inkl. fehlender `agy`-Binary).
- [x] Gespeicherte Antigravity-Unterhaltungen werden pro Ordner (`cwd`) erkannt, gelistet und ihr Verlauf ist in der Leseansicht lesbar.
- [x] Ungültige oder unvollständige CLI-/Transkript-Ausgaben werden per Valibot abgefangen und führen zu stabilen Fallbacks ohne Exceptions.
- [x] Keine Schreibzugriffe auf die `agy`-Konfiguration oder Hooks; Unit-Tests mit Fakes/Fixtures decken alle Pfade ab.
- [x] `npm run check` und `npm run quality:change` sind grün.

## Comments

- Commits: `d0eacd5cc`, `0021272d9`, `337e265e4` — gebaut in Welle 2, Prüfung am Ende.
- Gesamtprüfung & Review-Fixes (`51fbb299c`, `6b531f785`, `1ae8e61c1`, `6e47d1975`): `format:check`, `typecheck`, `oxlint`, `eslint .`, alle 1331 Unit-/Lint-Testdateien (`npm test --coverage`), `build`, `budget`, `npm run quality:change -- --base 607506466` (0 Befunde) sowie Fake-E2E grün. Manuell prüfen: Leseansicht echter `agy`-Transkripte im offenen Projektordner.
