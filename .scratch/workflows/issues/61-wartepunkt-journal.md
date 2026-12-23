---
stage: verify
---

# 61: Live-Auswahl und Journal am Wartepunkt angleichen

**What to build:** Nach dem Wiederöffnen kann ein fremder Lauf die Wartebedingung erfüllen und ein gültiger Treffer ab Seite zwei ausbleiben.

**Type:** bug

**Plan:** [Umsetzungsplan · A](../../architecture/specs/plugin-app-core.md#a-ereignisse-und-workflows) · [Review · A6, A7](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 60

**Status:** ready-for-agent

## Was passiert

Nach dem Wiederöffnen kann ein fremder Lauf die Wartebedingung erfüllen und ein gültiger Treffer ab Seite zwei ausbleiben.

## Erwartet

Ein identisches Ereignis ergibt live und nach Wiederöffnung dieselbe Zulässigkeit.

## Umfang

PR #288, zuletzt 11c648cd7. In src/main/workflows/triggers/wait.ts, events.ts und index.ts dieselben Regeln für Geltungsbereich, Typ, Cursor und Filter verwenden. Begrenztes Nachlesen mit Fortsetzung statt unbeschränkter Schleife. Startauslöser und Wartebedingungen teilen die Prüfung, nicht ihren fachlichen Abschluss.

## Abnahmekriterien

- [x] Ein identisches Ereignis ergibt live und nach Wiederöffnung dieselbe Zulässigkeit.
  - Prüfung: critical · Ein fremdes workflow.run-ended ergibt null Antworten. Ein passendes lokales ergibt genau eine. · manual
  - Beleg: test · A6 prüft den fremden und den passenden lokalen Lauf im Journal sowie die Live-Auswahl. Nur der lokale Treffer beantwortet die Frage. · be7dac10f
- [x] Ein gültiger Treffer auf Seite zwei wird berücksichtigt. Bei Abbruch bleibt die Fortsetzung erreichbar.
  - Prüfung: critical · Die erste Seite meldet more ohne Treffer. Die zweite Seite enthält den Treffer. Der Test zählt zwei Abrufe und eine Antwort. · manual
  - Beleg: test · A7 findet den passenden Treffer auf Seite zwei. event-triggers.test.ts deckt den Wiederanlauf paralleler Fragen ab. · be7dac10f
- [x] Duplikate, ein abgelaufener Cursor und eine Seite ohne Fortschritt führen zu keiner zweiten oder erfundenen Antwort.
  - Prüfung: critical · Abbruchgrund und Fortsetzung sind prüfbar. Erneutes Öffnen beantwortet den Warteknoten nicht zweimal. · manual
  - Beleg: test · Die Auslösertests decken abgelaufene Cursor und ausbleibenden Seitenfortschritt ab. Ein konkurrierender Prüfpunkt wird nur für dieselbe offene Frage neu ausgewertet. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 0b9512fba · Live-Strom und Journal verwerfen denselben fremden Lauf. Die zweite Seite des Journals liefert den erwarteten Treffer. Freigabe zur Umsetzung nach dem [Abgleich des Zielstands](../../architecture/research/plugin-app-core/ausgangsstand.md). Persönliche Abnahme von Prozesse und Zusammenbau 13 bleibt offen.

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.
