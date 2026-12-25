---
stage: verify
---

# 08: Seite eines Releases bearbeiten, Risiken

**What to build:** Auf der Seite eines offenen Releases lassen sich Name, Daten und Status ändern, jede Änderung nach dem Diff; Seite und Bahn nennen die Risiken des Releases als Wort.

Plan: [Releases](../spec.md) · Entscheidungen D4, D8, D10, D13, D18; Festlegungen 1, 2, 5, 6, 14. Clickdummy: `ReleaseSeite.vue` (Zustände `#release`, `#ueberfaellig`, `#abgesagt`), `ReleaseBahn.vue`.

**Anforderungen:** A1, A5

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Teilt die Seite eines Releases mit 05, 10, 11 und 12 und `ReleaseBahn` mit 07; diese Tickets laufen nacheinander.

## Abnahmekriterien

- [x] Die Seite eines offenen Releases ändert Name, Zieldatum und Status (geplant, in Arbeit, abgesagt); „veröffentlicht“ gibt es nur über 05, die Version bleibt fest (Festlegung 5). Geschrieben wird erst nach dem Diff (D8).
  - Prüfung: standard · Komponententest ändert jedes Feld, sieht den Diff und einen Aufruf mit genau diesen Feldern · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasePage.edit.test.ts › Ein offenes Release ändern › %s: zeigt erst den Diff und schreibt dann genau dieses Feld · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasePage.edit.test.ts › Ein offenes Release ändern › bietet „veröffentlicht“ nicht an und kein Feld für die Version · 64486a380
- [x] Ein abgesagtes Release steht unter „Abgeschlossen“, lässt sich dort wieder auf geplant setzen und ist solange kein Ziel beim Einplanen (D13).
  - Prüfung: standard · Komponententest: absagen, in der Liste sehen, wieder auf geplant setzen · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasePage.edit.test.ts › Absagen (D13) › steht dann unter „Abgeschlossen“, ist kein Ziel beim Einplanen und lässt sich dort wieder planen · 64486a380
- [x] Ein ungültiges Datum lässt sich nicht speichern; meldet der Hauptprozess `changed`, bleibt die Eingabe erhalten und der neue Stand wird gezeigt (D8).
  - Prüfung: standard · Komponententests für ungültiges Datum und `changed` · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasePage.edit.test.ts › Ungültiges Datum › ein halb getipptes Datum lässt sich nicht speichern, auch nicht als leeres · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleasePage.edit.test.ts › Die Datei hat sich geändert (D8) › behält bei `changed` die Eingabe, zeigt den neuen Stand und speichert auf ihn · 64486a380
- [x] Reine Funktionen in `src/shared/` nennen die Risiken eines offenen Releases: Zieldatum überschritten, Zahl der blockierten Tickets (ein Ticket aus `Blocked by` ist nicht erledigt, auch aus einem anderen Bereich), Zahl der Tickets in zwei offenen Releases (Festlegung 14).
  - Prüfung: standard · Unit-Tests je Risiko, mit Datum heute, gestern und leer, und einem Blocker in einem anderen Bereich · manual
  - Beleg: test · tests/unit/shared/releases/risks.test.ts › Zieldatum überschritten › %s · 64486a380
  - Beleg: test · tests/unit/shared/releases/risks.test.ts › Blockierte Tickets › nennt ein Ticket mit offenem Blocker im selben und in einem anderen Bereich außerhalb des Umfangs · 64486a380
  - Beleg: test · tests/unit/shared/releases/risks.test.ts › Tickets in mehreren offenen Releases › trennt nach der Zahl der Releases · 64486a380
- [x] Die Seite nennt jedes Risiko als Wort mit Zahl („überfällig seit 3 Tagen“, „2 blockiert“, „1 in 2 Releases“) und die betroffenen Tickets; die Bahn nennt Datum und blockierte Tickets. Ohne Risiko steht nichts da. Farbe nach `DESIGN.md`: Bernstein nur mit Wort.
  - Prüfung: standard · Komponententests mit und ohne Risiken · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseRisks.test.ts › Seite › nennt jedes Risiko als Wort mit Zahl und die betroffenen Tickets · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseRisks.test.ts › Seite › zeigt ohne Risiko nichts · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseRisks.test.ts › Bahn › nennt das überschrittene Datum und die blockierten Tickets · 64486a380
- [x] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
  - Beleg: test · tests/unit/shared/i18n/i18n.test.ts › Katalog › Englisch hat dieselben Einträge wie Deutsch · 64486a380
  - Beleg: test · tests/lint/feste-texte.test.ts › Fester Text an der Oberfläche › kommt nur aus dem Katalog · 64486a380
  - Beleg: manuell · Katalogdateien `releases.ts` (de, en) gelesen: keine Erklärtexte · 64486a380
- [x] Seite und Bahn sind in der echten App gegen den Clickdummy geprüft.
  - Prüfung: review · Screenshots eines überfälligen und eines abgesagten Releases unter `## Comments` · manual
  - Beleg: screenshot · ![Seite eines überfälligen Releases](assets/08-seite-eines-releases-bearbeiten-1.png) · 129982e1b
  - Beleg: screenshot · ![Seite eines abgesagten Releases](assets/08-seite-eines-releases-bearbeiten-2.png) · 129982e1b
  - Beleg: screenshot · ![Bahn eines überfälligen Releases](assets/08-seite-eines-releases-bearbeiten-3.png) · 129982e1b
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-24 · Geschnitten nach Runde 1 des Clickdummys (D14 bis D28); vom Nutzer zum Bau freigegeben („Alles Baubare“).
- 2026-12-24 · gebaut in Welle 5 (Commits 0fe4814f9, 666c3c9ae), Prüfung am Ende. `quality:change` und `check:push -- --voll` grün auf 666c3c9ae, eigene Tests 315 bestanden; `check:fast -- 4111d61dd` auf 0fe4814f9: 22691 bestanden, 1 Zeitüberschreitung unter Last (`mcp-server-mode.platform.test.ts`, allein grün). Abweichungen vom Clickdummy: Name und Datum sind Felder auf der Seite, „Verwerfen“ und „Speichern …“ erscheinen erst bei einer Änderung; ein abgesagtes Release hat die Statuswahl (abgesagt, geplant) statt der Plakette „fest“ (D13); „überfällig seit 3 Tagen“; betroffene Tickets stehen ungekürzt unter jedem Risiko; Risiken ohne Bernstein (`DESIGN.md`: nur „braucht dich“). Offen: Leerzeichen am Ende des Namens zeigt „Speichern …“, der Dialog sagt dann „Keine Änderung“; ungespeicherte Eingaben sind an der Bahn nicht zu sehen; Fokus nach dem Speichern und halb getipptes Datum in der echten App ungeprüft; Journey nach der Änderung an Bahn und Seite nicht gelaufen. Offen: Live-Prüfung mit Screenshots, CI.
- 2026-12-25 · Alle Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“); in die Prüfspalte.
