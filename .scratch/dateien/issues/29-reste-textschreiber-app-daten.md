# 29: Reste am Textschreiber und an den App-Daten

**What to build:** Reste am Textschreiber und an den App-Daten.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.9. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7 und 2.2. **Was:** Wiederholen bei „belegt“ nur unter Windows; `.probe`-Dateien werden aufgeräumt; `deleteTemplate` löscht mit Bedingung. App-Daten: Jede Datei trägt `version`; gültiges JSON falscher Form wird wie eine kaputte Datei beiseitegelegt; `setBoardPreferences` schreibt einmal.

## Abnahmekriterien

- [ ] Je Punkt ein Test oder ein Fall in `fixtures/files/`.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
