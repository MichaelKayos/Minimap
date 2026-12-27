---
stage: verify
---

# 07: Zugriff je Aufrufer: Stufen, Fristen, Widerruf (Kern)

**What to build:** Die reine Entscheidung `accessFor` und ein Register der Zugriffe im Hauptprozess mit Stufen (Aus, Ansicht, Sehen, Steuern), Bindung an Agent oder Client-Token und Umgebung, wählbarer Frist, Widerruf und geschlossenen Gründen; die Oberfläche dazu kommt in 17 (Q2, Q3, Q9, Q10).

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Reine Entscheidung in `src/shared/agent-api/` (`accessFor`): Aufrufer, Stufe der Operation, Freigaben, Umgebung, Zeit und der Schalter „Seite mitsenden“ ergeben erlaubt oder einen Grund aus `no-access`, `access-pending`, `access-expired`, `access-revoked`, `outside-scope`, `user-active`.
  - Prüfung: standard · Fälle unter `fixtures/agenten-zugriff/` und Test je Fall · manual
- [x] Eigene Agenten haben „Ansicht“ ohne Freigabe, außer „Seite mitsenden“ ist für ihren Chat aus; fremde Aufrufer haben ohne Freigabe nichts (Q2).
  - Prüfung: standard · Fälle in der Tabelle · manual
- [x] Register im Hauptprozess: Freigabe je Agent oder Client-Token und Umgebung; Fristen 15 Minuten, 1 Stunde, bis zum Ende der App; Widerruf sofort; vorab erteilte Freigaben aus den Einstellungen (Valibot-Schema, ungültige Teile fallen auf „Aus“).
  - Prüfung: standard · Test mit Fake-Uhr und Fake-Einstellungen · manual
- [x] Ein Aufruf über der Stufe legt eine offene Anfrage an und antwortet sofort `access-pending` (unter 1 s), ohne den Aufruf offen zu halten; eine zweite Anfrage desselben Aufrufers zählt nicht doppelt.
  - Prüfung: standard · Test · manual
- [x] Ereignisse `access.requested`, `access.granted`, `access.ended` im Kernkatalog (ADR 0027), nur Kennungen und Wörter.
  - Prüfung: standard · Test des Sinks · manual

## Comments

- 2026-12-21 (Prüfung: Übergabe, Orchestrator): CI grün auf 2f6a7c3f5 ([Lauf 50675038144](https://github.com/MichaelKayos/Minimap/actions/runs/50675038144): Format, Typen, oxlint, ESLint, Unit-Tests mit Coverage, fallow, Build, E2E der betroffenen Specs unter Linux; HEAD b1a039ea1 ändert danach nur die Notiz in Ticket 17); lokal `node tests/e2e/run.mjs --affected=7918934d2` 190/190 bestanden, `npm run quality:change -- --base origin/main` ohne neue Befunde. 07.1 und 07.2 Fälle in `fixtures/agenten-zugriff/cases.json`, Test je Fall `tests/unit/shared/agent-api/access.test.ts` (jeder Grund mindestens einmal). 07.3 `tests/unit/main/agent-api/access-register.test.ts` mit Fake-Uhr (15 Min., 1 Std., bis zum Ende der App, Widerruf sofort, vorab erteilt), Schema der Einstellung `agentApiAccess` mit ungültigen Teilen `tests/unit/shared/settings.test.ts`. 07.4 `access-register.test.ts` („sofort access-pending … die zweite zählt nicht doppelt“, „antwortet sofort, ohne auf den Nutzer zu warten“). 07.5 `tests/unit/shared/contract/events.test.ts`, `tests/lint/ereignisse-des-kerns.test.ts`, Katalog `docs/ereignisse.md`. Die Oberfläche dazu prüft 17 (live und Journey). Nichts offen.
