---
stage: verify
---

# 10: Git hinter einem öffentlichen Port verdrahten

**What to build:** Die vier Direktimporte in die Git-Erweiterung auf einen dokumentierten Einstieg über den Plugin-Zusammenbau zurückführen.

**Type:** task

**Plan:** [Umsetzungsplan · A](../../architecture/specs/plugin-app-core.md#a-ereignisse-und-workflows) · [Review · M3](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** prozesse-und-zusammenbau/13

**Status:** ready-for-agent

## Umfang

PR #288, zuletzt 11c648cd7. In src/main/app/app-parts.ts, compose.ts, inbox-stdio.ts und src/main/ipc/routes/all.ts die Importe aus git/service und git/standalone-inbox ablösen. Gemeinsame Typen hinter dem Git-Port halten, Implementierungsdetails beim Eigentümer. Die allgemeine Aufteilung des Git-Ordners aus kern-und-ports/08 bleibt unabhängig.

## Abnahmekriterien

- [x] Git bleibt eine feste Erweiterung. Rohe CLI-, Datei- und Worktree-Adapter werden nicht als öffentliche Git-Fähigkeit ausgegeben.
  - Prüfung: review · Die neue Importprüfung findet keinen der vier bisherigen Sonderwege und keine neue Umgehung durch ein Sammelmodul. · manual
  - Beleg: test · ein-weg-zu-git.test.ts prüft die Importgrenzen. Der gemeinsame Zugriff für Inbox und Worktrees enthält nur die lesenden Dateifakten. · be7dac10f
- [x] App und Inbox ohne Fenster erhalten die jeweils nötige Git-Funktion ohne zweite Geschäftslogik.
  - Prüfung: review · Die Tests für beide Einstiege nutzen denselben fachlichen Port. Ohne Fenster startet kein Fensterdienst. · manual
  - Beleg: test · git.test.ts, compose.test.ts und headless.test.ts prüfen die Zugänge der App und des fensterlosen Starts. · be7dac10f
- [x] Start, Schließen und Fehler bei der Vorbereitung geben Ressourcen genau einmal frei.
  - Prüfung: review · Der bestehende Git-Workflow und die Prüfungen der Worktree-Vorbereitung bleiben mit Testadaptern gültig. · manual
  - Beleg: test · Die Tests zu Plugin-Start, Git und Worktree-Vorbereitung prüfen Abschluss und Fehlerwege. Die gebundenen Adapter bleiben beim Git-Plugin. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 3fb4fbe8e und 5bfdc2eec · Gemeinsamer Git-Zugang für App, fensterlosen Autopilot und Inbox. Die privaten Adapter bleiben im Zusammenbau des festen Plugins. Direkte und indirekte Imports werden geprüft. Freigabe zur Umsetzung nach dem [Abgleich des Zielstands](../../architecture/research/plugin-app-core/ausgangsstand.md). Persönliche Abnahme von Prozesse und Zusammenbau 13 bleibt offen.

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.
