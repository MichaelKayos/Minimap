---
stage: verify
---

# 39: Doku: Vorlagenvariablen in Architektur, Rezept und Setup-Vorlage

**What to build:** `docs/architecture.md` nennt `src/shared/template-variables/`; ein Rezept sagt, wie eine Variable dazukommt; die Doku der Sitzungsvorlagen in `shared/setup/content/{de,en}/issue-tracker.md` verweist auf den Katalog.

**Type:** task

**Blocked by:** 35, 36

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Rezept `docs/howto/vorlagenvariable.md`: Eintrag, Resolver, Text im Katalog, Beispielwert, `uses`; der Test aus 34 als Nachweis.
  - Prüfung: review · Rezept an einer neuen Variable durchgegangen · manual
  - Beleg: commit · docs/howto/vorlagenvariable.md Schritte 1–6, Verweis in architecture.md und howto/README.md · c62e2c9c5
- [x] Die Kommentare mit Listen der Variablen (`builtin-templates.ts:14-36`, `setup/templates.ts:7-8`) verweisen auf das Verzeichnis statt eigene Listen zu führen.
  - Prüfung: standard · Inhalt verglichen · manual
  - Beleg: commit · Kommentare in builtin-templates.ts und setup/templates.ts verweisen auf das Verzeichnis · c62e2c9c5
- [x] `research/variablen-inventar.md` als Stand vor der Migration markiert; `GLOSSARY.md` hat „Vorlagenvariable“.
  - Prüfung: standard · Inhalt verglichen · manual
  - Beleg: commit · variablen-inventar.md „Stand vor der Migration“, GLOSSARY.md Vorlagenvariable · c62e2c9c5

## Comments
- 2026-12-22 (Umsetzung, Writer): Rezept `docs/howto/vorlagenvariable.md` (Eintrag, Orte `uses`, Resolver, Text im Katalog, Beispielwert aus `fixtures/vorlagenvariablen/kontext.json`, der Test `registry.test.ts` als Nachweis, belegte Namen), in `docs/howto/README.md` verlinkt; `docs/architecture.md` nennt `src/shared/template-variables/` (Zeile und Absatz „Vorlagenvariablen“). Die Kommentare in `src/shared/workflow/builtin-templates.ts` und `src/shared/setup/templates.ts` führen keine eigene Liste mehr, sondern verweisen auf das Verzeichnis. `research/variablen-inventar.md` ist als Stand vor der Migration markiert, `GLOSSARY.md` hat „Vorlagenvariable“. Offen: Der Teil „Doku der Sitzungsvorlagen in `shared/setup/content/{de,en}/issue-tracker.md` verweist auf den Katalog“ ist nicht umgesetzt. Die Datei wandert in die Projekte der Nutzer, und der lesende Katalog der Variablen (Einstellungen › Workflow › Vorlagen › Variablen, Ticket 38) ist auf diesem Stand nicht gebaut; ein Verweis liefe ins Leere. Eine Änderung hebt dazu `versions['issue-tracker']` und die Aufzeichnung `fixtures/prompts/setup-templates`, und ein wörtliches Beispiel wie `{{projekt}}` würde beim Anlegen gefüllt. Abweichungen von der Spec, wie der Code sie hat: kein `session.ts` im Verzeichnis (Kontexte `ticket`, `feature`, `epic`, `worktree`, `git`, `environment`, `setup`, `app`, `provider`; dazu `bausteine.ts`, `start.ts`, `labels.ts`), `name` ist eine eigene Variable und kein Alias von `feature` oder `epic`, und `TemplateUseId` kennt kein `use` für Prompttexte.
- 2026-12-22 (Interview, Orchestrator): Entscheidung Q27 in der Spec: der Einrichtungstext des Issue-Trackers verweist auf den Variablenkatalog erst zusammen mit dem Reiter „Variablen“ (38), mit einer Erhöhung der Vorlagenversion; der Text ändert sich mit 38.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in c62e2c9c5; Verweis aus issue-tracker.md mit 38 (80ed6c167). CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: Rezept mit einer neuen Variable durchgehen.
