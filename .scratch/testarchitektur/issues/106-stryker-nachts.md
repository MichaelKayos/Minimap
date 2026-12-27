---
stage: verify
---

# 106: Stryker nachts

**What to build:** Stryker prüft jede Nacht einen begrenzten Teil von `src/shared` und `src/main/ports`, merkt sich das Ergebnis und zeigt den Verlauf.

**Type:** task

**Blocked by:** 105

**Status:** ready-for-agent

Plan: [Teststufen](../specs/teststufen.md)

**Anforderungen:** A5

Ausgangslage: Ein Lauf über eine Datei brauchte am 10.12.2026 6 min 34 s (testing/103). Ein Probelauf am 23.12.2026 endete an der Vorgabe von fünf Minuten für den ersten Testlauf (`dryRunTimeoutMinutes`), unter Last auf einem Entwicklungsrechner. Ob Stryker mit höherer Grenze durchläuft, prüft ein zweiter Probelauf; das Ergebnis kommt unter Comments.

Ablösung: testing/103 legte fest, dass Stryker nicht in der CI läuft. Nachts und ohne Schwelle gilt das nicht mehr; im PR bleibt es so.

## Abnahmekriterien

- [x] `npm run test:mutation -- --mutate <datei>` läuft auf dem aktuellen `main` durch
  - Prüfung: standard · Ausgabe unter Comments · manual
  - Beleg: befehl · `npm run test:mutation -- --mutate src/shared/terminal/shell-quote.ts`: 94 Mutanten, 88,3 %, 1 min 19 s unter Windows · testarchitektur/106
- [ ] Der Lauf endet spätestens an seiner Zeitgrenze und behält bis dahin geprüfte Dateien
  - Prüfung: standard · zwei Nächte hintereinander, die zweite prüft weiter · manual
- [x] Zuletzt geänderte Dateien kommen zuerst
  - Prüfung: standard · Test der Auswahl · manual
  - Beleg: test · `tests/unit/scripts/mutation.test.ts` (`mutationQueue`) · testarchitektur/106
- [x] Ein niedriger Wert macht den Nachtlauf nie rot; ein Absturz von Stryker schon
  - Prüfung: standard · Test des Workflows · manual
  - Beleg: ci · Lauf 51435464039 grün mit 28,9 % für `claude-cli.ts`; Probe lokal mit einem werfenden Test: Exit 1, die nächste Datei lief weiter · 81473b777
- [x] Die Zusammenfassung nennt Wert, überlebende Mutanten je Datei und die Änderung zur Vornacht
  - Prüfung: review · Zusammenfassung eines Laufs · manual
  - Beleg: ci · Zusammenfassung von Lauf 51435464039: 66,2 % über 8 Dateien, je Datei Wert, Überlebende und Änderung („neu“) · 0e1833020

## Comments

- 2026-12-23, zweiter Probelauf auf `4cab527bf` unter Windows, unter Last (mehrere Sessions auf dem Rechner): `npx stryker run --mutate src/shared/terminal/shell-quote.ts --dryRunTimeoutMinutes 20 --concurrency 2`. Nach gut 40 Minuten ohne Ergebnis von Hand abgebrochen; die zwei Testprozesse hatten zusammen rund 85 Minuten CPU-Zeit verbraucht und 2,7 und 1,1 GB belegt, für eine Datei mit 64 Zeilen. In welchem Abschnitt der Lauf hing, zeigt die Ausgabe nicht (nur `clear-text`). Offen ist, ob `related: true` zu viele Tests wählt. Das erste Kriterium ist nicht erfüllt.

- 2026-12-23, Ursache der langen Läufe: `related: true` wählt jeden Test, der die Datei mittelbar importiert. Jetzt laufen je Datei nur ihre eigenen Tests (`tests/unit/<pfad>/<name>*.test.ts`). Preis: Ein Mutant, den nur ein fremder Test bemerkt, gilt als überlebend, und Dateien ohne eigene Tests fehlen.
- 2026-12-23, Umfang: 420 Dateien haben eigene Tests. Bei gut einer Minute je Datei braucht der erste Durchgang etwa eine Woche mit 90 Minuten je Nacht.
- 2026-12-23, ein Absturz macht die Nacht rot, in der er auftritt, und steht im Stand; die Datei kommt erst wieder dran, wenn sie oder ihre Tests sich ändern.
- 2026-12-23, Grenze: Stryker läuft nur in Nächten mit neuem Stand von `main`. GitHub löscht einen Cache nach sieben Tagen ohne Zugriff; danach beginnt die Prüfung von vorn.

**2026-12-23.** Ins Nachprüfen: Auf dem Runner schaffte der Lauf 8 Dateien in 5 Minuten; der erste Durchgang braucht damit etwa drei Nächte. Offen ist, dass die zweite Nacht weiterprüft: Der Stand liegt im Cache, gelesen hat ihn noch kein zweiter Lauf.

**2026-12-24.** Der zweite Lauf auf dem Branch (51519455307) las den Stand des ersten aus dem Cache und prüfte weiter: „Vornacht: 66,2 %“, `claude-cli.ts` −1,7 Punkte, noch 409 Dateien. Rot war er zu Unrecht an `native-agent-provider.ts`, einer Datei nur mit Typen: `related: true` siebte ihren Test wieder aus, und Stryker brach ohne Test ab. Behoben mit `related: false`; `shell-quote.ts` ergibt weiter 88,3 %.

Lauf 51531420682: „Mutationstests“ grün mit dieser Änderung.
