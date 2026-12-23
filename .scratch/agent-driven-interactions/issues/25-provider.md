---
stage: verify
---

# 25: Zweiten Provider mit demselben Vertrag anbinden

**What to build:** Prüfe den zweiten Provider anhand des Codex-Adapters mit einem autorisierten, isolierten Konto. Halte die Fähigkeit bei fehlendem Nachweis deaktiviert.

**Type:** task

**Blocked by:** 41

**Status:** needs-triage

Plan: [Q6, Q73–74, Q81](../specs/entscheidungen.md) · [Auftrag 25](../specs/uebergabe.md#auftrag-25) · [Providerprüfung](../specs/native-sessions.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Codex durchläuft Quick und Custom in einer isolierten Testumgebung. Die tatsächlich unterstützten Fähigkeiten, Einschränkungen und Versionen sind festgehalten.
- [x] Fehlende Push-Fähigkeit führt zum sichtbaren Abrufweg. Konfiguration und Schreiberregel bleiben gewahrt.
- [x] Vertrag, SDK und Katalog bestehen unabhängig von Electron getestete Beispiele. Ohne Provider bleiben lokale Seiten nutzbar.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (2) Echte `codex`-CLI 0.175.0 im isolierten `CODEX_HOME` (68cb921db, bb95bd5a9; `research/spikes/25-codex/evidence/codex-real.json`): Abrufweg (Antwort `stored`, Zustellung ausstehend, Codex wird nicht geweckt), zweiter Schreiber `busy` ohne neuen Grant, Server nur im `config` des Threads, keine Tokens in Dateien. Tests: `tests/unit/main/ipc/plugins/interactions/parts.codex.test.ts` („Abrufweg und Schreiber“: ohne Push wartet die Antwort gespeichert; zweiter Schreiber bekommt weder Thread noch Grant), `tests/unit/main/adapters/codex/interactions.test.ts` (config nur mit `minimap-interactions`, Grant je App-Server-Instanz), ausstehende Zustellung sichtbar wie in 08. (3) Ohne Electron im Projekt `node`: `tests/unit/shared/interactions/docs/quick-contract.test.ts` („das Beispiel besteht die echte Prüfung …“), `tests/unit/shared/interactions/templates/templates.test.ts`, `docs/docs.test.ts`; ohne Provider bleiben lokale Seiten nutzbar: `DecisionsLibrary.test.ts` („öffnet das Werkzeug ohne Agent“), Codex-Teststrecke gegen simulierten App-Server ohne Konto. Abweichung: Die Fähigkeit bleibt für Codex aus (`tests/unit/main/adapters/codex/process.test.ts`, „bietet minimap-interactions … nicht an“), bis ein Lauf mit echtem Konto belegt ist. Offen: Kriterium 1 bleibt nach Nutzerentscheidung vom 21.12. offen (B8): Quick und Custom liefen mit der echten CLI und einem lokalen Skriptmodell, nicht mit einem autorisierten Konto; braucht eine Person mit Testkonto. Weiter in Folgeticket 68-codex-echtes-konto (dort auch der Befund, dass Codex `~/.agents/skills` trotz isoliertem `CODEX_HOME` lädt). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
