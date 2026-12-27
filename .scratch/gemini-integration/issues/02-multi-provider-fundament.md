---
stage: verify
---
# 02: Multi-Provider-Fundament — Provider-Registry, Vertrag und anbieteragnostischer Startup-Check

**What to build:** Den Hauptprozess, den IPC-Vertrag und die Startprüfung von einem einzelnen Claude-Provider auf eine erweiterbare Provider-Registry umstellen, sodass Minimap mehrere Anbieter (beginnend mit `claude` und `gemini`) parallel führen kann.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Beschreibung

- Einführung einer zentralen Provider-ID (`AgentProviderId`, z. B. `'claude' | 'gemini'`, validiert per Valibot-Schema in `src/shared/agent-provider.ts`) und einer Provider-Registry im Hauptprozess (`src/main/app/compose.ts`), über die Sessions, Agent-Inbox und Startup-Prüfung den passenden `AgentProvider` auflösen.
- Erweiterung von Session-Metadaten, `NewSessionRequest` (inkl. anbieterspezifischer Start-Optionen) und IPC-Vertrag um `providerId` (mit Rückwärtskompatibilität für bestehende gespeicherte Claude-Sessions ohne `providerId`).
- Umbau des bisherigen `claude-check` (`src/main/claude-check/`) zu einer anbieteragnostischen Verfügbarkeitsprüfung: Jeder registrierte Anbieter meldet seinen Status (`ready`, `signed-out`, `unavailable` usw.); Minimap blockiert nicht mehr, wenn Claude fehlt, solange mindestens ein anderer Anbieter bereit ist.

## Abnahmekriterien

- [x] Hauptprozess nutzt eine Provider-Registry statt eines einzelnen fest verdrahteten Providers; bestehende Claude-Funktionalität bleibt unverändert.
- [x] `providerId` ist per Valibot-Schema im Vertrag, in `NewSessionRequest` und im Session-Modell verankert; bestehende Claude-Daten ohne Feld fallen sauber auf `'claude'` zurück.
- [x] Die Startprüfung liefert den Status je Anbieter und erlaubt das Arbeiten in Minimap, sobald mindestens ein Anbieter bereit ist (z. B. nur Gemini ohne installiertes Claude).
- [x] Unit-Tests decken Registry, Schema-Fallbacks und Multi-Provider-Startup-Status ab.
- [x] `npm run check` und `npm run quality:change` sind grün.

## Comments

- Commits: `e44ff9c8f`, `497403fff`, `71b706321` — gebaut in Welle 1, Prüfung am Ende.
- Gesamtprüfung & Review-Fixes (`51fbb299c`, `6b531f785`, `1ae8e61c1`, `6e47d1975`): `format:check`, `typecheck`, `oxlint`, `eslint .`, alle 1331 Unit-/Lint-Testdateien (`npm test --coverage`), `build`, `budget`, `npm run quality:change -- --base 607506466` (0 Dead Code, 0 Komplexität, 0 Duplikate, 0 Grenzen) sowie Fake-E2E (`223 passed, 8 skipped`; 1 Timing-Flake in `31-workspace-ansichten` beim Folgelauf) grün. Manuell prüfen: Start ohne installiertes `claude` mit angemeldetem `agy`.
