---
stage: verify
---

# 05: Veröffentlichen mit offenem Umfang und `shipped`

**What to build:** „Veröffentlichen …“ auf der Seite eines offenen Releases listet die nicht erledigten Tickets im Umfang, lässt jedes in ein anderes offenes Release verschieben oder weglassen und schreibt nach dem Diff Status, `release_date` und die erledigten Tickets als `shipped`; danach ist das Release fest.

Plan: [Releases](../spec.md), D4, D5, D9, D10, D13, D24, D25; Festlegungen 2, 7, 8. Clickdummy: „Veröffentlichen …“ in `Dialoge.vue` (Zustand `#veroeffentlichen`).

**Anforderungen:** A7

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Dialog listet die nicht erledigten Tickets des lebendigen Umfangs (`isDone`), mit Status als Wort; je Ticket wählt man ein anderes offenes Release oder „weglassen“ (D9).
  - Prüfung: standard · Komponententest mit erledigten und offenen Tickets; nur offene erscheinen in der Liste · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Die Auswahl › nennt nur die nicht erledigten Tickets, mit Status als Wort · f8a61044f
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Die Auswahl › bietet je Ticket die anderen offenen Releases und „Weglassen“ · f8a61044f
- [x] `release_date` ist Pflicht und steht vorher auf dem heutigen Tag; ohne Datum lässt sich nicht veröffentlichen (D4).
  - Prüfung: standard · Komponententest ohne Datum lässt den Knopf aus · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Das Datum (D4) › steht auf heute; ohne Datum ist der Knopf aus, und es entsteht kein Diff · 64486a380
- [x] Der Diff zeigt alle betroffenen Dateien: im veröffentlichten Release `status: "released"`, `release_date` und `shipped` mit genau den erledigten Tickets; in jedem Ziel-Release die neuen Einträge `- ticket: <bereich>/NN` (D5).
  - Prüfung: standard · Unit-Test der Änderung für ein Release mit Epic, Feature und Ticket im Umfang · manual
  - Beleg: test · tests/unit/shared/releases/publish.test.ts › publishChanges › Umfang aus Epic, Feature und Ticket: erst die Ziele mit den neuen Einträgen, zuletzt das veröffentlichte · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Diff und Schreiben › zeigt alle betroffenen Dateien und schreibt sie in einem Aufruf, das veröffentlichte zuletzt · 64486a380
- [x] Geschrieben wird über das Schreiben mehrerer Dateien aus 03: kein Schreiben, wenn sich eine Datei geändert hat; erst die Ziel-Releases, zuletzt das veröffentlichte (Festlegung 8).
  - Prüfung: review · Test mit einem von außen geänderten Ziel-Release schreibt keine Datei · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Die Dateien haben sich geändert (D8) › hat sich das Ziel geändert, ist nichts geschrieben; der neue Diff gilt dem neuen Stand · 64486a380
  - Beleg: test · tests/unit/main/releases/releases.test.ts › Releases schreiben › hat sich eine von zwei Dateien geändert, schreibt es keine (changed) · 64486a380
  - Beleg: test · tests/unit/shared/releases/publish.test.ts › publishChanges › Umfang aus Epic, Feature und Ticket: erst die Ziele mit den neuen Einträgen, zuletzt das veröffentlichte · 64486a380
- [x] Nach dem Veröffentlichen lesen Seite und Fortschritt `shipped`; neue Tickets im Epic oder Feature zählen nicht mehr; der Fortschritt heißt „n Tickets ausgeliefert“ ohne Balken und ändert sich nicht, wenn ein ausgeliefertes Ticket wieder geöffnet wird (D30); die Oberfläche bietet kein Wiederöffnen (D5, D9).
  - Prüfung: standard · Komponententest: neues Ticket im Feature nach dem Veröffentlichen ändert den Fortschritt nicht · manual
  - Beleg: test · tests/unit/shared/releases/scope.test.ts › releaseProgress: Fortschritt › ein wieder geöffnetes ausgeliefertes Ticket ändert an einem veröffentlichten Release nichts (D30) · f8a61044f
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasesView.test.ts › Seite eines Releases › bleibt veröffentlicht fest, wenn ein ausgeliefertes Ticket wieder läuft oder seine Datei fehlt (D30) · f8a61044f
  - Beleg: screenshot · ![Veröffentlichtes Release, dessen Ticket farm #02 wieder offen ist](assets/05-veroeffentlichen-mit-shipped-4.png) · f8a61044f
- [x] Ein Ticket, das schon in einem anderen offenen Release steht, kann dorthin verschoben werden, ohne doppelt zu erscheinen (D10).
  - Prüfung: standard · Unit-Test: kein zweiter Eintrag im Ziel-Release · manual
  - Beleg: test · tests/unit/shared/releases/publish.test.ts › publishChanges › steht ein Ticket schon %s im Ziel, kommt kein zweiter Eintrag (D10) · 64486a380
- [x] „Veröffentlichen …“ schreibt nur Release-Dateien und startet nichts (D25); danach steht das Release unter „Abgeschlossen“ (D24).
  - Prüfung: review · kein Aufruf von Git oder `gh` im Ablauf; Komponententest sieht das Release in der Liste „Abgeschlossen“ · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Diff und Schreiben › ruft im ganzen Ablauf nur `releases.*` auf (D25) · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/PublishReleaseDialog.test.ts › Nach dem Veröffentlichen › steht das Release unter „Abgeschlossen“ und nicht mehr auf einer Bahn (D24) · 64486a380
- [x] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Aussehen in der echten App geprüft.
  - Prüfung: review · Screenshot des Dialogs unter `## Comments` · manual
  - Beleg: test · tests/lint/feste-texte.test.ts › Fester Text an der Oberfläche › kommt nur aus dem Katalog · 64486a380
  - Beleg: screenshot · ![Dialog Veröffentlichen](assets/05-veroeffentlichen-mit-shipped-1.png) · f8a61044f
  - Beleg: screenshot · ![Diff vor dem Veröffentlichen](assets/05-veroeffentlichen-mit-shipped-2.png) · f8a61044f
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-20, angelegt aus dem Grilling (Spec D1 bis D11).

- 2026-12-20 · Übergabe an den Autopilot.

- 2026-12-24 · Angepasst an D24 und D25: schreibt nur, startet nichts; die Pipeline ist Ticket 13. Teilt die Seite eines Releases mit 08, 10, 11 und 12.
- 2026-12-25 · gebaut in Welle 6 (Commits 257b6bdc1, 10033506b, dcd8ad9cb), Prüfung am Ende. `quality:change` und `check:push -- --voll` grün auf dcd8ad9cb; `check:fast -- 98736b4a5` grün auf 10033506b (22976 bestanden); Journey `release-anlegen` 1 von 1 grün, jetzt mit Veröffentlichen. Dialog und Diff in der echten App angesehen (dunkel, deutsch), Bilder noch nicht im Ticket. Abweichungen vom Clickdummy: das Datum ist ein Feld; statt „n erledigte Tickets werden festgehalten“ der Fortschritt als Balken und Wort; Überschrift „n nicht erledigt“, Auswahl „Nach 0.2.0 verschieben“; vor dem Schreiben der Diff mit „Zurück“; danach bleibt man auf der Seite (kein Reiter „Pipeline“, D28). Zu entscheiden: verworfene Tickets (`wontfix`, archiviert, eingestelltes Feature) stehen nicht in der Liste (D12), Kriterium 1 liest sich wörtlich weiter; liegt ein Ticket im Ziel schon über Feature oder Epic, entsteht kein eigener Eintrag (D10); mit ungespeicherten Eingaben auf der Seite ist „Veröffentlichen …“ aus. Lücke: ein ungespeicherter Zug der Planungsfläche aus dem oder in das veröffentlichte Release fällt ohne Hinweis weg. Offen: `--affected` über alles, CI.
- 2026-12-25 · Übrige Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“). Offen, warten auf die Entscheidung des Nutzers: Kriterium 1 (verworfene Tickets stehen nicht in der Liste, offene Freigabekriterien nennt der Dialog nicht) und Kriterium 5 (gezählt wird aus `shipped`, ob ein Ticket erledigt ist aber live: wieder geöffnet sinkt der Fortschritt).
- 2026-12-25 · Der Nutzer hat entschieden (D29, D30): Der Dialog nennt die Freigabekriterien, ohne zu sperren (Ticket 10), und ein veröffentlichtes Release zeigt fest „n Tickets ausgeliefert“. Das fünfte Kriterium ist danach ergänzt. Verworfene Tickets stehen nicht in der Liste des Dialogs, nur in der Summe (Festlegung 16).
- 2026-12-25 · D30 gebaut (f8a61044f), beide offenen Kriterien belegt (CI-Lauf des Entwurfs „Entwurf grün“ auf 77966729a; lokal `check:fast`, `quality:change`, `check:push -- --voll` und die Journey `release-anlegen` grün). Grenzen: Verworfene Tickets nennt der Dialog nur in der Summe (Festlegung 16, vom Orchestrator festgelegt); „nicht gefunden“-Einträge nennt er nicht; als Ziel ist das erste andere offene Release vorgewählt; dem Bild sieht man das wieder geöffnete Ticket nicht an, das belegen die Tests.
