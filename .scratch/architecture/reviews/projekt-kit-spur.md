# Befunde: Projekt-Kit, die Leser: Spur (geteilte-domaene/16)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merge `b6d6a0824`, Branch `pr-369/stand`. Kein P0, ein P1. **Behebung:** SPUR-1 bis 3 behoben mit `de3d09fc5`, nachgeprüft und gegengeprüft: 257 Pläne und Specs ergeben vorher und nachher dasselbe. Neu ist SPUR-N1 (P2). W- und A-Nummern im Text sind die Nummern der beiden Prüfer.

**Kriterien:** Alle drei sind am Code belegt. Die Ausgabe für `zielarchitektur.md` ist alt gegen neu byte-gleich, mit allen Schaltern. Von 182 Plänen weicht einer ab, von 2337 Tickets fünf; so steht es im Ticket, und das Kriterium trägt es.

SPUR-1 ist älter als der Merge. Er zählt als P1 wie die Befunde 1 bis 3 in `projekt-kit-leser.md`: Der Merge macht die Funktion zum Leser des Kits, und das Kit liest fremde Klone.

## SPUR-1. P1 · Ein kleines fremdes Ticket hängt die Spur auf oder bricht sie ab

**Stelle:** src/shared/workflow/plan-trace.ts:143 (linkedPlans), :148-150 (idsOf), :69 (prose, Kommentare)

**Befund:** traceTicket läuft über jedes Ticket des Repositorys, auch ohne Bezug zum Plan. Gemessen am Bündel von b6d6a0824:
1) `Plan: ` und n-mal `](a`: 1,5 KB 0,16 s; 3 KB 1,3 s; 6 KB 11,6 s; 12 KB nach 25 s nicht fertig (kubisch). `Plan: ` und 2.000-mal `](` (4 KB): 4,8 s.
2) `**Anforderungen:** A1-A200000000` (unter 100 Bytes): 8 s, dann `RangeError: Invalid array length`. Bei A20000000 14,8 s und `Set maximum size exceeded`. Zwei bis drei Dutzend Bytes reichen; 100-mal `A1-A200000` (1,2 KB): 7,2 s.
3) n-mal `<!--` ohne Ende: 80 KB 0,4 s, 160 KB 1,5 s (quadratisch), 800 KB im ganzen Befehl 34,9 s.
Ende zu Ende in einem Wegwerfprojekt, das kaputte Ticket in einem fremden Bereich: Fall 2 endet mit Stacktrace und Exit 1 ohne Bericht, Fall 1 mit 6 KB braucht 12,6 s.
Nicht neu: Der alte Stand (b6d6a0824^1) verhält sich gleich (13,1 s und RangeError, 16,0 s, 34,7 s). Der Merge baut aber readTicket zu traceTicket um, und 17 übernimmt die Funktion laut Ticketkommentar ins Kit, das fremde Klone liest. Im Hauptprozess ruft src/main/workflow/feature-plans.ts sie je Plan mit Kennungen für alle Tickets auf. Der Leser des Boards (readTicket) blieb bei allen Eingaben unter 0,2 s und hat für Bereiche schon MAX_RANGE und replaceClosed.

**Gegenprüfung** (nachgestellt): Am Bündel von b6d6a0824 nachgemessen: `Plan: ` mit 400/800/1.600 mal `](a` 0,12/0,66/6,4 s (kubisch, 4,8 KB); `A1-A200000000` (32 Bytes) 14,9 s, dann `Invalid array length`, im ganzen Befehl Stacktrace und Exit 1 ohne Bericht, obwohl das Ticket in einem fremden Bereich liegt; `<!--` ohne Ende 80 KB 0,8 s, 160 KB 2,2 s (quadratisch). Der Leser des Boards braucht für dieselben Dateien 2 ms und hat MAX_RANGE und replaceClosed. Nicht neu: Der alte Stand braucht für 1.600 mal `](a` ebenfalls 8,5 s, linkedPlans und idsOf sind unverändert. Der Merge baut aber den Leser zu traceTicket um, und Ticket 17 nimmt ihn laut Kommentar ins Kit für fremde Klone (A13). Darum P1 wie die gleiche Klasse in projekt-kit-leser.md, Befunde 1 bis 3. Der Kommentar-Teil in prose allein wäre P2.

**Vorschlag:** In idsOf die Spanne wie MAX_RANGE in markdown.ts begrenzen, einschließlich der Zahl der Spannen je Zeile. In linkedPlans das Ziel mit eindeutigem Ausdruck lesen oder die Zeile in Schritten zerlegen: Suche nur bis zur letzten `)` und keine Öffnung im Ziel. In prose Kommentare mit indexOf in einem Durchgang entfernen. Test je Eingabe mit Zeitgrenze.

## SPUR-2. P2 · Der Test „wie das Board“ vergleicht den Parser mit sich selbst und wird durch einen Platzhalter in irgendeinem Ticket rot

**Stelle:** tests/unit/scripts/wertstrom-command.test.ts:31-54

**Befund:** Beide Seiten rufen denselben readTicket aus src/shared/workflow/markdown.ts auf, einmal über readBoard des Kits, einmal über createWorkflowReader. Der Test ruft `wertstrom(...)` dabei nicht auf. Läse der Befehl wieder mit einem eigenen Ticket-Parser, bliebe dieser Test grün. Den Vergleich alt gegen neu mit den fünf Abweichungen belegt nur der Kommentar im Ticket.
Die einzige mögliche Abweichung im Vergleich ist die gewollte: traceTicket zählt Belege mit Platzhalter nicht, das Board schon. Nachgestellt mit `- [x] K` und `  - Beleg: manuell · <was geprüft wurde>`: Board 1 Beleg, Spur evidence 0. Schreibt jemand so eine Zeile in irgendein Ticket, vergleicht der Test 0 mit 1 und der Unit-Lauf wird rot, obwohl der Code sich wie im Ticket beschrieben verhält. Heute sind die drei Testdateien grün (35 Tests).
Dazu passt docs/wertstrom/artefakte.md:34 nicht: „Ein Beleg zählt nach derselben Regel wie in der App“ nennt die Ausnahme für Platzhalter nicht.

**Gegenprüfung** (nachgestellt): Mit einem Ticket mit `test · <text> · abc1234` und `manuell · <was>` nachgestellt: readBoard liefert je Kriterium einen Beleg, traceTicket 0. Der Test vergleicht `isProven` mit `evidence?.length`, würde also durch reinen Tickettext rot, obwohl wertstrom.test.ts:152 und der Ticketkommentar das Verhalten so wollen. Der Test ruft wertstrom() nicht auf; beide Seiten nutzen denselben Parser, nur über andere Dateizugriffe. artefakte.md:34 sagt im vom Merge geänderten Absatz „nach derselben Regel wie in der App“ ohne die Ausnahme. Das Kriterium ist erfüllt, weil die Abweichung im Ticket steht und heute keine vorkommt, darum P2. Einschränkung: Der Vergleich beider Wege nach dem Umzug ist vom Kriterium gedeckt, der Teil „mit sich selbst“ ist nur eine Schwäche des Tests.

**Vorschlag:** Den Vergleich über das Ergebnis des Befehls führen, etwa coverage und requirements aus `wertstrom([plan, '--json'], root)` gegen die Werte aus createWorkflowReader. Platzhalter auf der Board-Seite ebenso ausnehmen (isBlank) und die Ausnahme mit einem kleinen festen Beispiel testen. In artefakte.md einen Halbsatz zum Platzhalter ergänzen.

## SPUR-3. P2 · Exit 1 kommt jetzt auch ohne `--streng` und ohne Lücke, Doku und Skill nennen das nicht

**Stelle:** scripts/dev/wertstrom-command.ts:25-28; docs/wertstrom/artefakte.md:26-34; .claude/skills/trace-value/SKILL.md:31-33; Kopf von scripts/dev/wertstrom.mjs:2

**Befund:** Wegwerfprojekt mit lückenlosem Plan, Aufruf mit `--streng`:
- Ein Ticket in Latin-1 in einem fremden Bereich: alt Exit 0, neu Exit 1, stderr „.scratch/fremd/issues/01-f.md ist kein Text in UTF-8“.
- Kaputte .minimap/workflow.json: alt Exit 0, neu Exit 1.
Der Bericht selbst ist in beiden Fällen gleich und zeigt keine Lücke. Nach dem Code gilt das auch ohne Schalter; der eigene Test (wertstrom-command.test.ts:75) belegt es für ein unlesbares Ticket.
Das Verhalten ist gewollt (Test und Doc-Kommentar der Funktion, für die Konfiguration auch der Ticketkommentar). Doku, Skill und Kopfkommentar beschreiben Exit 1 aber weiter nur als „bei einer Lücke“. Wer `--streng` oder `--belegt` für G8 auswertet, hält ein fremdes unlesbares Ticket für eine Lücke seines Plans.

**Gegenprüfung** (nachgestellt): Wegwerfprojekt mit lückenlosem Plan: Latin-1-Ticket im fremden Bereich gibt neu Exit 1 mit und ohne `--streng`, alt (b6d6a0824^1) mit `--streng` Exit 0. Kaputte .minimap/workflow.json gibt neu Exit 1; der alte Befehl las sie laut Code nie. Der Bericht sagt dabei „Keine Lücke in der Struktur. Alle Kriterien belegt.“. artefakte.md:28-29, trace-value:32-33 und der Kopf von wertstrom.mjs nennen Exit 1 nur für Lücken und fehlende Belege. Das Verhalten selbst ist gewollt (Test, Doc-Kommentar, Ticketkommentar) und stderr nennt die Datei, darum reine Doku-Lücke, P2.

**Vorschlag:** In artefakte.md, trace-value und im Kopf von wertstrom.mjs ergänzen: Exit 1 auch bei einer unlesbaren Datei des Boards; sie steht auf stderr, der Bericht gilt dann unvollständig.

## Offene Frage

Soll das Board einen Beleg mit stehen gebliebenem Platzhalter künftig auch nicht zählen, damit überall eine Regel gilt? Plan und Ticket sagen dazu nichts.

## SPUR-N1. P2 · Ein Bereich ergibt je Kennung eine Lücke „unbekannt“, bei Tausenden Tickets bricht `--json` ab

**Stelle:** src/shared/workflow/plan-gaps.ts, `ticketGaps`; die Grenze `MAX_RANGE_IDS` in plan-trace.ts gilt nur je Ticket.

**Befund:** Ein Tippfehler wie `A1-A900` in einem Ticket ergibt bei drei Anforderungen im Plan 897 Lücken und einen Bericht von 917 Zeilen. 4000 Tickets mit `A1-A1000` und Link auf den Plan enden mit „Invalid string length“ ohne Ausgabe. Dasselbe erreicht ein Plan mit 100 000 Anforderungen und 200 Tickets (`linkRequirements`, `trace`). Alles nachgestellt, kein Rückschritt, das Wachstum ist linear.

**Vorschlag:** Unbekannte Kennungen aus einem Bereich als eine Lücke melden, die den Bereich nennt. Den zweiten Weg deckt das nicht ab.
