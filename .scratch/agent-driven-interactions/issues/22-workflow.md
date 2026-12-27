---
stage: verify
---

# 22: Entscheidungen in Workflow und Autopilot einbauen

**What to build:** Lasse einen Workflow-Zweig auf eine bestimmte Entscheidung warten. Prüfe Ablehnung und Wiederaufnahme mit einem lokalen Fake ohne echte Hintergrundaufträge.

**Type:** task

**Blocked by:** 21

**Status:** needs-triage

Plan: [Q47, Q81](../specs/entscheidungen.md) · [Auftrag 22](../specs/uebergabe.md#auftrag-22) · [Systemgrenzen](../specs/architektur.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Nur der betroffene Zweig wartet auf die benannte Entscheidung. Unabhängige Aufgaben laufen weiter.
- [x] Ablehnung, eigener Text, Ablauf und ausstehende Antwort gelten nicht als Freigabe.
- [x] Nach Neustart und wiederholter Zustellung läuft der nächste Schritt höchstens einmal.

## Comments

- 2026-12-21 (Review, bewusste Abweichung): Das zweite Kriterium nennt eigenen Text als Nicht-Freigabe. Für Autopilot-Läufe, die auf eine Entscheidungsseite warten, gilt seit [Q94](../specs/entscheidungen.md) anders: Jede gesendete Antwort der gezeigten Fassung gibt frei, auch eigener Text (`anyAnswer` in `src/shared/interactions/decision-release.ts`). Ablehnung, Ablauf und Schließen geben weiter nicht frei. Für benannte Entscheidungen wartender Workflow-Zweige bleibt das Kriterium, wie es steht.

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: (1) `src/main/workflows/triggers/decision-wait.ts`, Test `tests/unit/main/workflows/triggers/decision-wait.test.ts` („lässt nur den betroffenen Zweig warten, der unabhängige läuft weiter“); Autopilot `src/main/agent-inbox/autopilot-decisions.ts`, Test `tests/unit/main/agent-inbox/autopilot-decisions.test.ts` („hält nur den betroffenen Lauf an …“). (2) Regel `src/shared/interactions/decision-release.ts`, Test `tests/unit/shared/interactions/decision-release.test.ts` (ausstehend, eigener Text, Ablehnung, Ablauf und Schließen, Übergabe allein, frühere Fassung). (3) `decision-wait.test.ts` („nach Freigabe, Neustart und wiederholter Zustellung genau einmal“, Abgleich nach Absturz) und `autopilot-decisions.test.ts` („nach Neustart, zwei Koordinatoren und wiederholter Zustellung höchstens einmal“), Speicher `tests/unit/main/autopilot/decision-store.test.ts`. Abweichungen: Q94 (siehe Eintrag oben): Für den Autopilot gilt eine blockierende Frage des Agenten als Entscheidungsanmeldung, jede gesendete Antwort der gezeigten Fassung gibt frei, auch eigener Text; `get_response` mit Ereignis gilt als beantwortet (I4, 84179d205). Ein Lauf, der nach Absturz in `resuming` blieb, endet unklar und setzt nie selbst fort (I8, d19a8535b); nach Ablehnung oder unklarer Entscheidung braucht der Lauf dich statt weiter zu warten (I9, 519298f0c). Terminal- und Hintergrund-Starts (`--bg`) bekommen `minimap-interactions` nur zusätzlich per `--mcp-config` (Q96), sonst wäre die Anmeldung dort nie erreichbar (I1). Offen: Ob `create_interaction` in `--bg` mit Berechtigungsmodus `default` ohne Rückfrage läuft, ist nur per Dummy geprüft (mit `auto` ohne Rückfrage, mit `default` verweigert); alte Sessions bekommen beim Fortsetzen keinen Server. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
