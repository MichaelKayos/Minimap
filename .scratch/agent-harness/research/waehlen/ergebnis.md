# Wählen statt Lenken: die Fälle aus agents-actors-and-personas/49

19. Dezember 2026 · zu [agent-harness/02](../../issues/02-waehlen-statt-lenken.md) · [Spec, Leitidee 2](../../spec.md#leitidee) · [Ticket 49](../../../agents-actors-and-personas/issues/49-verhaltenssteuerung.md) · [Verhalten und Planung](../../../agents-actors-and-personas/specs/agent-runtime.md#verhalten-und-planung)

## Worum es geht

Die Frage: Trägt die Trennung „Behavior Tree, GOAP oder Regeln wählen den nächsten Auftrag (Agent, Rolle, Ausschnitt, Grenzen); das Modell löst ihn frei; Freigaben liegen nicht im Aktionsraum des Planers“ alle Fälle aus Ticket 49, ohne dass das Verhaltensmodell in einen Turn eingreift?

**Nummerierung.** Ticket 02 zählt nach der [FreeHand-Recherche](../freehand/uebernahme.md#spannungsfeld-freehand-gegen-behavior-tree-und-goap): dort ist **H1** „Wählen statt Lenken“ und **H2** „Krücke je Modellstufe“. Die Spec zählt nach dem Grilling: dort ist **H1** „Rund um die Schleife“ und **H2** „Wählen statt Lenken“. Dieses Dokument nennt die Grundsätze deshalb beim Namen.

**Methode und Grenze.** Eine aufgezeichnete Folge aus Ticket 49 gibt es noch nicht. Ticket 49 hat den praktischen Vergleich offen. Vorhanden ist die [Vorprobe](../../../agents-actors-and-personas/research/agent-runtime/probe.test.mjs) mit den Ereignissen `allow`, `deny`, `dispatch`, `result`, `restore` und `revoke` für eine einmalige Konsultation. Die Fälle sind deshalb auf Papier an dieser Vorprobe, an `agent-runtime.md`, an `zusammenarbeit.md` (Agent-Editor) und am gebauten Autopiloten durchgespielt. Nichts davon wurde ausgeführt. Welcher Mechanismus (Regeln, Behavior Tree, GOAP) gewinnt, entscheidet weiter Ticket 49. Dieses Ergebnis legt nur die Grenze fest, innerhalb der der Vergleich läuft.

## Begriffe für den Durchgang

- **Lauf**: eine Ausführung von Start bis „wartet“ oder „beendet“. Auf Ebene **M** (eigener Modellaufruf: Interview, Konsultation, Beitrag am Board) ist ein Lauf genau ein Modellaufruf. Auf **N** ist er ein Turn der nativen Session. Auf **T** ist er die ganze Session, weil Minimap dort nur Start und Ende sieht.
- **Entscheidungspunkt**: begonnen, wartet, beendet. Das ist die Grundform der Laufereignisse aus H4 ([03](../../issues/03-gemeinsame-laufereignisse.md)). Ein Lauf, der auf eine Rückfrage oder eine Freigabe wartet, ist für das Verhaltensmodell ein Entscheidungspunkt, auch wenn der Turn technisch nur angehalten ist.
- **Eingriff in einen Turn**: alles, was während eines Laufs dessen Weg, Inhalt oder Ende verändert, also Umlenken, Nachrichten einschieben, Fragen beantworten oder abbrechen.

## Fall für Fall

| # | Fall (Quelle) | Ereignis der Vorprobe | Entscheidungspunkt | Wer entscheidet | Ebene | Urteil |
|---|---|---|---|---|---|---|
| 1 | **Auswahl.** Alex wählt A2 aus, eine Gegenprobe durch Sam wäre sinnvoll (49, agent-runtime) | vor `allow` | Vor dem Lauf. Das Signal „Auswahl geändert“ führt zur Wahl „Sam konsultieren“ mit Ausschnitt A2, Rolle UX Researcher und Grenzen. Fehlt die Freigabe, legt das Verhaltensmodell nur eine Anfrage vor. | Verhaltensmodell wählt, Person gibt frei | H wählt, M läuft | **getragen** |
| 2 | **Zielwechsel.** Die Person verschiebt Ziele im Agent-Editor oder wechselt das Thema (58, I12: nur die Person wechselt das Thema) | keines | Ohne laufenden Auftrag: Die nächste Wahl folgt dem neuen Ziel. Läuft ein Auftrag, endet er regulär. Sein Ergebnis bleibt an Ziel und Stand gebunden und gilt als überholt, wie ein Vorschlag zu A2, wenn A3 aktuell ist. | Verhaltensmodell am nächsten Entscheidungspunkt; Abbruch nur durch die Person (Stopp) | H | **getragen mit Änderung**: Der Auftrag trägt Ziel-ID und Zielrevision; „überholt“ ist ein Zustand des Ergebnisses. Offen ist, ob das Verhaltensmodell einen Stopp beantragen darf (Frage an den Nutzer). |
| 3 | **Rückfrage.** Sam fragt während der Konsultation nach (agent-runtime, Ablauf) | Lauf endet in „wartet“ (nicht in der Vorprobe) | Wartepunkt. Die Antwort gibt die Person am Ursprung. Zusätzlicher Kontext ist ein neuer Ausschnitt und braucht eine neue Freigabe. | Modell stellt die Frage, der Host legt sie unter „Braucht dich“, die Person antwortet | M (Konsultation), N (Frage in nativer Session), H | **getragen**. Das Verhaltensmodell beantwortet nie eine offene Frage eines laufenden Turns. Es kann danach nur einen neuen Auftrag wählen. Der Autopilot handelt schon so (Q6: Session steht auf *braucht dich*; Q8: der Platz wird frei). |
| 4 | **Abgelehnter Vorschlag.** Die Person lehnt die Freigabe ab (`deny`) oder im Studio Sams Antwort | `deny` | Vor dem Lauf (Freigabe) oder nach dem Lauf (Vorschlag). Danach wählt das Verhaltensmodell neu. Eine Alternative, etwa Robin statt Sam, ist ein neuer Auftrag mit eigener Freigabe. | Person entscheidet, Verhaltensmodell wählt danach | H | **getragen mit Änderung**: Die Ablehnung wird eine Tatsache im Weltzustand (Ziel, Stand, Art des Auftrags), damit derselbe Vorschlag erst nach einer Änderung von Ziel oder Stand wiederkommt. Einen Umweg ohne Freigabe gibt es nicht, weil jeder Versand an der Freigabe vorbeimuss. Die Vorprobe belegt: `deny` endet ohne Modellaufruf. |
| 5 | **Rechteentzug.** Die Person widerruft die Freigabe, während Sam arbeitet | `revoke` | **Im Lauf.** Neue Wirkungen werden sofort gesperrt, der Abbruch wird signalisiert, und eine verspätete Antwort wird nicht übernommen. | Person und Rechtebesitzer im Host, **nicht** das Verhaltensmodell | H, durchgesetzt über N (Unterbrechen) und M (Ergebnis verwerfen); auf T nur Prozess stoppen und Ergebnis nicht übernehmen | **Gegenbeispiel** zu „jede Entscheidung fällt zwischen zwei Läufen“, aber **nicht** zu „Wählen statt Lenken“: Der Eingriff gehört zur Freigabe, und die liegt außerhalb des Aktionsraums. Danach sieht das Verhaltensmodell nur das Ereignis „Freigabe entzogen“ und darf nicht auf einen anderen Versand ausweichen (agent-runtime). |
| 6 | **Die Person tippt noch** (agent-runtime, Agent-Editor: Ast „Person schreibt“) | keines | Vor dem Lauf: Zeitpunkt „abwarten“, eine gewählte Vertiefung bleibt vorgemerkt. Läuft schon ein Auftrag, hält der Host die Zustellung des Ergebnisses zurück. | Verhaltensmodell (Zeitpunkt) | H | **getragen mit Änderung**: Der Zeitpunkt umfasst Start und Zustellung. |
| 7 | **Ausschnitt geändert** (A2 → A3) | `dispatch` und `result` mit `current: 'A3'` → `changed` | Vor dem Versand prüft der Host und verlangt eine neue Freigabe. Nach dem Lauf bleibt das Ergebnis an A2. | Host prüft; Verhaltensmodell darf einen neuen Auftrag zu A3 vorschlagen | H | **getragen**, in der Vorprobe belegt |
| 8 | **Gegenprobe fehlt** (agent-runtime) | keines | Vor dem Lauf. Je nach Initiative ein Hinweis ohne Modellaufruf oder ein Auftrag mit Alternativen. | Verhaltensmodell (Art des Auftrags, Rolle aus der Initiative) | H, bei Alternativen M | **getragen**. Ob die Alternativen ihre Aufrufe wert sind, misst Ticket 49. |
| 9 | **Roter Check** (Autopilot Q7, Gegenbeispiel der Recherche) | keines | Nach dem Lauf: Das Ticket bleibt in „Bauen“, kein neuer Start. | Wähler des Autopiloten | H | **getragen**. Die Zeile `**Check rot:**` schreibt allerdings die Session selbst, weil die Vorlage es verlangt. Das ist Lenken über die erste Nachricht (T) und nicht über das Verhaltensmodell. Es gehört zur Frage „Struktur je Modellstufe“ ([harness-evaluation/02](../../../harness-evaluation/issues/02-vorlage-je-modellstufe.md)). |
| 10 | **Ausgang unklar** nach Prozessverlust | `restore` → `unclear` | Nach dem Lauf: Quittung abgleichen, Wiederholung sperren. | Host (Besitzer des Auftrags) | H | **getragen**; das Verhaltensmodell ist nicht beteiligt |

**Annahme, nicht geprüft:** Der Moduswechsel am Board ([44](../../../agents-actors-and-personas/issues/44-initiative-am-board.md)) passt in dasselbe Muster, wenn der Modus die Rolle des nächsten Auftrags ist und jeder Beitrag ein eigener Lauf. Der Board-Chat nutzt aber den nativen Composer (`zusammenarbeit.md`, „Board-Chat und Flow-Übergabe“), und nach K2 laufen Zeigen, Erklären und Zeichnen parallel. Ein Actor am Board kann also eine lange native Session sein, in der ein Moduswechsel mitten im Lauf ankäme. Das ist der Fall, der die Grenze am ehesten belastet (offene Frage 4).

**Bilanz.** Sechs der zehn Fälle sind getragen (1, 3, 7, 8, 9, 10), drei mit einer Änderung, die nur Daten betrifft (2: Ziel-ID im Auftrag, 4: Ablehnung im Weltzustand, 6: Zeitpunkt auch für die Zustellung), einer ist Gegenbeispiel zur Zeitregel (5). Bei keinem greift das Verhaltensmodell in einen Turn ein. Im Lauf greift nur die Person ein, mit Lenken, Einreihen, Unterbrechen und Stopp über den Composer (G8–G10, G27) und mit dem Widerruf einer Freigabe, den der Rechtebesitzer im Host durchsetzt. Offen bleibt Fall 2: ob das Verhaltensmodell bei einem Zielwechsel einen Stopp **beantragen** darf, den die Person bestätigt.

## Aktionsraum des Verhaltensmodells

| Element | Inhalt | Beispiel Autopilot | Beispiel Konsultation |
|---|---|---|---|
| **Auftrag** | Art und Gegenstand (Ticket, Konsultation, Hinweis, Abwarten), gebunden an Ziel-ID, Zielrevision und Ausgangsstand | abholbares Ticket aus der Auslöserspalte | „Sam konsultieren“ zu A2 |
| **Agent** | `agentId` mit Profilrevision; Anbieter, Modell und Aufwand innerhalb der Einstellungen | Anbieter, Modell, Aufwand aus dem Dialog | Sam |
| **Rolle** | Einsatz mit Rolle, Modus oder Initiative, Vorlage der ersten Nachricht | Einstieg `auto-ticket` oder `auto-bug-ticket` mit Vorlage | UX Researcher, Antwort an Alex |
| **Ausschnitt** | Worktree, freigegebener Auszug, Kontextpaket | Worktree des Tickets | Auszug aus A2 |
| **Grenzen** | Budget, Zeit, Werkzeuge, Rechtemodus, **nur enger** als die Decke, die die Person gesetzt hat, nie weiter | Gleichzeitigkeit, Rechtemodus, künftig [laufgrenzen/01](../../../laufgrenzen/issues/01-grenzen-je-ebene.md) | ein Versuch, Zeit- und Kostenlimit |
| **Zeitpunkt** | jetzt, abwarten, vormerken, Zustellung zurückhalten | freier Platz | nicht, solange die Person schreibt |

**Nicht im Aktionsraum:** Freigaben erteilen oder erweitern; Antworten auf offene Fragen eines laufenden Turns; Inhalte eines Turns (jede Nachricht nach der ersten, Werkzeugwahl, Lösungsweg); Vorschläge anwenden (K3); einen laufenden Auftrag umlenken oder abbrechen.

## Der Autopilot ist schon ein solcher Wähler

Der Autopilot wählt heute auf Ebene H den nächsten Auftrag für Sessions auf T und greift nie in eine laufende Session ein. „Ausschalten holt nichts Neues, laufende Sessions laufen weiter“ (Q20). „Zurück nach ‚Bauen‘ startet nichts“ (Q24). Minimap ruft selbst kein Modell auf (Q5). Der Wähler ist eine reine Funktion über Tatsachen, also ein fest verdrahteter Prioritätsselektor:

| Element | Regel | Funktion |
|---|---|---|
| Auftrag | Q1 Auslöserspalte, Q2 nur `task`/`bug` mit erledigten Blockern und ohne laufende Session, Q9 Reihenfolge, Q51 Auswahl | `autopilotQueue` in [queue.ts](../../../../src/shared/autopilot/queue.ts), `ticketsToStart` in [watch.ts](../../../../src/shared/autopilot/watch.ts) |
| Rolle | Q25 Einstieg je Typ, Q26 Vorlage je Einstieg | `autopilotEntryOf`, `autopilotTemplate` in [unattended-start.ts](../../../../src/shared/autopilot/unattended-start.ts) |
| Agent | Anbieter, Modell, Aufwand aus dem Dialog; eine Vorlage darf sie nicht still wechseln | `autopilotStartInput`, `acceptsAutopilotTemplate` |
| Ausschnitt | Q6 immer mit Worktree vom aktuellen `HEAD` | Start des Wächters |
| Grenzen | Q8 Gleichzeitigkeit, Q15 Rechtemodus (nie „Alles erlauben“), Q14 Halt nach 3 Fehlstarts | `occupiedSlots`, `autopilotPermissionMode`, `ticketsToStart` |
| Zeitpunkt | freier Platz, Q7 kein neuer Versuch bei rotem Check, Q24 Neustart nur aus der Auslöserspalte | `ticketsToStart`, `excluded` |

`autopilotPermissionMode` wählt einen Rechtemodus. Das passt nur dann zu „Freigaben liegen nicht im Aktionsraum“, wenn der Wähler die Decke der Person übernimmt oder enger setzt. Heute übernimmt er die Wahl aus dem Dialog und schließt „Alles erlauben“ aus. Daher die Ergänzung „Grenzen nur enger“.

## Empfehlung

**Urteil: bestätigen, Wortlaut anpassen.** „Wählen statt Lenken“ (Leitidee 2, Spec-H2) wird verbindlich. Der Wortlaut der Leitidee 2 bekommt drei Präzisierungen:

1. **Entscheidungspunkte statt „zwischen zwei Läufen“.** Das Verhaltensmodell entscheidet bei „begonnen“, „wartet“ und „beendet“. Wartepunkte zählen dazu.
2. **Im Lauf greift nur die Person ein.** Lenken, Einreihen, Unterbrechen und Stopp gehen über den Composer, der Widerruf einer Freigabe über den Rechtebesitzer im Host. Das Verhaltensmodell greift nie in einen Lauf ein und sieht nur die Ereignisse danach.
3. **Grenzen nur enger.** Das Verhaltensmodell setzt Grenzen innerhalb der Decke der Person und erweitert sie nie.

Je Fall: 1, 3, 7, 8, 9, 10 bestätigen wie beschrieben; 2, 4, 6 mit der genannten Datenänderung bestätigen; 5 als Gegenbeispiel zur Zeitregel festhalten, das den Grundsatz bestätigt.

**Nicht durch diesen Grundsatz geklärt** ist das Lenken über die erste Nachricht (Vorlagen, Skills, `AGENTS.md`). Die Autopilot-Vorlage gibt einen Ablauf vor (Q38, Q41). Ob das schwächeren Modellen hilft und starken schadet, misst [harness-evaluation/02](../../../harness-evaluation/issues/02-vorlage-je-modellstufe.md) (Recherche-H2 „Krücke je Modellstufe“).

## Bautickets, die folgen würden (nicht angelegt)

| Ticket | Bereich | Wann |
|---|---|---|
| Aktionsraum als geschlossenes Valibot-Schema (Auftrag, Agent, Rolle, Ausschnitt, Grenzen, Zeitpunkt) und eine reine Wahlfunktion `Weltzustand → Wahl \| Abwarten`, mit Ziel-ID im Auftrag, Zustand „überholt“ und Ablehnungen im Weltzustand; Bäume als Dateien mit Schema (H3) | agents-actors-and-personas | nach dem Vergleich in 49 |
| Ereignisse „Auswahl geändert“ und „Ziel geändert“ in der Vorprobe, damit der Vergleich in 49 die ganze Folge abspielen kann | agents-actors-and-personas (Teil von 49, kein eigenes Ticket) | vor dem Vergleich |
| ADR „Das Verhaltensmodell wählt, das Modell löst“ mit Glossareinträgen **Aktionsraum** und **Entscheidungspunkt** | agent-harness | sobald der Nutzer bestätigt |
| Wahl des Autopiloten auf dieselbe Auftragsform abbilden (ein Zuständiger je Anliegen, [04](../../issues/04-gemeinsame-bausteine.md)) | always-on-agents | erst, wenn ein zweiter Wähler gebaut wird |

„Wartet“ als Entscheidungspunkt ist ein Hinweis für das bestehende Ticket [03](../../issues/03-gemeinsame-laufereignisse.md), kein neues Ticket.

## Offene Fragen

1. Darf das Verhaltensmodell bei einem Zielwechsel einen Stopp **beantragen**, den die Person bestätigt, oder läuft ein überholter Auftrag immer zu Ende (Fall 2)?
2. Gilt „Grenzen nur enger“ auch für den Rechtemodus des Autopiloten, sodass eine Vorlage oder ein Verhaltensbaum ihn nie über die Wahl im Dialog hebt?
3. Soll Ticket 02 die Nummerierung der Recherche (H1, H2) durch die Namen der Grundsätze ersetzen, damit sie nicht mit H1–H8 der Spec verwechselt wird?
4. Ist ein Actor am Board ein Lauf je Beitrag (M) oder eine lange native Session (N)? Im zweiten Fall käme ein Moduswechsel mitten im Lauf an. Er müsste dann wie eine Eingabe der Person über den Composer laufen oder bis zum nächsten Entscheidungspunkt warten. Das klären 44 und Draft-PR #79.
