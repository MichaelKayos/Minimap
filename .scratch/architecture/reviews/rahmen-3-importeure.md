# Befunde: Rahmen 3, Listen der Importeure (oberflaechen-architektur/18)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merge `938fd3e47`, Branch `pr-357/stand`. Kein P0, ein P1. **Behebung:** behoben mit `c4d295ffc`, IMPORTEURE-2 mit `d0f6c1f47`. Nachgeprüft: Ein neuer Import in `use-autopilot-switch.ts` wird gemeldet, der Test bleibt grün. W- und A-Nummern im Text sind die Nummern der beiden Prüfer (Wächter, Angreifer).

**Kriterien:** 3 ist verfehlt (IMPORTEURE-1). Die Zählung stimmt: 500 Importe, 500 Zeilen. Gegenprobe mit verwaister Zeile: rot, wie verlangt.

## IMPORTEURE-1. P1 · Ein neuer Import kann den Test rot machen, obwohl er in Stufe 0 nur gemeldet werden soll

**Stelle:** tests/lint/importeure-der-rahmen-stores.test.ts:79-86

**Befund:** Kriterium 3: „Neue Importe meldet er in Stufe 0 nur“. Der Fall „erkennt beides an den echten Listen“ nimmt `const [solved] = now`, also den ersten echten Import, und setzt voraus, dass dieser schon auf einer Liste steht. Ist der erste Import neu, gibt es nach `now.slice(1)` keine verwaiste Zeile. In einer Kopie nachgestellt: `import { useDrag } from '../stores/drag'` in `composables/use-autopilot-switch.ts` ergänzt (diese Datei steht hier an erster Stelle). Ausgabe: erst die Meldung „(1), nur gemeldet“, dann `× erkennt beides an den echten Listen`, `AssertionError: expected +0 to be 1`, Zeile 83, 1 failed | 13 passed. Derselbe Import in `CostsPage.vue` bleibt grün. Welche Datei die erste ist, hängt am ungeordneten `readdirSync` in `tests/lint/quellen.ts` und kann je Dateisystem anders sein (nicht auf Windows oder macOS nachgestellt). Zusatz: Eine wirklich verwaiste Zeile macht diesen zweiten Test ebenfalls rot, mit einer Meldung, die nicht zur Ursache führt.

**Gegenprüfung** (nachgestellt): Nachgestellt mit zusätzlichem Import von stores/drag in use-autopilot-switch.ts: erst „nur gemeldet“, dann rot in „erkennt beides an den echten Listen“ (Zeile 83, expected 0 to be 1). Der Fehler trifft mehr als diese eine Datei: Eine neue Datei composables/use-agent-probe.ts, die nur stores/notices importiert, macht den Test ebenfalls rot. Es reicht jeder neue Import in einer Datei, die in der Lesereihenfolge vor dem ersten gelisteten Importeur steht. Das sind über 50 Dateien aus agent-access, agent-inbox, autopilot, browser und canvas sowie die ersten Composables. Kriterium 3 verlangt für neue Importe in Stufe 0 nur eine Meldung, hier verfehlt. Die Stelle ist der Test selbst, Zeilen 79 bis 86.

**Vorschlag:** `solved` aus den Listen nehmen statt aus `now` (erste Zeile von `entries`, die auch in `now` steht) und genau diese aus `now` filtern. Bei `orphaned` auf Enthaltensein prüfen. Oder den Test mit `now` als eigener Liste füttern, dann hängt er nicht am Stand des Repos.

## IMPORTEURE-2. P2 · Die Summen über view und seine Teile im Plan sind beim Nachführen für Entscheidung 79 stehen geblieben (98 und 99 statt 97 und 98)

**Stelle:** .scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md:61

**Befund:** Der Absatz nennt sich „nachgeführt für die Stores aus Entscheidung 79“ und sagt: „`view` oder einen seiner Teile importieren außerhalb des Rahmens 98 Dateien, mit `view-history` 99“. Aus den Listen gezählt sind es 97 und 98. use-recent-opens ist seit dem Merge Rahmen und fiel mit seiner einzigen Zeile (view-open) weg. Die Tabellenzeile 54 führt view-open richtig mit 17 statt 18. Die übrigen Zahlen im Absatz stimmen (view 115 gesamt, 36 im Rahmen, 79 außerhalb).

**Gegenprüfung** (nachgestellt): Aus den Listen gezählt: view, view-tabs, view-panes, view-open und view-frame zusammen 97 verschiedene Dateien, mit view-history 98. Zeile 61 des Plans sagt 98 und 99 und nennt sich „nachgeführt für die Stores aus Entscheidung 79“; der Merge hat den Absatz selbst angelegt. Die Ziel-Tabelle (Kriterium 4) stimmt, darum kein P1.

**Vorschlag:** In Zeile 61 98 durch 97 und 99 durch 98 ersetzen.

## IMPORTEURE-3. P2 · Die Listen können wachsen: keine Obergrenze, auch mit scharfem Schalter grün

**Stelle:** tests/lint/importeure-der-rahmen-stores.test.ts:2-3 und 25-29; scripts/lib/app-frame.mjs:120-126

**Befund:** Der Kopfkommentar sagt „nennen den Stand und schrumpfen nur“, A17 „eine Liste, die nur schrumpft“, der Plan zu Stufe 0 „alle Listen dürfen nur schrumpfen“. Eine Zahl wie `START = 381` in `rahmen-liste.test.ts:29,67` gibt es hier nicht. Nachgestellt: neuer Import von `stores/drag` in `CostsPage.vue` und dazu die Zeile in `costs.txt` ergibt 501 Zeilen, 14 von 14 Tests grün, nicht einmal eine Meldung. Dasselbe mit `STORE_IMPORTERS_ENFORCED = true`: ebenfalls 14 grün. Laut Ticketkommentar ändert Ticket 25 nur diesen Schalter; die Sperre ließe sich dann mit einer Zeile umgehen. Kein P1, weil Entscheidung 53 in Stufe 0 nur das Aufschreiben verlangt.

**Gegenprüfung** (nachgestellt): Neuer Import samt neuer Zeile: 14 von 14 grün, mild und scharf, ohne Meldung. A17, Stufe 0 des Plans und der Bauauftrag („Listen schrumpfen nur“) wollen nur schrumpfende Listen, und die Schwesterliste hat START = 381. P2 bleibt richtig: Kein Kriterium von Ticket 18 verlangt eine Obergrenze, Entscheidung 53 verlangt in Stufe 0 nur das Aufschreiben, und heute gibt es keinen Spielraum (500 Zeilen, 500 Importe). Anders als bei Ticket 17 steht hier also keine falsche Grenze.

**Vorschlag:** `START = 500` und `toBeLessThanOrEqual(START)` wie in `rahmen-liste.test.ts`, heute ohne Spielraum (500 Zeilen). Das widerspricht der milden Form nicht: Ein Import ohne Zeile bleibt nur gemeldet. Mindestens gehört es ausdrücklich in Ticket 25.

## IMPORTEURE-4. P2 · Die Meldung über einen neuen Import sieht praktisch niemand; im Entwurf läuft der Test gar nicht

**Stelle:** tests/lint/importeure-der-rahmen-stores.test.ts:21; scripts/lib/draft-tests.mjs:97; scripts/lib/check-push.mjs:21-23

**Befund:** Auf einem Entwurf laufen aus `tests/lint/` nur die vier `RULE_TESTS` (feste-texte, typenpaket, plugin-removal-list, adr-nummern); `check:push` nimmt dieselben vier, `check:fast` lässt das Projekt `lint` aus. Anders als bei Ticket 17 prüft auch `quality:static` diese Richtung nicht: `judgeStoreImporters` ruft nur der Test auf. Weder eine verwaiste Zeile noch ein neuer Import fallen also vor dem bereiten Pull Request auf. Dort steht der neue Import nur als stderr-Text im Log eines grünen Shards (mit CI=1 geprüft: Text wird ausgegeben, Lauf grün). Eine Anmerkung oder Zusammenfassung am Pull Request gibt es nicht. Der Ticketkommentar nennt nur einen Teil davon („wenn jemand die Ausgabe des Laufs liest“).

**Gegenprüfung** (nachgestellt): judgeStoreImporters ruft nur dieser Test auf, quality:static nicht. RULE_TESTS (vier Namen) enthält ihn nicht, und Entwurf wie check:push fahren aus tests/lint nur diese vier. Ein neuer Import steht nur als Text im grünen Lauf, eine Ausgabe als ::warning gibt es dafür nicht. Kein verfehltes Kriterium: Das Ticket verlangt nur, dass der Test meldet, und sein Kommentar nennt die Grenze. Die verwaiste Zeile fällt auf dem bereiten Pull Request auf.

**Vorschlag:** Den Test in `RULE_TESTS` aufnehmen (rund 2 s, startet kein ESLint) und unter `GITHUB_ACTIONS` die Meldung zusätzlich als `::warning file=…::` ausgeben.

## IMPORTEURE-5. P2 · Nach einer Umbenennung rät die Meldung nur zum Streichen; der Importeur fällt aus der Liste

**Stelle:** scripts/lib/app-frame.mjs:97-103

**Befund:** Nachgestellt: `CostsPage.vue` in `CostsSeite.vue` umbenannt. Der Test ist rot mit „Diesen Import gibt es nicht mehr, die Zeile streichen (1)“, die neue Datei steht darüber als „nur gemeldet“. Folgt man dem Rat und streicht die Zeile, ist alles grün bei „501 bzw. 500 gefunden, 499 gelistet“ (hier: 500, auf den Ausgangslisten: 499). Die Liste nennt dann nicht mehr alle Importeure (Kriterium 2), und Ticket 25 trifft beim Scharfstellen auf Altbestand, der als neu gilt. Die kommenden Stufen verschieben viele Dateien. Der Merge selbst hat den Fall `attach-turns` richtig nachgeführt.

**Gegenprüfung** (nachgestellt): CostsPage.vue in CostsSeite.vue umbenannt: rot mit „die Zeile streichen (1)“, die neue Datei steht darüber als „nur gemeldet“. Nach dem Streichen grün bei 500 Importen und 499 Zeilen, die Liste ist dann unvollständig. Kein P1: Der Stand des Merges ist vollständig, der neue Pfad steht in derselben Meldung, und spätestens die scharfe Sperre macht die Lücke rot.

**Vorschlag:** In der Meldung ergänzen: „umbenannt oder verschoben: die Zeile auf den neuen Pfad ändern“. Noch besser: verwaiste und neue Einträge mit demselben Store als mögliche Umbenennung nebeneinander nennen.

## IMPORTEURE-6. P2 · Eine Zeile ohne „ → “ wird stillschweigend übergangen statt als verwaist gemeldet

**Stelle:** scripts/lib/app-frame.mjs:84-86

**Befund:** `compareImports` filtert Zeilen ohne den Pfeil heraus. Bei den Listen unter `imports/` hat das Sinn (Fachdateien), bei `store-importers/` nicht. Nachgestellt: `src/renderer/src/components/costs/Gibtsnicht.vue -> src/renderer/src/stores/view.ts` (ASCII-Pfeil) in `costs.txt` einsortiert, Datei gibt es nicht: 14 von 14 Tests grün, keine Meldung. Eine tote oder vertippte Zeile bleibt so unbemerkt, gegen Kriterium 3 („scheitert, wenn eine Liste einen Eintrag führt, dessen Import es nicht mehr gibt“). Heute gibt es keine solche Zeile.

**Gegenprüfung** (nachgestellt): compareImports filtert Zeilen ohne „ → “ heraus. Eine solche Zeile mit ASCII-Pfeil auf eine Datei, die es nicht gibt, in costs.txt: 14 von 14 grün, keine Meldung. In store-importers hat eine Zeile ohne Pfeil keine Bedeutung. P2: Es braucht einen Tippfehler von Hand, denn die Meldung liefert die Zeilen fertig zum Übernehmen; heute gibt es keine solche Zeile.

**Vorschlag:** In `judgeStoreImporters` nicht nach dem Pfeil filtern, sondern jede Zeile vergleichen; oder im Test verlangen, dass jede Zeile die Form `<von> → <store>` hat.
