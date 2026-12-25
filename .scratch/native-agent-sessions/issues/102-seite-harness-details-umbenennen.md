# 102: Seite „Harness-Details“ umbenennen

**What to build:** Die Seite mit dem Verlauf einer Session (Zeiten, Kosten, Änderungen) heißt in der App nicht mehr „Harness-Details“, denn „Harness“ steht nie in der Oberfläche.

**Type:** task

**Blocked by:** —

**Status:** needs-triage

[H7 in Agent Harness](../../agent-harness/spec.md#entscheidungen-grilling-19-dezember-2026) · [Doku der Seite](../../../docs/harness-details.md)

Entscheidung des Nutzers am 2026-12-23: H7 bleibt, die Seite wird umbenannt, in einem eigenen kleinen PR. Der Name ist noch offen. Vorschlag: „Laufdetails“ und „Run details“.

## Abnahmekriterien

- [ ] Der neue Name ist auf Deutsch und Englisch entschieden und passt zu den Begriffen in `GLOSSARY.md`.
  - Prüfung: review · Nutzer bestätigt beide Namen · manual
- [ ] Beide Kataloge (`src/shared/i18n/de/harness-details-link.ts`, `src/shared/i18n/en/harness-details-link.ts`) tragen den neuen Namen. Kein Text der Oberfläche enthält „Harness“.
  - Prüfung: standard · Suche nach „Harness“ in den Texten von `src/shared/i18n/` ohne Treffer · manual
- [ ] Titel und Erwähnungen in `docs/harness-details.md` nutzen den neuen Namen. Der Dateiname bleibt, damit Links gelten.
  - Prüfung: standard · Suche nach „Harness-Details“ und „Harness details“ in `docs/` ohne Treffer · manual
- [ ] Die Tests nennen den neuen Namen: `core-entries.node.test.ts` und `OverviewTop.test.ts`, dazu E2E, falls dort bis dahin einer vorkommt.
  - Prüfung: standard · CI grün · manual
- [ ] Kennungen im Code bleiben: Erweiterung `harness-details`, Einstellungen, Kanäle und Dateinamen. Gespeicherte Einstellungen gelten weiter.
  - Prüfung: review · Diff ändert keine Kennung · manual

## Comments
