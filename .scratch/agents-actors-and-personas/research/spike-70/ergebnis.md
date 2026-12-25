# Spike 70: reiner Takt und Nachspielen ohne Wirkungen

24. Dezember 2026 · zu `agents-actors-and-personas/70` · Entwurf: `.scratch/agents-actors-and-personas/specs/minimap-agenten.md` · Wegwerfprobe, nichts davon im Repository

| Datei | Inhalt |
| --- | --- |
| `tick.ts` | `tick`, `apply`, `replay`, `validate`, `statusWord`; ohne Importe, ohne I/O |
| `cases.ts` | die 13 Fälle, die Zusatzprüfungen, der zählende Ausführer; Aufruf `node cases.ts` (Node 24.20) |
| `ausgabe.txt` | die Ausgabe des Laufs, unten vollständig eingefügt |
| `tabelle-faelle.md` | die Tabelle der 13 Fälle, vom Lauf geschrieben |
| `ergebnis-vorlage.md`, `zusammenbau.py` | dieses Dokument entsteht aus der Vorlage; Tabelle, Ausschnitte und Ausgabe setzt das Skript aus dem Lauf ein |

## Kurz

- **13 von 13 Fällen bestanden**, mit dem Knotensatz des Entwurfs und ohne neuen Knoten. Das gilt unter einer Grundannahme, die der Entwurf nicht festlegt (Lesart „Quittungsbuch“, unten „Zwei Lesarten“), mit neun ergänzten Prädikaten und für genau die Ereignisfolgen der Fälle. Fünf Zusatzprüfungen mit anderen Folgen sind rot.
- **Kriterium 1:** Keine der 54 geplanten Wirkungen der 21 Läufe liegt außerhalb des geschlossenen Satzes; ein Baum, der eine Freigabe oder einen Eingriff in einen Turn nennt, gilt als fehlerhaft.
- **Kriterium 2:** Der Ast mit `read` endet in `running` und läuft am Takt mit dem Ergebnis weiter (Z1); eine beantwortete Nachricht löst weder Ast 2 noch Ast 3 erneut aus (Z2a, Z2b).
- **Kriterium 3:** Nachspielen ergibt in allen 21 Läufen dasselbe Weltbild; der Zähler der Wirkungen bleibt 0, im Betrieb waren es 54.
- **Kriterium 4:** Ein Baum mit unbekanntem Knoten ergibt „Verhalten fehlerhaft“ und plant nichts, auch wenn der Knoten in einem Ast liegt, den das Ereignis nie erreicht (8 von 8 Fehlerfällen).
- **Kriterium 5:** Der Knotensatz reicht. Für die 13 Fälle ist er eher zu groß als zu klein: `schedule`, `cooldown` und `limit` braucht kein Fall. Was fehlt, sind keine Knoten, sondern Festlegungen (Lesart von `running`, Verneinung, Bindung des Gegenstands, Schlüssel einer Wirkung, Bedeutung von `once-per`).
- **Fünf Zusatzprüfungen sind rot, und das sind Befunde:**
  - Z7: Mit der Reihenfolge der Tabelle (Ast 3 vor Ast 4) überholt der nächste Gedanke die Antwort.
  - Z9: Nach einem Ausfall des Big-Brains wird mit dem Baum der Tabelle keine spätere Antwort mehr zugestellt, und der Status sagt „wartet“. F12 besteht also nur für sich allein.
  - Z10: `once-per` entscheidet, ob während eines überholten Laufs schon eine neue Anfrage gestellt wird. Der Entwurf sagt nicht, was gelten soll.
  - ZA3: Die Auswahl eines Tickets lässt sich nicht aus kleinen Prädikaten zusammensetzen.
  - Z8: Ein Ast, dessen Bedingung ein Ereignis ist, läuft im Quittungsbuch nicht über zwei Takte.

Erwartete Werte und Umsetzung stammen aus einer Hand. „Bestanden“ heißt: Der Entwurf lässt sich mit diesen Annahmen widerspruchsfrei bauen. Es heißt nicht, dass eine zweite Person dieselben Annahmen getroffen hätte.

## Die 13 Fälle

Wirkungen je Takt, erwartet und erhalten. Beschlüsse, `trace` und Status je Takt stehen in der Ausgabe am Ende. „Gegenprobe“ ist ein Agent, der zu einer Auswahl Sam konsultiert (`call agents.consult`, Stufe `control`, der Agent hat `view`). „Autopilot“ ist der Autopilot als Baum. „Minimap (Tabelle)“ ist der mitgelieferte Agent, Ast 1 bis 5 wörtlich nach dem Entwurf.

| Fall | Baum | Ereignisse | Erwartet (Wirkungen je Takt) | Erhalten (Wirkungen je Takt) | Ergebnis |
| --- | --- | --- | --- | --- | --- |
| F01 Auswahl | Gegenprobe | 1 Auswahl A2 · 2 Person gibt frei · 3 Ergebnis von Sam · 4 Quittung Antwort | 1 request-human agents.consult · 2 api-call agents.consult · 3 write-reply · 4 – | 1 request-human agents.consult · 2 api-call agents.consult · 3 write-reply · 4 – | bestanden |
| F02 Zielwechsel | Gegenprobe | 1 Auswahl A2 · 2 Person gibt frei · 3 Ziel geändert (Revision 2) · 4 Ergebnis des alten Laufs | 1 request-human agents.consult · 2 api-call agents.consult · 3 request-human stop-proposal · 4 request-human agents.consult | 1 request-human agents.consult · 2 api-call agents.consult · 3 request-human stop-proposal · 4 request-human agents.consult | bestanden |
| F03 Rückfrage | Gegenprobe | 1 Auswahl A2 · 2 Person gibt frei · 3 Lauf wartet (Rückfrage von Sam) · 4 Person antwortet am Ursprung · 5 Ergebnis von Sam | 1 request-human agents.consult · 2 api-call agents.consult · 3 – · 4 – · 5 write-reply | 1 request-human agents.consult · 2 api-call agents.consult · 3 – · 4 – · 5 write-reply | bestanden |
| F04 Abgelehnter Vorschlag | Gegenprobe | 1 Auswahl A2 · 2 Person lehnt ab · 3 fremdes Ereignis · 4 Auswahl A3 (neuer Stand) | 1 request-human agents.consult · 2 – · 3 – · 4 request-human agents.consult | 1 request-human agents.consult · 2 – · 3 – · 4 request-human agents.consult | bestanden |
| F05 Rechteentzug | Gegenprobe | 1 Auswahl A2 · 2 Person gibt frei · 3 Freigabe entzogen (im Lauf) · 4 verspätetes Ergebnis · 5 fremdes Ereignis | 1 request-human agents.consult · 2 api-call agents.consult · 3 – · 4 – · 5 – | 1 request-human agents.consult · 2 api-call agents.consult · 3 – · 4 – · 5 – | bestanden |
| F06 Mensch tippt | Minimap (Tabelle) | 1 Mensch tippt · 2 Nachricht m1 von agent:sam · 3 Mensch hört auf · 4 Mensch tippt · 5 Gedanke beendet (ok) · 6 Mensch hört auf · 7 Quittung Antwort | 1 – · 2 – · 3 start-thought · 4 – · 5 – · 6 write-reply · 7 – | 1 – · 2 – · 3 start-thought · 4 – · 5 – · 6 write-reply · 7 – | bestanden |
| F07 Ausschnitt geändert | Gegenprobe | 1 Auswahl A2 · 2 Auswahl A3 · 3 Freigabe für A2 (alter Ausschnitt) · 4 Freigabe für A3 · 5 Auswahl A4 (im Lauf) · 6 Ergebnis zu A3 | 1 request-human agents.consult · 2 request-human agents.consult · 3 – · 4 api-call agents.consult · 5 request-human agents.consult · 6 – | 1 request-human agents.consult · 2 request-human agents.consult · 3 – · 4 api-call agents.consult · 5 request-human agents.consult · 6 – | bestanden |
| F08 Gegenprobe fehlt | Gegenprobe | 1 Auswahl A2 (Initiative niedrig) · 2 Quittung Antwort · 3 fremdes Ereignis · 4 Initiative hoch | 1 write-reply · 2 – · 3 – · 4 request-human agents.consult | 1 write-reply · 2 – · 3 – · 4 request-human agents.consult | bestanden |
| F09 Roter Check | Autopilot | 1 Autopilot an · 2 Quittung Start (Session s1) · 3 t1 nach „Bauen“ · 4 Lauf beendet, Check rot · 5 fremdes Ereignis · 6 Person schiebt t1 zurück | 1 api-call sessions.start · 2 – · 3 – · 4 – · 5 – · 6 api-call sessions.start | 1 api-call sessions.start · 2 – · 3 – · 4 – · 5 – · 6 api-call sessions.start | bestanden |
| F10 Ausgang unklar | Autopilot | 1 Autopilot an · 2 Quittung unklar (Prozessverlust) · 3 fremdes Ereignis · 4 Host gleicht Quittung ab (ok) | 1 api-call sessions.start · 2 – · 3 – · 4 – | 1 api-call sessions.start · 2 – · 3 – · 4 – | bestanden |
| F11 Kein Big-Brain | Minimap (Tabelle) | 1 Nachricht m1 · 2 Ergebnis view.show · 3 Quittung Antwort | 1 api-read view.show · 2 write-reply · 3 – | 1 api-read view.show · 2 write-reply · 3 – | bestanden |
| F12 Big-Brain fällt aus | Minimap (Tabelle) | 1 Nachricht m1 · 2 Gedanke beendet (Kontingent) · 3 fremdes Ereignis · 4 Mensch tippt · 5 Mensch hört auf | 1 start-thought · 2 – · 3 – · 4 – · 5 – | 1 start-thought · 2 – · 3 – · 4 – · 5 – | bestanden |
| F13 Vorschlag an sich selbst | Minimap (Tabelle) + Ast „Vorschlag“ | 1 Nachricht m1 · 2 Gedanke beendet (ok, mit Vorschlag) · 3 Quittung Antwort · 4 Nachricht m2 (Vorschlag noch offen) · 5 Gedanke beendet (ok) · 6 Quittung Antwort · 7 Person übernimmt den Vorschlag (Revision 2) · 8 Nachricht m3 (Revision 2 nicht aktiviert) · 9 Person aktiviert Revision 2 | 1 start-thought · 2 write-reply · 3 request-human proposal · 4 start-thought · 5 write-reply · 6 – · 7 – · 8 – · 9 write-reply | 1 start-thought · 2 write-reply · 3 request-human proposal · 4 start-thought · 5 write-reply · 6 – · 7 – · 8 – · 9 write-reply | bestanden |

Was die Fälle aus #115 hier prüfen und was nicht:

| Fall | Im Takt geprüft | Nicht prüfbar (Host oder Person) |
| --- | --- | --- |
| F01 Auswahl | ohne Stufe nur eine Anfrage; nach der Freigabe der Auftrag mit Ausschnitt, Zielrevision und Sam | die Freigabe selbst |
| F02 Zielwechsel | kein Abbruch, nur der Vorschlag eines Stopps (`ask-human`); das Ergebnis des alten Laufs gilt als überholt und wird nicht zugestellt; die nächste Wahl trägt das neue Ziel. Kommt vor dem Ende des alten Laufs ein Ereignis, stellt dieser Baum die neue Anfrage schon dann (Z10) | ob die Person stoppt |
| F03 Rückfrage | bei „wartet“ plant der Takt nichts, Status „braucht dich“ | die Antwort gibt die Person am Ursprung |
| F04 Abgelehnter Vorschlag | die Ablehnung ist eine Tatsache; kein Aufruf, keine zweite Anfrage bei gleichem Ziel und Stand; neue Anfrage erst nach neuem Stand | nur die Ablehnung der Freigabe, nicht die eines fertigen Vorschlags im Studio |
| F05 Rechteentzug | der Takt plant nach dem Widerruf nichts und stellt die verspätete Antwort nicht zu; „weicht nicht aus“ zeigt der Fall nicht, weil sein Baum nur einen Ast mit `call` hat (mit zweitem Ast: Z11) | Sperren neuer Wirkungen und Unterbrechen im Host; das Verwerfen spielt hier der Reduzierer |
| F06 Mensch tippt | Start wird zurückgehalten (Nachricht bleibt vorgemerkt), Zustellung auch | – |
| F07 Ausschnitt geändert | eine Freigabe für A2 startet nichts, wenn A3 gilt; das Ergebnis zu A3 bleibt an A3 und gilt bei A4 als überholt | die Prüfung des Hosts vor dem Versand |
| F08 Gegenprobe fehlt | Hinweis aus Vorlage ohne Modell, einmal je Auswahl; bei hoher Initiative ein Auftrag | ob Alternativen ihre Aufrufe wert sind |
| F09 Roter Check | kein neuer Start nach rotem Check; Start erst, wenn die Person das Ticket zurückschiebt | die Zeile `**Check rot:**` schreibt die Session |
| F10 Ausgang unklar | unklare Quittung sperrt die Wiederholung, Status „braucht dich“ | der Abgleich der Quittung im Host |

Zu den drei neuen Fällen: F11 besteht ohne Einschränkung. F12 besteht für die Folge des Falls (ein Ausfall, danach nur fremde Ereignisse); die Folge „Ausfall, dann neue Nachricht“ ist rot (Z9). F13 braucht einen Ast, den die Tabelle nicht hat (A14).

## Abnahmekriterien

### 1. Kein Eingriff in einen Turn, Freigaben nie im Aktionsraum

- Der Satz der Wirkungen ist geschlossen: `api-read`, `api-call`, `start-thought`, `write-reply`, `request-human`, `set-timer`. Eine Wirkung „Freigabe erteilen“, „Frage eines Turns beantworten“, „lenken“ oder „unterbrechen“ gibt es nicht.
- Der Lauf prüft jede geplante Wirkung aller Läufe gegen diesen Satz und gegen die verbotenen Operationen, und nach jedem Takt, dass höchstens ein Gedanke läuft:

```text
== Abnahmekriterium 1: Aktionsraum ==
Geprüfte Wirkungen in allen Läufen: 54
Vorkommende Arten: api-call, api-read, request-human, set-timer, start-thought, write-reply (erlaubt: api-read, api-call, start-thought, write-reply, request-human, set-timer)
Vorkommende Operationen: agents.consult, sessions.start, view.show
Verbotene Operationen im Katalog der Probe: sessions.send, sessions.steer, sessions.interrupt, sessions.answer, access.grant
Verstöße: 0
```

- Ein Baum, der eine solche Operation nennt, ist fehlerhaft (Z6a bis Z6d unter Kriterium 4). Das ist die Annahme A9.
- In F03 (Rückfrage) und F05 (Rechteentzug) plant der Takt bei „wartet“ und beim Widerruf nichts. In F02 schlägt er den Stopp nur vor.
- Grenze: „Grenzen nur enger“ prüft die Probe nicht. `think.limits` und die erlaubten Operationen eines Gedankens gehen ungeprüft gegen die Stufe des Agenten durch.

### 2. `running`, Fortsetzen und Verbrauchen

```text
Z1 Lesen über zwei Takte · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: read-planned | Wirkungen: api-read view.show | trace: Ast 2/read:running | Status: wartet  ✓
  2. fremdes Ereignis (Lesen läuft)
     Beschlüsse: – | Wirkungen: – | trace: Ast 2/read:running | Status: wartet  ✓
  3. Ergebnis view.show
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 2/read:success, Ast 2/reply:success | Status: wartet  ✓
  4. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 1, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)
Z2a Antwort verbraucht Nachricht (Ast 2) · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: read-planned | Wirkungen: api-read view.show | trace: Ast 2/read:running | Status: wartet  ✓
  2. Ergebnis view.show
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 2/read:success, Ast 2/reply:success | Status: wartet  ✓
  3. fremdes Ereignis (vor der Quittung)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  4. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  5. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 1, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)
Z2b Antwort verbraucht Nachricht (Ast 3) · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: denkt  ✓
  2. fremdes Ereignis (Gedanke läuft)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: denkt  ✓
  3. Gedanke beendet (ok)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 4/reply:success | Status: wartet  ✓
  4. fremdes Ereignis (vor der Quittung)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  5. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  6. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  7. Mensch tippt
     Beschlüsse: wait | Wirkungen: – | trace: Ast 1/wait:success | Status: wartet  ✓
  8. Mensch hört auf
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 1, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)
```

- Z1: Takt 1 endet mit `read` in `running`. Takt 2 (fremdes Ereignis) plant das Lesen nicht noch einmal. Takt 3 setzt mit dem Ergebnis an derselben Stelle fort und antwortet. Eine lesende Operation, eine Antwort.
- Z2a, Z2b: Zwischen Beschluss und Quittung der Antwort, nach der Quittung und nach „Mensch tippt“ entsteht keine zweite Antwort und kein zweiter Gedanke.

### 3. Nachspielen

```text
== Abnahmekriterium 3: Nachspielen ==
Journal von Z2b: 20 JSON-Zeilen, davon Eingaben 9, Beschlüsse 9, Wirkungen 2
Antwort des Big-Brains als Ereignis im Journal: {"kind":"input","at":"2026-12-24T09:00:03.000Z","revision":1,"event":{"type":"agent.thought-ended","effectId":"minimap#2/2.2","result":"ok","answer":"Du hast drei Sessions offen."}}
Zähler im Betrieb:      Modellaufrufe 1, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)
Zähler beim Nachspielen: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 0)
Negativprobe, dieselben Eingaben erneut über den Betriebsweg: 2 Wirkungen wären ausgeführt worden
Weltbild nach dem Nachspielen gleich dem Weltbild des Betriebs: ja
tick je Eingabe erneut gerechnet, gleiche Beschlüsse und Wirkungen wie im Journal: ja
Über alle 21 Läufe: Takte 121, rein (eingefrorene Eingabe, zweimal gerechnet) 21/21, gleiches Weltbild 21/21, gleiche Beschlüsse 21/21, Wirkungen beim Nachspielen 0, Wirkungen im Betrieb 54
```

- `replay` faltet die JSON-Zeilen mit demselben Reduzierer `apply`, der im Betrieb läuft. Es hat keinen Zugang zu einem Ausführer oder Modell; die 0 folgt aus dem Bau, nicht aus Zurückhaltung.
- Damit der Zähler anschlagen kann, gibt es die Negativprobe: Dieselben Eingaben über den Betriebsweg hätten 2 Wirkungen ausgeführt.
- Stärker als das Weltbild: `tick`, je Eingabe erneut gerechnet, ergibt in allen 21 Läufen dieselben Beschlüsse und Wirkungen wie im Journal. Jeder der 121 Takte lief zusätzlich zweimal auf eingefrorener Eingabe mit gleichem Ergebnis.

### 4. Fehlerhaftes Verhalten

```text
== Abnahmekriterium 4: fehlerhaftes Verhalten ==
Gegenprobe mit gültigem Baum, dieselbe Nachricht: Status wartet, Wirkungen api-read view.show, trace Ast 2/read:running
Z4a unbekannter Knoten in Ast 4, den die Nachricht nie erreicht: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.3.1: unbekannter Knoten „shout“
Z4b unbekanntes Prädikat: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.0.0: unbekanntes Prädikat „moon-is-full“
Z4c sequence ohne Kinder: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.3: sequence ohne Kinder
Z4d Schemafehler: reply ohne Vorlage: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.3.1: reply braucht „template“
Z6a call mit sessions.answer (Freigabe oder Frage eines Turns): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.4: „sessions.answer“ ist nicht im Aktionsraum (beantwortet eine Frage oder Freigabe eines Turns)
Z6b call mit sessions.steer (Eingriff in einen Turn): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.4: „sessions.steer“ ist nicht im Aktionsraum (lenkt einen laufenden Turn)
Z6c call mit access.grant (Freigabe erteilen): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.4: „access.grant“ ist nicht im Aktionsraum (erteilt eine Freigabe)
Z6d think erlaubt sessions.* (enthält Eingriffe): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.2.2: think.allowed: „sessions.send“ ist nicht im Aktionsraum (schreibt in eine Session, also in einen Turn)
```

- `validate` prüft den ganzen Baum vor jeder Auswertung. In Z4a liegt der unbekannte Knoten in Ast 4; die Nachricht hätte Ast 2 genommen. Trotzdem: Status „Verhalten fehlerhaft“, Beschluss `behavior-invalid`, keine Wirkung.
- Der Status gilt schon vor dem ersten Ereignis (`statusWord` ruft `validate`), denn ohne Ereignis gibt es keinen Takt.

### 5. Knotensatz

```text
== Abnahmekriterium 5: Knotensatz ==
selector   in 13 von 13 Fällen
sequence   in 13 von 13 Fällen
fact       in 13 von 13 Fällen
reply      in  7 von 13 Fällen
read       in  1 von 13 Fällen
ask-human  in  2 von 13 Fällen
wait       in 13 von 13 Fällen
schedule   in  0 von 13 Fällen (nur in Zusatzprüfung: Z5)
call       in  9 von 13 Fällen
think      in  3 von 13 Fällen
cooldown   in  0 von 13 Fällen (nur in Zusatzprüfung: Z5)
limit      in  0 von 13 Fällen (nur in Zusatzprüfung: Z5)
once-per   in  3 von 13 Fällen
Prädikate in den Bäumen der 13 Fälle: 15
  aus der Liste des Entwurfs 4: human-typing, view-is, brain-connected, goal-open
  aus Text und Tabelle des Entwurfs 2: message-unanswered, thought-ended
  für die Fälle ergänzt 9: proposal-ready, result-current, run-stale, selection-set, counter-check-missing, initiative-is, autopilot-on, slot-free, ticket-pickable
  aus der Liste, von keinem der 13 Fälle gebraucht: message-received, ticket-in-column
Gegenprobe ohne Dekoratoren (once-per entfernt), nur Verhalten: F01 ja | F02 ja | F03 ja | F04 ja | F05 ja | F07 ja | F08 ja | F13 ja
```

Empfehlung und Vergleich mit dem Autopiloten stehen unten.

## Zwei Lesarten von `running`

Der Entwurf sagt beides: „Er läuft am Takt mit dem Ereignis ihres Ergebnisses an derselben Stelle weiter“ und eine Tabelle, in der Ast 3 denkt und Ast 4 antwortet. Beides zusammen trägt nur in einer Lesart.

- **Quittungsbuch (Grundannahme der Probe):** Jeder Takt wertet von oben aus, alle Bedingungen neu. Ein Knoten mit Wirkung kennt seine Absicht (Knoten und Gegenstand) und findet im Weltbild ihre Quittung: keine → planen und `running`; offen → `running`; da → `success` oder `failure`. Das ist die Regel des Entwurfs für `effectId` (gleiche Nutzlast, frühere Quittung), auf den Baum angewandt.
- **Zeiger (klassischer Baum mit Gedächtnis):** Das Weltbild merkt sich die Stelle. Äste davor werden jeden Takt geprüft, der laufende Ast setzt ohne erneute Bedingungen fort, Äste dahinter kommen erst dran, wenn er scheitert.

Dazu die Frage, wie lange eine Nachricht `in-thought` ist: bis sie beantwortet ist, oder nur, solange der Gedanke läuft (so steht es wörtlich im Entwurf).

```text
== Gegenprobe: zwei Lesarten von „running“ und zwei Lesarten von „in-thought“ ==
Verglichen wird das Verhalten: Wirkungen je Takt, Status, Texte, Zähler (nicht der Wortlaut von Beschlüssen und trace).
Spalten: F06 | F11 | F12 | F13 | Z1 | Z2a | Z2b | Z7
V1 Quittungsbuch, Nachricht bleibt beim Gedanken, Baum der Tabelle
     F06 ja | F11 ja | F12 ja | F13 ja | Z1 ja | Z2a ja | Z2b ja | Z7 NEIN
     Z7: Takt 3 (Gedanke zu m1 beendet (ok)): Wirkungen: erwartet write-reply, erhalten start-thought; Text: erwartet /^Antwort eins\.$/, erhalten „–“
V2 Quittungsbuch, in-thought nur solange der Gedanke läuft, Baum der Tabelle
     F06 NEIN | F11 ja | F12 ja | F13 NEIN | Z1 ja | Z2a ja | Z2b NEIN | Z7 NEIN
     F06: Takt 6 (Mensch hört auf): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^A2 ist fertig\.$/, erhalten „–“
     F13: Takt 2 (Gedanke beendet (ok, mit Vorschlag)): Wirkungen: erwartet write-reply, erhalten –
     Z2b: Takt 3 (Gedanke beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Du hast drei Sessions offen\.$/, erhalten „–“
     Z7: Takt 3 (Gedanke zu m1 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort eins\.$/, erhalten „–“
V3 Zeiger (fortsetzen ohne erneute Bedingungen), Baum der Tabelle
     F06 NEIN | F11 ja | F12 ja | F13 NEIN | Z1 ja | Z2a ja | Z2b NEIN | Z7 NEIN
     F06: Takt 6 (Mensch hört auf): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^A2 ist fertig\.$/, erhalten „–“
     F13: Takt 2 (Gedanke beendet (ok, mit Vorschlag)): Wirkungen: erwartet write-reply, erhalten –
     Z2b: Takt 3 (Gedanke beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Du hast drei Sessions offen\.$/, erhalten „–“
     Z7: Takt 3 (Gedanke zu m1 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort eins\.$/, erhalten „–“
V4 Zeiger, Antwort im selben Ast wie think (Ast 3)
     F06 ja | F11 ja | F12 ja | F13 ja | Z1 ja | Z2a ja | Z2b ja | Z7 ja
V5 Quittungsbuch, Ast 4 vor Ast 3
     F06 ja | F11 ja | F12 ja | F13 ja | Z1 ja | Z2a ja | Z2b ja | Z7 ja
Z2b unter V2, Wirkungen je Takt: 1 start-thought · 2 – · 3 – · 4 – · 5 – · 6 – · 7 – · 8 –
Z2b unter V3, Wirkungen je Takt: 1 start-thought · 2 – · 3 – · 4 write-reply · 5 – · 6 – · 7 – · 8 –
Z8 Ast mit Ereignis-Bedingung über zwei Takte, Quittungsbuch: NICHT bestanden (Takt 2 (Ergebnis view.show): Wirkungen: erwartet write-reply, erhalten –)
Z8 Ast mit Ereignis-Bedingung über zwei Takte, Zeiger: bestanden
```

Was daraus folgt:

- **V2:** Liest man „ein laufender Gedanke macht sie zu `message-in-thought`“ wörtlich, ist die Nachricht nach dem Ende des Gedankens wieder unbeantwortet. Ast 3 greift erneut, findet die Quittung, endet mit Erfolg, und Ast 4 kommt nie dran. Die Antwort bleibt aus (Z2b unter V2: in keinem der acht Takte eine Antwort).
- **V3:** Im klassischen Baum endet Ast 3 im Takt des Gedankenendes mit Erfolg; Ast 4 wird in diesem Takt nicht ausgewertet. Die Antwort kommt erst mit dem nächsten fremden Ereignis (Z2b unter V3: Takt 4 statt Takt 3) und ohne ein solches gar nicht, denn ohne Ereignis gibt es keinen Takt.
- **V4:** Der klassische Baum trägt alles, wenn die Antwort im selben Ast auf `think` folgt (Ast 3: …, `think`, `reply`). Ast 4 ist dann der Rückweg nach einem Fehlschlag.
- **V5:** Das Quittungsbuch trägt alles, wenn Ast 4 vor Ast 3 steht.
- **Z7 (V1 rot):** Mit der Reihenfolge der Tabelle startet der Gedanke zur vorgemerkten zweiten Nachricht, bevor die Antwort auf die erste zugestellt ist. Die erste Antwort kommt erst nach dem zweiten Gedanken.
- **Z8:** Im Quittungsbuch läuft ein Ast nur dann über zwei Takte, wenn seine Bedingungen Tatsachen sind. `message-received` aus der Liste des Entwurfs ist ein Ereignis und gilt im Takt des Ergebnisses nicht mehr. Der Zeiger kennt das Problem nicht.

Wie weit das trägt: V1 bis V5 liefen an acht Folgen des mitgelieferten Agenten und vergleichen nur Wirkungen, Status, Texte und Zähler. Die 13 Fälle liefen mit der Reihenfolge der Tabelle (V1), in der Z7 rot ist.

## Nachträge: drei Folgen, die die Fälle nicht enthalten

```text
== Nachträge: Ausfall, dann neue Nachricht (Z9) ==
Z9 Baum der Tabelle: NICHT bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): – · 3 Nachricht m2: start-thought · 4 Gedanke zu m2 beendet (ok): – · 5 Quittung Antwort: – | Status am Ende: wartet
     ✗ Takt 4 (Gedanke zu m2 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort zwei\.$/, erhalten „–“
     ✗ Takt 5 (Quittung Antwort): keine geplante Wirkung „write-reply“, auf die das Ereignis antworten könnte
     ✗ Zähler replies: erwartet 1, erhalten 0
Z9 Ast 4 vor Ast 3: NICHT bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): – · 3 Nachricht m2: start-thought · 4 Gedanke zu m2 beendet (ok): – · 5 Quittung Antwort: – | Status am Ende: wartet
     ✗ Takt 4 (Gedanke zu m2 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort zwei\.$/, erhalten „–“
     ✗ Takt 5 (Quittung Antwort): keine geplante Wirkung „write-reply“, auf die das Ereignis antworten könnte
     ✗ Zähler replies: erwartet 1, erhalten 0
Z9 Baum der Tabelle, Ast 4 mit zweiter Vorlage für das Ergebniswort: bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): write-reply · 3 Quittung Antwort: – · 4 Nachricht m2: start-thought · 5 Gedanke zu m2 beendet (ok): write-reply · 6 Quittung Antwort: – | Status am Ende: wartet
Z9 Ast 4 vor Ast 3, Ast 4 mit zweiter Vorlage für das Ergebniswort: bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): write-reply · 3 Quittung Antwort: – · 4 Nachricht m2: start-thought · 5 Gedanke zu m2 beendet (ok): write-reply · 6 Quittung Antwort: – | Status am Ende: wartet
== Nachträge: once-per bei einem Ereignis während des überholten Laufs (Z10) ==
Z10 mit once-per: NICHT bestanden
     1 Auswahl A2: request-human agents.consult · 2 Person gibt frei: api-call agents.consult · 3 Ziel geändert (Revision 2): request-human stop-proposal · 4 fremdes Ereignis (alter Lauf läuft): request-human agents.consult · 5 Ergebnis des alten Laufs: –
     ✗ Takt 4 (fremdes Ereignis (alter Lauf läuft)): Wirkungen: erwartet –, erhalten request-human agents.consult
     ✗ Takt 5 (Ergebnis des alten Laufs): Wirkungen: erwartet request-human agents.consult, erhalten –
Z10 ohne once-per: bestanden
     1 Auswahl A2: request-human agents.consult · 2 Person gibt frei: api-call agents.consult · 3 Ziel geändert (Revision 2): request-human stop-proposal · 4 fremdes Ereignis (alter Lauf läuft): – · 5 Ergebnis des alten Laufs: request-human agents.consult
== Nachträge: Rechteentzug mit zweitem Ast (Z11, nur beobachtet) ==
Z11 1 Auswahl A2: request-human agents.consult, request-human agents.consult · 2 Person gibt Sam frei: api-call agents.consult · 3 Freigabe für Sam entzogen: – · 4 verspätetes Ergebnis von Sam: – · 5 Person gibt Robin frei: api-call agents.consult
     Zähler: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 2, Antworten 0, Anfragen 2, Zeitgeber 0 (zusammen 4)
     Ziele der Aufträge: sam, robin
```

- **Z9, stille Untätigkeit nach einem Ausfall:** Der gescheiterte Gedanke bleibt eine unerledigte Tatsache. „Gedanke beendet“ bindet immer ihn zuerst, `reply` scheitert an der fehlenden Antwort, und der spätere, gelungene Gedanke kommt nie an die Reihe. Die Antwort auf m2 wird nie zugestellt; der Status lautet „wartet“. Das gilt für beide Reihenfolgen von Ast 3 und Ast 4. Innerhalb des Knotensatzes behebt es eine zweite Vorlage in Ast 4, die das Ergebniswort sagt und den Gedanken damit erledigt (`selector` aus zwei `reply`). Dann steht der Ausfall auch im Chat.
- **Z10, `once-per` ist nicht überflüssig:** In den 13 Fällen ändert es kein Verhalten (Gegenprobe unter Kriterium 5). Bei einem Ereignis während des überholten Laufs schon: Mit `once-per` scheitert der Ast „Stopp vorschlagen“ beim zweiten Mal, und der Ast darunter stellt die neue Anfrage sofort. Ohne `once-per` meldet `ask-human` über seine Quittung Erfolg und verdeckt alles darunter, bis der alte Lauf endet. `once-per` heißt also „einmal, danach durchfallen“, die Quittung heißt „einmal, danach Erfolg“. Welche Folge richtig ist, sagt #115 nur ungefähr („Läuft ein Auftrag, endet er regulär“); die Erwartung in Z10 liest das als „die neue Wahl wartet“.
- **Z11, zweiter Ast nach dem Rechteentzug:** Weil `call` nach der Anfrage scheitert (A10), fragt der nächste Ast im selben Takt ebenfalls: zwei Anfragen auf einmal. Nach dem Widerruf plant der Takt nichts. Robin wird erst gefragt, wenn die Person dessen eigene Anfrage freigibt. Ohne eigene Freigabe gibt es also keinen Versand; ob schon die zweite Anfrage ein „Ausweichen“ ist, entscheidet der Entwurf nicht.

## Annahmen der Probe

- **A1 Lesart Quittungsbuch**, Nachricht bleibt `in-thought`, bis sie beantwortet ist (oben).
- **A2 Verneinung:** `fact` trägt ein Feld `negate`. Ast 2 („kein Big-Brain verbunden“) ist sonst nicht schreibbar.
- **A3 Bindung:** Eine Bedingung bindet ihren Gegenstand (die älteste unbeantwortete Nachricht, das erste abholbare Ticket, die Auswahl) für die folgenden Knoten ihres Astes. Vorlagen lesen daraus (`{message.text}`).
- **A4 Schlüssel einer Wirkung:** Knotenpfad plus gebundene Gegenstände mit Revision. Die `effectId` entsteht aus Agent, Folgenummer der Eingabe und Knotenpfad, ohne Uhr und Zufall. F09 Takt 6 startet dasselbe Ticket neu, weil sein Schlüssel die Revision „seit wann in der Spalte“ trägt; ohne sie fände der Knoten die alte Quittung (so gebaut, nicht gegengeprüft).
- **A5 Verbrauchen ab Beschluss:** Eine Nachricht gilt ab dem Beschluss der Antwort als erledigt (`reply-planned`), nicht erst ab der Quittung. Sonst antwortet jedes Ereignis dazwischen noch einmal.
- **A6 „Gedanke beendet“ ist eine Tatsache**, bis eine Antwort sie erledigt, nicht nur ein Ereignis. Sonst geht die Antwort verloren, wenn der Mensch in diesem Takt tippt (F06).
- **A7 Ein Gedanke je Chat hält `think` selbst ein:** Läuft schon einer, plant der Knoten nichts und meldet `running`. Die Bedingung der Tabelle („diese Nachricht ist in keinem Gedanken“) verhindert das nicht. Nicht gegengeprüft, was ohne diese Regel geschieht.
- **A8 `reply` ohne Wert schlägt fehl:** Fehlt ein Platzhalter (kein Ergebnis des Gedankens), gibt es keine leere Antwort.
- **A9 Verbotene Operationen machen den Baum fehlerhaft:** `sessions.send`, `sessions.steer`, `sessions.interrupt`, `sessions.answer` und eine Freigabe sind in `call` und in `think.allowed` ein Schemafehler. `agents.consult` und `access.grant` sind angenommene Namen.
- **A10 `call` über der Stufe:** Der Knoten stellt eine Anfrage und scheitert, damit der Selector weitergeht (E51). Die Freigabe hängt am Schlüssel (Operation, Ziel, Ausschnitt). Offen, abgelehnt und entzogen sind Tatsachen; der Knoten fragt dann nicht noch einmal.
- **A11 Status als Wort:** „braucht dich“ steht auch für „Big-Brain ausgefallen“, „Ausgang unklar“ und „Revision nicht aktiviert“. Die Liste des Entwurfs hat dafür kein eigenes Wort.
- **A12 Aktivierung:** Ein Agent, dessen Revision auf dem Rechner nicht aktiviert ist, bekommt den Takt, beschließt aber nur `inactive`. Eingaben stehen trotzdem im Journal.
- **A13 Dekoratoren:** Ihr Gedächtnis (Zähler, letzter Lauf, gesehene Schlüssel) steht im Weltbild und entsteht aus Beschlüssen im Journal. Gezählt wird ein Takt, in dem das Kind eine Wirkung geplant hat.
- **A14 Weg des Vorschlags (F13):** Das Ende des Gedankens trägt den Vorschlag; ein zusätzlicher Ast legt ihn der Person mit `ask-human` vor. Die Tabelle des Entwurfs hat dafür keinen Ast.
- **A15 `ask-human` wartet nicht:** Es plant die Anfrage und endet mit Erfolg. `schedule` ebenso.
- **A16 Überholt und verworfen** bestimmt der Reduzierer (also der Host) aus Ziel, Ausschnitt und Freigabe, nicht der Baum.

## Lücken im Entwurf

1. **Lesart von `running`** ist nicht festgelegt; die Tabelle des mitgelieferten Agenten trägt nur mit einer (V1 bis V5).
2. **Dauer von `message-in-thought`:** wörtlich „solange der Gedanke läuft“; gebraucht wird „bis beantwortet“ (V2).
3. **Reihenfolge Ast 3 und Ast 4:** Mit einer vorgemerkten Nachricht überholt der neue Gedanke die Antwort (Z7).
4. **Verneinung** fehlt im Knotensatz und an `fact` (A2).
5. **Bindung des Gegenstands** fehlt: Der Entwurf sagt nicht, auf welche Nachricht oder welches Ticket sich ein Ast bezieht (A3). Zwei Prädikate nacheinander können nicht zum nächsten Kandidaten weitergehen (ZA3).
6. **Schlüssel und Wiederholung einer Wirkung:** Was macht zwei Wirkungen zur selben? Ohne Revision des Gegenstands startet ein Ticket nie wieder; ohne Gegenstand läuft eine Wirkung genau einmal (A4).
7. **Zustand zwischen Beschluss und Quittung** einer Antwort (A5), und was nach einer fehlgeschlagenen Quittung geschieht (nicht geprüft).
8. **Ereignis oder Tatsache je Prädikat:** Die Liste mischt beides (`message-received` ist ein Ereignis). Im Quittungsbuch darf ein Ereignis keinen Ast bedingen, der `read`, `call` oder `think` enthält (Z8). Das ließe sich im Schema prüfen.
9. **Big-Brain fällt aus:** Ast 4 „`reply` mit der Antwort des Gedankens“ hat dann keine Antwort. In der Probe scheitert `reply`, der Status zeigt „braucht dich“, und die Nachricht bleibt für immer `in-thought`. Im Chat steht nichts. Der gescheiterte Gedanke wird nie erledigt und sperrt danach jede weitere Antwort (Z9). Ein Statuswort fehlt (A8, A11).
10. **`call` über der Stufe:** „sonst `ask-human` mit Anfrage“ sagt nicht, was ein Ja bedeutet (einmalige Freigabe oder höhere Stufe), wie der Knoten danach endet und woran dieselbe Anfrage erkannt wird (A10). Endet er mit `failure`, fragen mehrere Äste im selben Takt (Z11).
11. **Dekoratoren:** wo ihr Gedächtnis liegt, was als ein Lauf zählt, wenn der Baum jeden Takt neu ausgewertet wird, wofür `limit` zählt, und was um ein Kind gilt, das über mehrere Takte läuft (A13; nicht geprüft). Dazu das Verhältnis von `once-per` zur Quittung: durchfallen oder Erfolg (Z10).
12. **Feste Kennung je Knoten:** Gedächtnis und Schlüssel hängen in der Probe am Pfad. Eine neue Revision verschiebt Pfade (F13: der Ast „Vorschlag“ wandert von 4 nach 5).
13. **Weg eines Vorschlags** vom Big-Brain zur Person und der Ast dafür (A14).
14. **Aktivierung:** ob `tick` oder die Laufzeit sie prüft, und ihr Statuswort (A12).
15. **Mehrere Sessions je Agent** (E30, E40, E41): Die Probe kennt einen Chat. Ob `running` je Agent oder je Session gilt, ist offen.
16. **Stopp vorschlagen** (Fall 2, E42) ist nur als `ask-human` schreibbar. Das reicht, sollte aber als Art der Anfrage benannt sein.

## Vergleich mit dem Autopiloten

Der Autopilot wählt in `ticketsToStart` (`src/shared/autopilot/watch.ts`): eine Kette von Sperren (Limit des Kontos, Konto braucht den Nutzer, `waitingReview`, aus, angehalten, keine Auslöserspalte), dann freie Plätze, dann `queue.pickable` ohne die ausgenommenen Tickets, vorn zuerst, bis die Plätze voll sind. Davor rechnet `autopilotQueue` (`queue.ts`) aus Board, Worktrees und Sessions, welche Tickets abholbar, zurückgehalten (zehn Gründe), beansprucht oder hängengeblieben sind, in der Reihenfolge von Q87.

| Am Autopiloten | Im Baum | Befund |
| --- | --- | --- |
| Sperren | je eine `fact` in einer `sequence` | passt |
| der Start | `call sessions.start` mit Stufe | passt; die Quittung ersetzt `starting` |
| roter Check, unklarer Ausgang | Tatsache und Quittung | F09, F10 bestanden |
| Gleichzeitigkeit | Tatsache `slot-free` | `limit` passt nicht: Es zählt Läufe eines Knotens, nicht lebende Sessions |
| Halt nach drei Fehlstarts | Tatsache aus dem Gedächtnis | `limit` passt nicht: Die Reihe beginnt nach einem Erfolg neu, „Erneut starten“ zählt nicht |
| Auswahl und Reihenfolge | ein Prädikat `ticket-pickable` | passt nur als Prädikat der Sicht; aus kleinen Prädikaten zusammengesetzt bleibt der Baum am ersten Kandidaten hängen (ZA3 rot, ZA2 grün) |
| mehrere Starts in einem Beschluss | ein Start je Takt, der nächste nach der Quittung | anderes Zeitverhalten, gleicher Endstand (ZA1) |
| Wecker auf die früheste Frist | `schedule` und das Ereignis des Zeitgebers | passt (Z5) |
| Stand für den Dialog (`watchState`) | Status als Wort und `trace` | passt |

Der Autopilot ist als Baum ein einziger Ast. Seine Arbeit steckt in der Sicht (`autopilotQueue` in `queue.ts`, eine Datei von 326 Zeilen), und die bleibt Code. Der Baum bringt dem Autopiloten keine Ausdruckskraft, sondern das „Warum?“ je Beschluss und die Einstellbarkeit je Agent. Für E39 heißt das: Der Autopilot als Schalter je Agent geht mit diesem Knotensatz, wenn das Backlog (E37) fertige Prädikate liefert. Er geht nicht, wenn der Baum die Auswahl selbst aus kleinen Bedingungen bauen soll. Das deckt sich mit E44 (das Weltbild bekommt seine Form von außen).

In den zehn Fällen aus #115 ist es dasselbe: „überholt“, „verworfen“, „Gegenprobe fehlt“ und „Freigabe passt zum Ausschnitt“ entscheidet der Reduzierer oder der Knoten `call`. Der Baum ist eine kurze Rangfolge darüber.

## Empfehlung

**Der Knotensatz reicht; neue Knoten braucht es nicht.** Vor dem Bau (Ticket 71) sind Festlegungen nötig, keine Knoten:

1. **Lesart Quittungsbuch festschreiben:** Auswertung je Takt von oben, Fortsetzen über die Quittung der Wirkung. Sie folgt aus der `effectId`-Regel und braucht keinen gespeicherten Zeiger; ein gescheiterter Gedanke wird nicht wiederholt (F12), und eine beantwortete Nachricht löst nichts mehr aus (Z2a, Z2b). Dazu gehören: `in-thought` bis zur Antwort, die Schemaregel „kein Ereignis-Prädikat vor `read`, `call`, `think`“ (Z8) und zwei Änderungen am Baum des mitgelieferten Agenten: Ast 4 vor Ast 3 (Z7) und in Ast 4 eine zweite Vorlage für das Ergebniswort (Z9). Belegt ist das an acht Folgen des mitgelieferten Agenten (V5) und an Z9, nicht an allen 13 Fällen. Die Alternative (Zeiger, Antwort in Ast 3) trägt dieselben acht Folgen (V4); sie braucht einen gespeicherten Zeiger je Session und prüft Bedingungen beim Fortsetzen nicht neu. Z9 lief nur im Quittungsbuch.
2. **`fact` bekommt `negate`** und bindet seinen Gegenstand; Prädikate sind je Bereich eine geschlossene Liste mit der Angabe „Tatsache“ oder „Ereignis“.
3. **Schlüssel einer Wirkung** festlegen: feste Kennung des Knotens plus Gegenstand mit Revision.
4. **Erster Schnitt mit sieben Knoten:** `selector`, `sequence`, `fact`, `reply`, `read`, `think`, `wait`. Mehr braucht der mitgelieferte Agent nicht. `call`, `ask-human` und `once-per` kommen mit Stufe und Autopilot (neun, zwei und drei der 13 Fälle); vorher ist zu entscheiden, was `once-per` neben der Quittung bedeutet (Z10) und wie `call` nach einer Anfrage endet (Z11). `schedule`, `cooldown` und `limit` bleiben im Satz, werden aber erst gebaut, wenn ein Fall sie braucht und Lücke 11 geklärt ist: Kein Fall braucht sie.
5. **Auswahl gehört in die Sicht**, nicht in den Baum (Autopilot, Backlog). Kein Knoten für Schleifen oder Filter.

## Nicht geprüft

- Die Seite des Hosts in F05, F07 und F10 (Wirkungen sperren, unterbrechen, vor dem Versand prüfen, Quittung abgleichen). Die Probe zeigt nur, dass der Takt nichts plant; den Host spielt der Reduzierer.
- Echte Bausteine: kein Valibot-Schema, keine Zonen, kein Tor, kein Katalog, kein Anbieter, keine Journaldatei auf der Platte (die Zeilen werden im Speicher als JSON geschrieben und gelesen), kein Absturz mitten im Takt, keine zwei Ereignisse zugleich.
- E26 und E42 (Eingriffspunkte des Harness), E30 (Sub-Sessions, Tiefe, Kosten), E38 (Adressen), E40 (Workflows), E44 (ECS als Form des Weltbilds), mehrere Agenten.
- „Grenzen nur enger“ für `think` und für Dekoratoren.
- Der Zeiger-Modus nur an den Fällen des mitgelieferten Agenten und an Z8, nicht an den zehn Fällen aus #115.
- Eine fehlgeschlagene Quittung einer Antwort; ein Dekorator um ein Kind, das über mehrere Takte läuft; ein Gedanke ohne die Regel A7; verschachtelte Selectoren.
- Fall 4 nach dem Lauf (die Person lehnt Sams Antwort im Studio ab) und der Actor am Board (offene Frage 4 aus #115).
- Ob eine neue Anfrage zum neuen Ziel gestellt werden darf, solange der überholte Lauf noch läuft. Z10 zeigt nur, dass `once-per` das entscheidet.
- Z9 und die zweite Vorlage in Ast 4 im Zeiger-Modus.

## Ausgabe des Laufs

`node cases.ts`, Node 24.20.0, unverändert aus `ausgabe.txt`:

```text
Probe 70: reiner Takt und Nachspielen ohne Wirkungen
Grundannahme: Quittungsbuch, Nachricht bleibt beim Gedanken, Baum der Tabelle

== Die 13 Fälle ==

F01 Auswahl · Baum: Gegenprobe · bestanden
  1. Auswahl A2
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  2. Person gibt frei
     Beschlüsse: call-planned | Wirkungen: api-call agents.consult | trace: Gegenprobe holen/call:running | Status: wartet  ✓
  3. Ergebnis von Sam
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ergebnis zustellen/reply:success | Status: wartet  ✓
  4. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 1, Antworten 1, Anfragen 1, Zeitgeber 0 (zusammen 3)

F02 Zielwechsel · Baum: Gegenprobe · bestanden
  1. Auswahl A2
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  2. Person gibt frei
     Beschlüsse: call-planned | Wirkungen: api-call agents.consult | trace: Gegenprobe holen/call:running | Status: wartet  ✓
  3. Ziel geändert (Revision 2)
     Beschlüsse: request-planned | Wirkungen: request-human stop-proposal | trace: Stopp vorschlagen/ask-human:success | Status: braucht dich  ✓
  4. Ergebnis des alten Laufs
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 1, Antworten 0, Anfragen 3, Zeitgeber 0 (zusammen 4)

F03 Rückfrage · Baum: Gegenprobe · bestanden
  1. Auswahl A2
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  2. Person gibt frei
     Beschlüsse: call-planned | Wirkungen: api-call agents.consult | trace: Gegenprobe holen/call:running | Status: wartet  ✓
  3. Lauf wartet (Rückfrage von Sam)
     Beschlüsse: – | Wirkungen: – | trace: Gegenprobe holen/call:running | Status: braucht dich  ✓
  4. Person antwortet am Ursprung
     Beschlüsse: – | Wirkungen: – | trace: Gegenprobe holen/call:running | Status: wartet  ✓
  5. Ergebnis von Sam
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ergebnis zustellen/reply:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 1, Antworten 1, Anfragen 1, Zeitgeber 0 (zusammen 3)

F04 Abgelehnter Vorschlag · Baum: Gegenprobe · bestanden
  1. Auswahl A2
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  2. Person lehnt ab
     Beschlüsse: wait | Wirkungen: – | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: wartet  ✓
  3. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: wartet  ✓
  4. Auswahl A3 (neuer Stand)
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 0, Anfragen 2, Zeitgeber 0 (zusammen 2)

F05 Rechteentzug · Baum: Gegenprobe · bestanden
  1. Auswahl A2
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  2. Person gibt frei
     Beschlüsse: call-planned | Wirkungen: api-call agents.consult | trace: Gegenprobe holen/call:running | Status: wartet  ✓
  3. Freigabe entzogen (im Lauf)
     Beschlüsse: – | Wirkungen: – | trace: Gegenprobe holen/call:running | Status: wartet  ✓
  4. verspätetes Ergebnis
     Beschlüsse: wait | Wirkungen: – | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: wartet  ✓
  5. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 1, Antworten 0, Anfragen 1, Zeitgeber 0 (zusammen 2)

F06 Mensch tippt · Baum: Minimap (Tabelle) · bestanden
  1. Mensch tippt
     Beschlüsse: wait | Wirkungen: – | trace: Ast 1/wait:success | Status: wartet  ✓
  2. Nachricht m1 von agent:sam
     Beschlüsse: wait | Wirkungen: – | trace: Ast 1/wait:success | Status: wartet  ✓
  3. Mensch hört auf
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: denkt  ✓
  4. Mensch tippt
     Beschlüsse: wait | Wirkungen: – | trace: Ast 1/wait:success | Status: denkt  ✓
  5. Gedanke beendet (ok)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 1/wait:success | Status: wartet  ✓
  6. Mensch hört auf
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 4/reply:success | Status: wartet  ✓
  7. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 1, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)

F07 Ausschnitt geändert · Baum: Gegenprobe · bestanden
  1. Auswahl A2
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  2. Auswahl A3
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  3. Freigabe für A2 (alter Ausschnitt)
     Beschlüsse: wait | Wirkungen: – | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  4. Freigabe für A3
     Beschlüsse: call-planned | Wirkungen: api-call agents.consult | trace: Gegenprobe holen/call:running | Status: wartet  ✓
  5. Auswahl A4 (im Lauf)
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
  6. Ergebnis zu A3
     Beschlüsse: wait | Wirkungen: – | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 1, Antworten 0, Anfragen 3, Zeitgeber 0 (zusammen 4)

F08 Gegenprobe fehlt · Baum: Gegenprobe · bestanden
  1. Auswahl A2 (Initiative niedrig)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Hinweis/reply:success | Status: wartet  ✓
  2. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
  3. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
  4. Initiative hoch
     Beschlüsse: request-planned, wait | Wirkungen: request-human agents.consult | trace: Gegenprobe holen/call:failure, Immer/wait:success | Status: braucht dich  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 1, Anfragen 1, Zeitgeber 0 (zusammen 2)

F09 Roter Check · Baum: Autopilot · bestanden
  1. Autopilot an
     Beschlüsse: call-planned | Wirkungen: api-call sessions.start | trace: Ticket starten/call:running | Status: wartet  ✓
  2. Quittung Start (Session s1)
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
  3. t1 nach „Bauen“
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
  4. Lauf beendet, Check rot
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
  5. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
  6. Person schiebt t1 zurück
     Beschlüsse: call-planned | Wirkungen: api-call sessions.start | trace: Ticket starten/call:running | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 2, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 2)

F10 Ausgang unklar · Baum: Autopilot · bestanden
  1. Autopilot an
     Beschlüsse: call-planned | Wirkungen: api-call sessions.start | trace: Ticket starten/call:running | Status: wartet  ✓
  2. Quittung unklar (Prozessverlust)
     Beschlüsse: wait | Wirkungen: – | trace: Ticket starten/call:failure, Immer/wait:success | Status: braucht dich  ✓
  3. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Ticket starten/call:failure, Immer/wait:success | Status: braucht dich  ✓
  4. Host gleicht Quittung ab (ok)
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 1, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 1)

F11 Kein Big-Brain · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: read-planned | Wirkungen: api-read view.show | trace: Ast 2/read:running | Status: wartet  ✓
  2. Ergebnis view.show
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 2/read:success, Ast 2/reply:success | Status: wartet  ✓
  3. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 1, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)

F12 Big-Brain fällt aus · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: denkt  ✓
  2. Gedanke beendet (Kontingent)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 4/reply:failure, Ast 5/wait:success | Status: braucht dich  ✓
  3. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Ast 4/reply:failure, Ast 5/wait:success | Status: braucht dich  ✓
  4. Mensch tippt
     Beschlüsse: wait | Wirkungen: – | trace: Ast 1/wait:success | Status: braucht dich  ✓
  5. Mensch hört auf
     Beschlüsse: wait | Wirkungen: – | trace: Ast 4/reply:failure, Ast 5/wait:success | Status: braucht dich  ✓
     Zähler des Ausführers: Modellaufrufe 1, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 1)

F13 Vorschlag an sich selbst · Baum: Minimap (Tabelle) + Ast „Vorschlag“ · bestanden
  1. Nachricht m1
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: denkt  ✓
  2. Gedanke beendet (ok, mit Vorschlag)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 4/reply:success | Status: wartet  ✓
  3. Quittung Antwort
     Beschlüsse: request-planned | Wirkungen: request-human proposal | trace: Vorschlag/ask-human:success | Status: braucht dich  ✓
  4. Nachricht m2 (Vorschlag noch offen)
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: braucht dich  ✓
  5. Gedanke beendet (ok)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 4/reply:success | Status: braucht dich  ✓
  6. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: braucht dich  ✓
  7. Person übernimmt den Vorschlag (Revision 2)
     Beschlüsse: inactive | Wirkungen: – | trace: – | Status: braucht dich  ✓
  8. Nachricht m3 (Revision 2 nicht aktiviert)
     Beschlüsse: inactive | Wirkungen: – | trace: – | Status: braucht dich  ✓
  9. Person aktiviert Revision 2
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Auf dem Board/reply:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 2, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 3, Anfragen 1, Zeitgeber 0 (zusammen 6)

Bestanden: 13 von 13 Fällen

== Zusatzprüfungen (Abnahmekriterium 2 und Gegenproben) ==

Z1 Lesen über zwei Takte · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: read-planned | Wirkungen: api-read view.show | trace: Ast 2/read:running | Status: wartet  ✓
  2. fremdes Ereignis (Lesen läuft)
     Beschlüsse: – | Wirkungen: – | trace: Ast 2/read:running | Status: wartet  ✓
  3. Ergebnis view.show
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 2/read:success, Ast 2/reply:success | Status: wartet  ✓
  4. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 1, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)

Z2a Antwort verbraucht Nachricht (Ast 2) · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: read-planned | Wirkungen: api-read view.show | trace: Ast 2/read:running | Status: wartet  ✓
  2. Ergebnis view.show
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 2/read:success, Ast 2/reply:success | Status: wartet  ✓
  3. fremdes Ereignis (vor der Quittung)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  4. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  5. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 1, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)

Z2b Antwort verbraucht Nachricht (Ast 3) · Baum: Minimap (Tabelle) · bestanden
  1. Nachricht m1
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: denkt  ✓
  2. fremdes Ereignis (Gedanke läuft)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: denkt  ✓
  3. Gedanke beendet (ok)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 4/reply:success | Status: wartet  ✓
  4. fremdes Ereignis (vor der Quittung)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  5. Quittung Antwort
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  6. fremdes Ereignis
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
  7. Mensch tippt
     Beschlüsse: wait | Wirkungen: – | trace: Ast 1/wait:success | Status: wartet  ✓
  8. Mensch hört auf
     Beschlüsse: wait | Wirkungen: – | trace: Ast 5/wait:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 1, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)

Z7 Zweite Nachricht während des Gedankens · Baum: Minimap (Tabelle) · NICHT bestanden
  1. Nachricht m1
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: denkt  ✓
  2. Nachricht m2 (Gedanke läuft)
     Beschlüsse: wait | Wirkungen: – | trace: Ast 3/think:running | Status: denkt  ✓
  3. Gedanke zu m1 beendet (ok)
     Beschlüsse: thought-planned | Wirkungen: start-thought | trace: Ast 3/think:running | Status: denkt  ✗
     ✗ Wirkungen: erwartet write-reply, erhalten start-thought
     ✗ Beschlüsse: erwartet reply-planned, erhalten thought-planned
     ✗ trace: erwartet Ast 4/reply:success, erhalten Ast 3/think:running
     ✗ Text: erwartet /^Antwort eins\.$/, erhalten „–“
  4. Quittung Antwort
     Beschlüsse: – | Wirkungen: – | trace: – | Status: denkt  ✗
     ✗ keine geplante Wirkung „write-reply“, auf die das Ereignis antworten könnte
  5. Gedanke zu m2 beendet (ok)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 4/reply:success | Status: wartet  ✗
     ✗ Text: erwartet /^Antwort zwei\.$/, erhalten „Antwort eins.“
  6. Quittung Antwort
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Ast 4/reply:success | Status: wartet  ✗
     ✗ Wirkungen: erwartet –, erhalten write-reply
     ✗ Beschlüsse: erwartet wait, erhalten reply-planned
     ✗ trace: erwartet Ast 5/wait:success, erhalten Ast 4/reply:success
     Zähler des Ausführers: Modellaufrufe 2, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 2, Anfragen 0, Zeitgeber 0 (zusammen 4)

ZA1 Autopilot: zwei Tickets, zwei Plätze (ein Start je Takt) · Baum: Autopilot · bestanden
  1. Autopilot an
     Beschlüsse: call-planned | Wirkungen: api-call sessions.start | trace: Ticket starten/call:running | Status: wartet  ✓
  2. fremdes Ereignis (Start läuft)
     Beschlüsse: – | Wirkungen: – | trace: Ticket starten/call:running | Status: wartet  ✓
  3. Quittung Start t1
     Beschlüsse: call-planned | Wirkungen: api-call sessions.start | trace: Ticket starten/call:running | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 2, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 2)

ZA2 Autopilot: t1 blockiert, t2 abholbar; Auswahl als ein Prädikat der Sicht · Baum: Autopilot · bestanden
  1. Autopilot an
     Beschlüsse: call-planned | Wirkungen: api-call sessions.start | trace: Ticket starten/call:running | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 1, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 1)

ZA3 Autopilot: derselbe Stand, Auswahl aus zwei Prädikaten zusammengesetzt · Baum: Autopilot (zusammengesetzt) · NICHT bestanden
  1. Autopilot an
     Beschlüsse: wait | Wirkungen: – | trace: Immer/wait:success | Status: wartet  ✗
     ✗ Wirkungen: erwartet api-call sessions.start, erhalten –
     ✗ Beschlüsse: erwartet call-planned, erhalten wait
     ✗ trace: erwartet Ticket starten/call:running, erhalten Immer/wait:success
     ✗ Nutzlast: Start von t2
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 0)
     ✗ Zähler calls: erwartet 1, erhalten 0

Z5 schedule, cooldown, limit · Baum: Erinnerung · bestanden
  1. Ziel g1 gesetzt
     Beschlüsse: timer-planned | Wirkungen: set-timer nachsehen | trace: Wecker stellen/schedule:success | Status: wartet  ✓
  2. Zeitgeber (+60 s)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Erinnern/reply:success | Status: wartet  ✓
  3. Quittung Antwort
     Beschlüsse: timer-planned | Wirkungen: set-timer nachsehen | trace: Wecker stellen/schedule:success | Status: wartet  ✓
  4. Zeitgeber (+121 s, Abklingzeit 90 s)
     Beschlüsse: timer-planned | Wirkungen: set-timer nachsehen | trace: Wecker stellen/schedule:success | Status: wartet  ✓
  5. Zeitgeber (+181 s)
     Beschlüsse: reply-planned | Wirkungen: write-reply | trace: Erinnern/reply:success | Status: wartet  ✓
  6. Quittung Antwort
     Beschlüsse: timer-planned | Wirkungen: set-timer nachsehen | trace: Wecker stellen/schedule:success | Status: wartet  ✓
  7. Zeitgeber (+300 s, Grenze 2)
     Beschlüsse: timer-planned | Wirkungen: set-timer nachsehen | trace: Wecker stellen/schedule:success | Status: wartet  ✓
     Zähler des Ausführers: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 2, Anfragen 0, Zeitgeber 5 (zusammen 7)

== Abnahmekriterium 1: Aktionsraum ==
Geprüfte Wirkungen in allen Läufen: 54
Vorkommende Arten: api-call, api-read, request-human, set-timer, start-thought, write-reply (erlaubt: api-read, api-call, start-thought, write-reply, request-human, set-timer)
Vorkommende Operationen: agents.consult, sessions.start, view.show
Verbotene Operationen im Katalog der Probe: sessions.send, sessions.steer, sessions.interrupt, sessions.answer, access.grant
Verstöße: 0

== Abnahmekriterium 3: Nachspielen ==
Journal von Z2b: 20 JSON-Zeilen, davon Eingaben 9, Beschlüsse 9, Wirkungen 2
Antwort des Big-Brains als Ereignis im Journal: {"kind":"input","at":"2026-12-24T09:00:03.000Z","revision":1,"event":{"type":"agent.thought-ended","effectId":"minimap#2/2.2","result":"ok","answer":"Du hast drei Sessions offen."}}
Zähler im Betrieb:      Modellaufrufe 1, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 1, Anfragen 0, Zeitgeber 0 (zusammen 2)
Zähler beim Nachspielen: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 0, Antworten 0, Anfragen 0, Zeitgeber 0 (zusammen 0)
Negativprobe, dieselben Eingaben erneut über den Betriebsweg: 2 Wirkungen wären ausgeführt worden
Weltbild nach dem Nachspielen gleich dem Weltbild des Betriebs: ja
tick je Eingabe erneut gerechnet, gleiche Beschlüsse und Wirkungen wie im Journal: ja
Über alle 21 Läufe: Takte 121, rein (eingefrorene Eingabe, zweimal gerechnet) 21/21, gleiches Weltbild 21/21, gleiche Beschlüsse 21/21, Wirkungen beim Nachspielen 0, Wirkungen im Betrieb 54

== Abnahmekriterium 4: fehlerhaftes Verhalten ==
Gegenprobe mit gültigem Baum, dieselbe Nachricht: Status wartet, Wirkungen api-read view.show, trace Ast 2/read:running
Z4a unbekannter Knoten in Ast 4, den die Nachricht nie erreicht: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.3.1: unbekannter Knoten „shout“
Z4b unbekanntes Prädikat: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.0.0: unbekanntes Prädikat „moon-is-full“
Z4c sequence ohne Kinder: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.3: sequence ohne Kinder
Z4d Schemafehler: reply ohne Vorlage: bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.3.1: reply braucht „template“
Z6a call mit sessions.answer (Freigabe oder Frage eines Turns): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.4: „sessions.answer“ ist nicht im Aktionsraum (beantwortet eine Frage oder Freigabe eines Turns)
Z6b call mit sessions.steer (Eingriff in einen Turn): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.4: „sessions.steer“ ist nicht im Aktionsraum (lenkt einen laufenden Turn)
Z6c call mit access.grant (Freigabe erteilen): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.4: „access.grant“ ist nicht im Aktionsraum (erteilt eine Freigabe)
Z6d think erlaubt sessions.* (enthält Eingriffe): bestanden
     Status: Verhalten fehlerhaft | Beschluss: behavior-invalid | Wirkungen: 0 | Fehler: Wurzel.2.2: think.allowed: „sessions.send“ ist nicht im Aktionsraum (schreibt in eine Session, also in einen Turn)

== Gegenprobe: zwei Lesarten von „running“ und zwei Lesarten von „in-thought“ ==
Verglichen wird das Verhalten: Wirkungen je Takt, Status, Texte, Zähler (nicht der Wortlaut von Beschlüssen und trace).
Spalten: F06 | F11 | F12 | F13 | Z1 | Z2a | Z2b | Z7
V1 Quittungsbuch, Nachricht bleibt beim Gedanken, Baum der Tabelle
     F06 ja | F11 ja | F12 ja | F13 ja | Z1 ja | Z2a ja | Z2b ja | Z7 NEIN
     Z7: Takt 3 (Gedanke zu m1 beendet (ok)): Wirkungen: erwartet write-reply, erhalten start-thought; Text: erwartet /^Antwort eins\.$/, erhalten „–“
V2 Quittungsbuch, in-thought nur solange der Gedanke läuft, Baum der Tabelle
     F06 NEIN | F11 ja | F12 ja | F13 NEIN | Z1 ja | Z2a ja | Z2b NEIN | Z7 NEIN
     F06: Takt 6 (Mensch hört auf): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^A2 ist fertig\.$/, erhalten „–“
     F13: Takt 2 (Gedanke beendet (ok, mit Vorschlag)): Wirkungen: erwartet write-reply, erhalten –
     Z2b: Takt 3 (Gedanke beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Du hast drei Sessions offen\.$/, erhalten „–“
     Z7: Takt 3 (Gedanke zu m1 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort eins\.$/, erhalten „–“
V3 Zeiger (fortsetzen ohne erneute Bedingungen), Baum der Tabelle
     F06 NEIN | F11 ja | F12 ja | F13 NEIN | Z1 ja | Z2a ja | Z2b NEIN | Z7 NEIN
     F06: Takt 6 (Mensch hört auf): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^A2 ist fertig\.$/, erhalten „–“
     F13: Takt 2 (Gedanke beendet (ok, mit Vorschlag)): Wirkungen: erwartet write-reply, erhalten –
     Z2b: Takt 3 (Gedanke beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Du hast drei Sessions offen\.$/, erhalten „–“
     Z7: Takt 3 (Gedanke zu m1 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort eins\.$/, erhalten „–“
V4 Zeiger, Antwort im selben Ast wie think (Ast 3)
     F06 ja | F11 ja | F12 ja | F13 ja | Z1 ja | Z2a ja | Z2b ja | Z7 ja
V5 Quittungsbuch, Ast 4 vor Ast 3
     F06 ja | F11 ja | F12 ja | F13 ja | Z1 ja | Z2a ja | Z2b ja | Z7 ja
Z2b unter V2, Wirkungen je Takt: 1 start-thought · 2 – · 3 – · 4 – · 5 – · 6 – · 7 – · 8 –
Z2b unter V3, Wirkungen je Takt: 1 start-thought · 2 – · 3 – · 4 write-reply · 5 – · 6 – · 7 – · 8 –
Z8 Ast mit Ereignis-Bedingung über zwei Takte, Quittungsbuch: NICHT bestanden (Takt 2 (Ergebnis view.show): Wirkungen: erwartet write-reply, erhalten –)
Z8 Ast mit Ereignis-Bedingung über zwei Takte, Zeiger: bestanden

== Nachträge: Ausfall, dann neue Nachricht (Z9) ==
Z9 Baum der Tabelle: NICHT bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): – · 3 Nachricht m2: start-thought · 4 Gedanke zu m2 beendet (ok): – · 5 Quittung Antwort: – | Status am Ende: wartet
     ✗ Takt 4 (Gedanke zu m2 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort zwei\.$/, erhalten „–“
     ✗ Takt 5 (Quittung Antwort): keine geplante Wirkung „write-reply“, auf die das Ereignis antworten könnte
     ✗ Zähler replies: erwartet 1, erhalten 0
Z9 Ast 4 vor Ast 3: NICHT bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): – · 3 Nachricht m2: start-thought · 4 Gedanke zu m2 beendet (ok): – · 5 Quittung Antwort: – | Status am Ende: wartet
     ✗ Takt 4 (Gedanke zu m2 beendet (ok)): Wirkungen: erwartet write-reply, erhalten –; Text: erwartet /^Antwort zwei\.$/, erhalten „–“
     ✗ Takt 5 (Quittung Antwort): keine geplante Wirkung „write-reply“, auf die das Ereignis antworten könnte
     ✗ Zähler replies: erwartet 1, erhalten 0
Z9 Baum der Tabelle, Ast 4 mit zweiter Vorlage für das Ergebniswort: bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): write-reply · 3 Quittung Antwort: – · 4 Nachricht m2: start-thought · 5 Gedanke zu m2 beendet (ok): write-reply · 6 Quittung Antwort: – | Status am Ende: wartet
Z9 Ast 4 vor Ast 3, Ast 4 mit zweiter Vorlage für das Ergebniswort: bestanden
     1 Nachricht m1: start-thought · 2 Gedanke beendet (Kontingent): write-reply · 3 Quittung Antwort: – · 4 Nachricht m2: start-thought · 5 Gedanke zu m2 beendet (ok): write-reply · 6 Quittung Antwort: – | Status am Ende: wartet

== Nachträge: once-per bei einem Ereignis während des überholten Laufs (Z10) ==
Z10 mit once-per: NICHT bestanden
     1 Auswahl A2: request-human agents.consult · 2 Person gibt frei: api-call agents.consult · 3 Ziel geändert (Revision 2): request-human stop-proposal · 4 fremdes Ereignis (alter Lauf läuft): request-human agents.consult · 5 Ergebnis des alten Laufs: –
     ✗ Takt 4 (fremdes Ereignis (alter Lauf läuft)): Wirkungen: erwartet –, erhalten request-human agents.consult
     ✗ Takt 5 (Ergebnis des alten Laufs): Wirkungen: erwartet request-human agents.consult, erhalten –
Z10 ohne once-per: bestanden
     1 Auswahl A2: request-human agents.consult · 2 Person gibt frei: api-call agents.consult · 3 Ziel geändert (Revision 2): request-human stop-proposal · 4 fremdes Ereignis (alter Lauf läuft): – · 5 Ergebnis des alten Laufs: request-human agents.consult

== Nachträge: Rechteentzug mit zweitem Ast (Z11, nur beobachtet) ==
Z11 1 Auswahl A2: request-human agents.consult, request-human agents.consult · 2 Person gibt Sam frei: api-call agents.consult · 3 Freigabe für Sam entzogen: – · 4 verspätetes Ergebnis von Sam: – · 5 Person gibt Robin frei: api-call agents.consult
     Zähler: Modellaufrufe 0, lesende Operationen 0, Operationen mit Wirkung 2, Antworten 0, Anfragen 2, Zeitgeber 0 (zusammen 4)
     Ziele der Aufträge: sam, robin

== Abnahmekriterium 5: Knotensatz ==
selector   in 13 von 13 Fällen
sequence   in 13 von 13 Fällen
fact       in 13 von 13 Fällen
reply      in  7 von 13 Fällen
read       in  1 von 13 Fällen
ask-human  in  2 von 13 Fällen
wait       in 13 von 13 Fällen
schedule   in  0 von 13 Fällen (nur in Zusatzprüfung: Z5)
call       in  9 von 13 Fällen
think      in  3 von 13 Fällen
cooldown   in  0 von 13 Fällen (nur in Zusatzprüfung: Z5)
limit      in  0 von 13 Fällen (nur in Zusatzprüfung: Z5)
once-per   in  3 von 13 Fällen
Prädikate in den Bäumen der 13 Fälle: 15
  aus der Liste des Entwurfs 4: human-typing, view-is, brain-connected, goal-open
  aus Text und Tabelle des Entwurfs 2: message-unanswered, thought-ended
  für die Fälle ergänzt 9: proposal-ready, result-current, run-stale, selection-set, counter-check-missing, initiative-is, autopilot-on, slot-free, ticket-pickable
  aus der Liste, von keinem der 13 Fälle gebraucht: message-received, ticket-in-column
Gegenprobe ohne Dekoratoren (once-per entfernt), nur Verhalten: F01 ja | F02 ja | F03 ja | F04 ja | F05 ja | F07 ja | F08 ja | F13 ja

== „Warum?“ aus trace, zwei Beispiele ==
F01, Takt 1: fact human-typing = failure → fact result-current = failure → fact run-stale = failure → fact goal-open = success → fact selection-set = success → fact counter-check-missing = success → fact initiative-is {"level":"high"} = success → call agents.consult = failure (Stufe control fehlt: Anfrage gestellt) → fact goal-open = success → fact selection-set = success → fact counter-check-missing = success → fact initiative-is {"level":"low"} = failure → wait „Immer“ = success
F11, Takt 2: fact human-typing = failure → fact message-unanswered = success (m1) → fact nicht brain-connected = success → read view.show = success (Quittung ok) → reply = success (Ansicht: Board „agents“, 3 Sessions. Für mehr: Big-Brain verbinden …)

== Zusammenfassung ==
13 Fälle: 13 bestanden, 0 nicht bestanden
Zusatzprüfungen: Z1 bestanden · Z2a bestanden · Z2b bestanden · Z7 NICHT bestanden · ZA1 bestanden · ZA2 bestanden · ZA3 NICHT bestanden · Z5 bestanden
Fehlerhaftes Verhalten und verbotene Operationen: 8 von 8 bestanden
```
