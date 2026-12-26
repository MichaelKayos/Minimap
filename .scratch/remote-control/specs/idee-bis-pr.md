# Von der Idee zum Backlog

Stand 25.12.2026 · Clickdummy angenommen, Tickets 16 bis 37 gebaut und in der Prüfspalte, 38 offen

## Problem

Unterwegs lässt sich kein Vorhaben beginnen, und wer auf einem Rechner plant und auf einem anderen bauen lässt, sieht den Fortschritt nicht an einer Stelle. Der Autopilot liest nur Tickets im ausgecheckten Branch, das Label `autopilot` auf GitHub wertet niemand aus, und die Pull Requests gleichen sich nur auf Knopfdruck ab. Quelle: Auftrag des Nutzers vom 24.12.2026.

## Ziel

Ein klarer Weg auf der Handyseite: Idee oder gewünschtes Ergebnis beschreiben, im Gespräch schärfen, als Draft-PR ablegen, an den Autopiloten auf einem anderen Rechner geben und im Backlog verfolgen.

## Anforderungen

- **A1** · muss · Auf der Handyseite beschreibt man eine Idee oder ein gewünschtes Ergebnis; daraus beginnt ein Gespräch mit einem Agenten. · Quelle: Auftrag
- **A2** · muss · Der Agent klärt offene Entscheidungen Frage für Frage; daraus entsteht ein Draft-PR mit Plan und Tickets. · Quelle: Auftrag
- **A3** · muss · Ein Autopilot auf einem anderen Rechner findet den übergebenen Draft-PR und arbeitet ihn ab. · Quelle: Auftrag
- **A4** · muss · Das Backlog auf der Handyseite zeigt die Pull Requests von GitHub mit Fortschritt und aktualisiert sich selbst. · Quelle: Auftrag
- **A5** · muss · Native Chats führen Befehle aus, auch vom Handy begonnene. · Quelle: Auftrag
- **A6** · muss · Das Backlog beruht auf Git und seinen Branches; GitHub ergänzt es, ist aber nicht nötig. · Quelle: Nutzer am 25.12.2026

## Entscheidungen

Vom Nutzer am 24.12.2026.

1. **Übergabe über das Label:** „An Autopilot geben“ setzt `autopilot` am Draft-PR. Der andere Rechner sucht danach, holt den Branch in einen eigenen Worktree und arbeitet dessen Tickets ab; der Fortschritt landet im selben Pull Request. Ändert Q88 in [Autopilot über Rechner hinweg](../../always-on-agents/specs/rechneruebergreifend.md) (nur der ausgecheckte Branch).
2. **Rechte im Gespräch:** Nur für diesen Ablauf schreibt der Agent ohne Rückfrage, und nur im frisch angelegten Worktree. Befehle fragen weiter nach. Ausnahme zu Entscheidung 4 im [Ausbau](ausbau.md).
3. **Anlegen auf GitHub:** Den Draft-PR legt Minimap an, erst auf Antippen. Repository und Sichtbarkeit (öffentlich, privat) stehen davor da.
4. **Jedes Projekt:** Minimap bringt den Ablauf mit, unabhängig von Skills im Repository.

## Entschieden am Clickdummy

Vom Nutzer am 24.12.2026 angenommen („wir nehmen auch alle drei, passt so weit“).

[Clickdummy](../prototype/ausbau/README.md), Zustände `#idee` bis `#pr-frage`.

5. **Startseite:** Die Handyseite öffnet mit „Was soll entstehen?“. Oben stehen die Reiter Idee, Sessions, Backlog und Gerät (Entscheidung 13 im [Ausbau](ausbau.md)). Ein Feld für Idee und Ergebnis, keine Auswahl der Art.
6. **Eine Frage nach der anderen:** mit Empfehlung, Antworten zum Antippen und Freitext. Der Entwurf daneben zeigt Ergebnis, nummerierte Entscheidungen, offene Fragen und Tickets.
7. **Backlog nach Geschehen:** Braucht dich, Autopilot arbeitet, Wartet auf Autopilot, Zur Prüfung, In Arbeit. Ersetzt die Filter der Liste im Ausbau.
8. **Fortschritt:** erledigte von allen Tickets, dazu Stufe und CI, aus GitHub gelesen. Der Abgleich läuft nur, solange die Liste offen ist.
9. **Frage des Autopiloten:** Sie steht am Pull Request. Die Antwort im Composer beginnt auf diesem Rechner eine Session dazu; das Handy schreibt keinen Kommentar.

10. **Composer immer unten:** Auf der Startseite, im Gespräch, bei Fragen, in Chats und am Pull Request steht dasselbe Eingabefeld am unteren Rand. Freitext zu einer Frage gehört dorthin, nicht in die Karte.
11. **Der Composer der App:** Handy und Rechner nutzen dieselbe Darstellung (Rahmen, Feld, Leiste, runder Sendeknopf, Zugriffs- und Modellwahl). Am Handy entfällt, was dort nicht geht: Skills und Mail. Textdateien nimmt es seit 59, die Kontextanzeige steht dort im Kopf (62).

## Festgelegt im Design-Review

Aus den Befunden abgeleitet, am Clickdummy zu sehen und vom Nutzer am 24.12.2026 angenommen.

- Die Empfehlung einer Frage ist benannt, aber nicht vorausgewählt. Auswahl und eigener Text gehen zusammen ab.
- Ein Draft-PR darf offene Fragen haben, die Übergabe an den Autopiloten nicht.
- Eine Idee bleibt unter „Im Gespräch“, bis sie übergeben ist; die Übergabe lässt sich zurücknehmen, bis ein Rechner anfängt.
- Ideen, Anlegen und Übergeben brauchen das Recht „Sessions starten“.

## Befehle in nativen Chats

Vom Nutzer am 24.12.2026 entschieden; gilt am Rechner und für Chats, die das Handy beginnt.

12. **Bash mit Rückfrage:** Jeder neue Befehl fragt. „Für diese Session erlauben“ gilt für genau denselben Befehl und endet mit dem Chat; gespeichert wird es nie. Löst „Befehle bleiben einmalig“ (G2) ab.
13. **Vorgabe „Erst fragen“:** Neue native Chats dürfen Dateien ändern und Befehle ausführen, jeweils nach Freigabe. „Nur lesen“ bleibt wählbar. Kann ein Anbieter keine Befehle freigeben, gilt „Mit Dateifreigabe“, sonst „Nur lesen“.
14. **Am Handy** stehen „Nur lesen“ und „Erst fragen“ zur Wahl. Ergänzt Entscheidung 4 im [Ausbau](ausbau.md); „Arbeitsordner freigeben“ und „Ohne Rückfragen“ bleiben am Rechner. Freigeben kann das Handy nur mit dem Recht „Freigaben und Terminaleingaben“.

15. **Warteschlange:** Ein eingereihter Folgeauftrag geht nach einem erfolgreichen Abschluss auch bei „Erst fragen“ von selbst ab, weil dort jede Aktion fragt. Eine Ablehnung, ein gescheitertes Werkzeug und das Schließen pausieren. Aufträge ohne Rückfragen reiht Minimap weiterhin nie ein.
16. **„Alles erlauben“** (Nutzer am 25.12.2026: „die freigaben waren mir auch zuviel, ich möchte in der lage sein alle befehle zu erlauben, quasi ein auto-mode“): dritte Wahl neben „Einmal erlauben“ und „Für diese Session erlauben“, am Rechner und am Handy, dazu am Handy beim Start und am Eingabefeld. Der Chat fragt dann vor Befehlen, Dateien und Werkzeugen nicht mehr; Fragen an den Nutzer stellt er weiter. Es gilt für den ganzen Chat samt eingereihter Folgeaufträge, bis er schließt oder jemand „Wieder fragen“ bzw. „Erst fragen“ wählt, und wird nie gespeichert. Vorgabe bleibt „Erst fragen“ (13). Vom Handy braucht es das Recht „Freigaben und Terminaleingaben“, auch beim Start. Ergänzt 12 und 14.

## Chat am Handy

Aus dem Review vom 25.12.2026, das der Nutzer mit Verbesserung und Politur beauftragt hat.

17. **Freigabe mit einem Tipper:** „Einmal erlauben“ und „Für diese Session erlauben“ wirken sofort; die Karte darüber zeigt, was geschieht. Nur „Alles erlauben“ fragt nach. Was von selbst unter dem Finger erscheint, nimmt 600 ms lang nichts an: Vorher gab ein Doppeltipp auf „Senden“ einen Befehl frei.
18. **Ein Verlauf für alle Sessions:** Auch Chats, in die das Handy schreibt, zeigen Werkzeuge mit maskiertem Ziel und lassen Älteres nachladen; Ausgaben der Werkzeuge bleiben am Rechner.
19. **Höhe zuerst für den Verlauf:** Der Status steht im Kopf neben dem Projekt. Beim Tippen entfallen die Reiter, bis die Tastatur zugeht; an schmalen Reitern steht nur die Zahl, das Wort als Überschrift der Liste.

## Chat als Mittelpunkt

Vom Nutzer am 25.12.2026.

20. **Hauptchat:** Die Handyseite öffnet mit **Chat**, nicht mehr mit „Idee“: nur das Eingabefeld, dann ein dauerhaftes Gespräch je Projekt im Arbeitsordner. Es geht nach seinem Ende weiter; ein neues beginnt erst, wenn das alte archiviert ist. Ersetzt die Startseite aus 5.
21. **Abzweigen:** Aus dem Hauptchat entstehen Sessions und Ideen, auf Wunsch mit seiner letzten Nachricht und Antwort. „Idee mit Draft-PR“ ist ein Arbeitsordner in „Neue Session“, kein eigener Reiter; Ideen stehen bei den Sessions. Ersetzt „Eine Idee bleibt unter ‚Im Gespräch‘“ aus dem Design-Review.
22. **Arbeitsordner teilen:** Ein Start vom Handy gilt wie einer am Rechner (ADR 0024): Arbeitet dort schon jemand, steht „geteilt“ dabei, und der Start geht trotzdem. Nur die Antwort an den Autopiloten braucht den Ordner für sich.
23. **Session am Pull Request:** Unter der Übersicht führt ein Knopf in die Session zu diesem Pull Request oder beginnt eine. Fehlt der Worktree, legt Minimap ihn vom Branch auf GitHub an, nie aus einem Fork. Wartet eine Frage des Autopiloten, gilt das Eingabefeld ihr; sonst beginnt es seit 58 eine Session zum Pull Request. Ändert 10.
24. **Eingabefeld im Seitenfluss:** Es steht ohne eigene Fläche und Trennlinie unter dem Verlauf.
25. **Abgleich auf Knopfdruck:** Neben dem letzten Abgleich holt „GitHub abgleichen“ den Stand sofort. Der Knopf fehlt, wenn kein gezeigtes Projekt auf GitHub liegt.

## Backlog aus Git

Vom Nutzer am 25.12.2026: „The baseline of the backlog should be git, then on top what github offers.“ Begründung und Verworfenes in [ADR 0061](../../../docs/adr/0061-das-backlog-kommt-aus-git.md).

26. **Datensätze aus allen Branches:** Das Backlog liest `.minimap/pull-requests/*.md` aus jedem Branch, der nicht in main ist, ohne ihn auszuchecken. Es gilt der Datensatz, der den Branch nennt, in dem er liegt; fehlt er dort, der auf main. Liegt der Branch in einer Arbeitskopie, gilt deren Datei. Das gilt auch für die Liste am Rechner.
27. **Erledigt nach Git:** Liegt der Datensatz auf main und ist die Arbeit dort angekommen (der Branch oder der Kopf-Commit aus dem Datensatz ist in main enthalten), ist der Pull Request erledigt, auch wenn der Datensatz noch „open“ sagt. Nach einem Squash-Merge erkennt Git das nicht; dann muss der Datensatz auf main es sagen, oder GitHub.
28. **Abgleichen:** erst `git fetch` von `origin`, dann GitHub, falls erreichbar. Scheitert eins, gilt das andere weiter. Der Knopf heißt „Abgleichen“ und fehlt nie. Ändert 25.
29. **GitHub obendrauf:** Von dort kommen Nummer, Entwurf, CI, Reviews, Kommentare und die Übergabe an den Autopiloten. Ohne GitHub fehlen nur diese Angaben.
30. **Branches ohne Pull Request:** eingeklappt unter dem Backlog, mit Namen, letztem Commit und Abstand zu main.

## Wege zwischen Chat, Sessions und Backlog

Aus dem zweiten Review vom 25.12.2026, das der Nutzer mit Blick auf Bedienung und Informationsarchitektur beauftragt hat. Vorbilder: das Postfach nach Dringlichkeit bei Linear, die Freigaben vom Handy bei Claude Code und Codex.

31. **Was dich braucht, ist überall zu sehen:** Auch am Reiter Backlog steht, wie viele Pull Requests auf eine Antwort warten, und die Zahlen laufen über einer geöffneten Session weiter. Der Rechner holt dafür höchstens alle fünf Minuten einen neuen Stand. Ergänzt 8.
32. **Die Zeile nennt den Wunsch:** Eine wartende Session zeigt Frage, Befehl oder Datei, aber nur einem Gerät mit dem Recht für Freigaben. Nach einer Antwort führt „Nächste“ zur nächsten wartenden Session.
33. **Session und Pull Request kennen sich gegenseitig:** Jede Session nennt ihren Pull Request, in der Liste und als Knopf im Kopf.
34. **Der Pull Request beginnt mit der Arbeit:** Frage, fehlgeschlagene Prüfungen, Sessions, Tickets, dann die gekürzte Beschreibung und die Details. Von roten Prüfungen aus steht in der Session schon ein Vorschlag für die Nachricht. Die übrigen Reiter gehören dem Lesen.
35. **Ein Projekt für beide Listen:** Die Wahl gilt für Sessions und Backlog und ist in „Neue Session“ vorgewählt. Im Hauptchat ist der Name des Projekts zugleich die Auswahl.
36. **Zurück führt zum Chat:** Ein anderer Reiter liegt über dem Chat; erst von dort verlässt „Zurück“ die Seite. Ein Reiter öffnet immer seine Liste, nie das zuletzt Geöffnete: Dort steht oben, was dich braucht.
37. **Meldung führt ans Ziel:** Ein Tipp öffnet die Session oder den Pull Request, der sie auslöste. Die Meldung trägt nur die Kennung.
38. **Vorhandener Branch:** Gibt es den Branch schon, checkt der neue Worktree ihn aus. Er rückt vorher nur vorwärts; eigene Commits bleiben. Ergänzt 23.
39. **Rote CI braucht dich:** solange keine Session und kein Autopilot daran arbeitet. Sie zählt am Reiter mit, meldet sich aber nicht. „In Arbeit“ heißt „Offen“. Ändert 7.
40. **Abzweigungen im Kopf:** Ein Knopf mit Zahl im Kopf des Hauptchats zeigt, was aus ihm entstand; eine abgezweigte Session führt mit „aus Chat“ zurück. Ergänzt 21.
41. **Chat am Rechner:** „Chat“ steht fest über den Sessions und führt dasselbe Gespräch wie am Handy. In der Liste darunter fehlt er.
42. **Freigabe in einer Zeile:** „Ablehnen“ und „Einmal erlauben“; was mehr erlaubt, steht am Pfeil daneben, am Handy wie am Rechner.
43. **Vorgaben je Gerät:** Unter „Einstellungen“ stehen Modell, Aufwand, Berechtigungen und Arbeitsordner für neue Chats. Sie liegen im Browser des Geräts, neben seinem Zugang.

## Aufbau wie eine iOS-App

Vom Nutzer am 25.12.2026: „We will have a title bar with a back button top left, page title, action buttons. Main Content, Composer, bottom navigation bar.“ Vorbilder: die Apps von Claude und GitHub für iOS.

44. **Vier Teile je Ansicht:** Titelleiste, Inhalt, Eingabefeld, Navigation. In der Titelleiste stehen links „Zurück“, daneben Name und Stand, rechts die Aktionen in einer Kapsel. Ein Reiter selbst hat kein „Zurück“.
45. **Navigation unten:** Chat, Sessions, Backlog, Einstellungen (63) in einer Kapsel am unteren Rand. Beim Tippen weicht sie der Tastatur. Ersetzt die Reiter am oberen Rand.
46. **Filter und Sortierung im Backlog:** in einer Zeile unter dem Titel, die seitlich rollt: Sortierung, Projekt, Status, Stufe, CI. Vorgabe bleibt die Gruppierung nach Status (19); jede andere Sortierung ist eine Liste, in der die Zeile den Status selbst nennt.
47. **Plus heißt neue Idee:** oben rechts in Sessions und Backlog, seit 58 nicht mehr im Chat. „Idee mit Draft-PR“ ist vorgewählt und bleibt änderbar.
48. **Neue Session ohne Umweg:** Unter der Liste der Sessions steht ein Eingabefeld; die erste Nachricht beginnt sie. Den Knopf „Neue Session“ gibt es nicht mehr. Das Projekt der Liste wechselt man am Titel, wie im Chat.
49. **Eine Farbe bis zum Rand:** Statusleiste, Startbild und Seite tragen den Grund der App (`--base`).

50. **Platz unter der Statusleiste nach Gerät:** Vom Home-Bildschirm aus hält die Seite so viel frei, wie die Statusleiste dieses iPhones verdeckt; ein unbekanntes Modell bekommt den größten Wert.
51. **Bilder in der Nachricht:** höchstens fünf, eingefügt oder aus den Fotos. Das Handy verkleinert sie vorher und lässt dabei Ort und Kameradaten weg. Sie brauchen einen Text, wie am Rechner.
52. **„Einfügen“ als Knopf:** iOS bietet es im Textfeld bei einem Bild nicht an. Hinter dem Plus stehen darum „Einfügen“ und „Foto“.
53. **Nie ohne die Bilder:** Liest das Modell keine oder läuft ein Auftrag, wartet die Nachricht. Antworten auf Rückfragen und Terminals nehmen nur Text.

54. **Eine Kennung je Nachricht:** Nach einem Abriss fragt das Handy mit ihr nach, wie die Nachricht ausging. Kommt sie zweimal an, gilt die erste. Der Rechner merkt sich den Ausgang zehn Minuten.
55. **Auskunft über Modelle im Hintergrund:** Ob ein Modell Bilder liest, gilt fünf Minuten; das Lesen eines Chats wartet darauf höchstens beim ersten Mal, 0,3 Sekunden lang. Solange es offen ist, nimmt das Feld Bilder an und sendet nicht.
56. **Ein Zeichen, eine Bedeutung:** Pull Request und Backlog tragen das Zeichen des Pull Requests, die Abzweigungen das des Gesprächs; der Branch steht nur für Ordner und Worktree.

### Rückmeldungen nach dem Ausprobieren (Nutzer am 25.12.2026)

57. **Ein Abriss beendet den Chat nicht:** Verliert der Rechner die Verbindung zum Anbieter, steht der Ausgang da, und die nächste Nachricht setzt das Gespräch fort.
58. **Eingabefeld auf jeder Seite:** leer und ohne Fokus eine Zeile, beim Antippen größer. Außerhalb eines Gesprächs beginnt die erste Nachricht eine neue Session, am Pull Request mit ihm verknüpft. Ändert 23, 47 und 48.
59. **Anhängen immer links:** Der Knopf steht in jedem Eingabefeld ganz links und bietet „Einfügen“, „Foto“ und „Datei“. Dateien sind Text in UTF-8 bis 200.000 Zeichen, zusammen mit Bildern höchstens fünf je Nachricht. Wo nur Text geht, sagt er das. Ändert 11.
60. **Ruhige Freigaben:** Was Minimap selbst erlaubt, erscheint nirgends als offen. Eine beantwortete Anfrage bleibt bis zur nächsten stehen, höchstens 1,2 Sekunden. Solange ein Tipper noch nicht gilt, sieht der Knopf gesperrt aus.
61. **Hauptchat leeren:** „Chat leeren“ beginnt ihn neu, am Handy (mit dem Recht, Sessions zu starten) und am Rechner, nie im Lauf. Das alte Gespräch bleibt als gewöhnliche Session. Ändert 20.
62. **Kontext im Kopf:** Jeder native Chat zeigt am Handy oben rechts den belegten Kontext in Prozent; Antippen nennt die Zahlen und bietet beim Hauptchat das Leeren an.
63. **„Einstellungen“ statt „Gerät“:** Verbindung, Vorgaben für neue Chats, Benachrichtigungen, Rechte, Version und Abmelden.
64. **Letzter Stand sofort:** Wer zurückkehrt, sieht, was zuletzt dastand; senden und antworten geht erst mit dem Stand vom Rechner. Es liegt nur im Speicher der Seite und verschwindet mit dem Zugang.
65. **Erst lesen, dann entscheiden:** Steht die offene Anfrage unterhalb des Bildes, führt der untere Rand zu ihr und zeigt noch keine Knöpfe zum Entscheiden. Am Pfeil neben „Einmal erlauben“ steht auch „Unterbrechen“: Es hält den Lauf an, statt nur diese Anfrage abzulehnen.
66. **„Alles erlauben“ fragt überall nach** und steht danach im Kopf des Chats, bis es endet.
67. **Senden und Unterbrechen** stehen im Lauf nebeneinander und tauschen nie den Platz. Ersetzt durch 86.
68. **Kurze Funklöcher:** Beim Lesen meldet die Seite den Abriss erst nach drei Sekunden, bei einem eigenen Auftrag sofort. Lesefehler nennen sich so und lassen sich wiederholen.
69. **Antwort und Auftrag getrennt:** Eine angefangene Antwort auf eine Frage steht neben dem angefangenen Auftrag, nicht an seiner Stelle.

### Gesprächsbaum statt Hauptchat (Nutzer am 26.12.2026)

70. **Kein Hauptchat als Sonderfall:** Jede Idee beginnt mit der ersten Nachricht im Eingabefeld und hat ihren eigenen Gesprächsbaum. Chat und Sessions sind eine Ansicht; ohne offenen Chat stehen dort die Sessions. Der bisherige Hauptchat bleibt als normaler Chat in der Liste. Ersetzt 20 und die vier Reiter.
71. **Abzweigen neben Senden:** Die Nachricht beginnt einen eigenen Chat, der das Gespräch bis dahin kennt; der alte bleibt, wie er ist.
72. **Mindmap aus den Abzweigungen:** Jeder Knoten ist ein Chat, die Linien zeigen, was woraus entstand. Kein Agentenlauf.
73. **Zweige werden zum Pull Request:** Aus ausgewählten Zweigen entsteht ein Konzept, daraus der Draft-PR. Ein Baum kann mehrere ergeben.
74. **„Alles erlauben“ hält**, bis man es zurücknimmt, auch über einen Neustart. Ändert 16.
75. **Lesende Befehle** wie `git status` laufen ohne Rückfrage, wenn sie sicher erkannt sind; im Zweifel wird gefragt. Ändert 12.

76. **Ab jeder Antwort:** Abzweigen geht auch ab einer früheren Antwort. Ein Zweig ohne eigene Stelle beginnt nach dem letzten fertigen Auftrag.
77. **„Alles erlauben“ wird nicht vererbt:** Ein Zweig beginnt mit den Vorgaben des Geräts.
78. **Am Rechner** entfällt der feste Eintrag „Chat“ über den Sessions. Ersetzt 43.
79. **Archivieren statt Leeren:** Chats eines Baums bleiben stehen, bis man sie archiviert; mit einem Chat gehen seine Zweige. Ersetzt 61.

Entwurf: [Clickdummy](../prototype/gabeln/README.md), vom Nutzer am 26.12.2026 bestätigt.

## Aufbau der Handyseite im Code

Auftrag des Nutzers vom 26.12.2026: erst der Rahmen, dann Kopf, Inhalt und Fuß, dann die Fachkomponenten; robust, modular und nach denselben Regeln wie die App ([ADR 0060](../../../docs/adr/0060-app-rahmen-als-reine-huelle.md), Ordnerregel der Oberfläche).

80. **Der Rahmen ist eine Hülle:** `PhoneFrame.vue` kennt vier Regionen (Hinweis, Liste, Ansicht, Navigation), Bildschirmmaße, Ränder und Tastatur, aber keinen Bereich.
81. **Platz vor der Tastatur:** Auf iOS macht der Rahmen beim Antippen eines Feldes sofort Platz, bevor Safari die Seite selbst verschiebt. Die Höhe der Tastatur ist beim ersten Mal geschätzt, danach gemessen. Kommt keine Tastatur, geht er zurück.
82. **Ein Aufbau je Ansicht:** Kopf, Inhalt und Fuß sind Komponenten. Nur der Inhalt rollt. Keine Ansicht setzt CSS-Klassen des Rahmens selbst zusammen.
83. **Bereiche melden Ansichten an:** Welche Ansicht zu einem Weg gehört, steht in einem Register. `PhoneApp.vue` kennt nur Rahmen und Register.
84. **Ordner wie in der App:** `components/<bereich>/` für Komponenten, `<bereich>/` für reine Module, `composables/` flach.
85. **Geprüft statt verabredet:** fallow hält Rahmen und Aufbau frei von Bereichen.

Das Aussehen ändert sich dabei nicht.

### Senden, Unterbrechen und Einschalten (Nutzer am 26.12.2026)

86. **Ein Platz für Senden und Unterbrechen**, nie beide zugleich. Arbeitet der Agent, steht dort „Unterbrechen“; sobald jemand im Feld ist und Text darin steht, „Senden“. Ein Tipper im Augenblick des Wechsels gilt nicht. Ersetzt 67.
87. **Remote Control beginnt auf Wunsch mit der App:** ein Haken im Dialog am Rechner, anfangs aus. Dabei öffnet sich keine Einladung. Fehlt das WLAN noch, versucht Minimap es fünf Minuten lang erneut. „Remote Control beenden“ gilt bis zum nächsten Start der App. Wartet oder scheitert es, sagt es der Dialog.
88. **Nachgeschärft nach dem Review vom 26.12.2026:** Geht im Lauf gar nichts ab, steht „Entwurf für danach“ über dem Text. Archivieren fragt nach und nennt die Zweige. Die Mindmap nennt beim Schreiben den Chat, ab dem sie abzweigt. Das Eingabefeld unter den Listen heißt überall „Neuer Chat“; „Neue Idee“ ist nur noch das Plus im Backlog.
89. **Nachrichten warten am Rechner** (Nutzer am 26.12.2026: „ja zur Warteschlange“): Nimmt der Anbieter im Lauf nichts an, wie Claude, geht „Senden“ trotzdem. Bis zu zehn Nachrichten samt Anhängen stehen unter dem Verlauf und gehen der Reihe nach ab, je eine nach einem abgeschlossenen Lauf, auch bei geschlossener Handyseite. Unterbrechen, ein Fehler, eine Ablehnung oder ein geschlossenes Projekt pausieren sie, bis jemand „Fortsetzen“ wählt. Anders als in 15 hält ein gescheitertes Werkzeug sie nicht auf: In fast jedem Lauf scheitert ein Befehl. Zurückgenommener Text steht wieder im Feld. Mit der Freigabe oder dem Zugang des Geräts verfallen sie.

### Inbox und Agenten (Nutzer am 26.12.2026)

90. **Vierter Reiter „Inbox“** zwischen Chats und Backlog, nur solange die Erweiterung läuft. Zuerst steht, was dich braucht. Das Eingabefeld darunter beginnt eine Unterhaltung mit einem Agenten, keinen Chat: Es gehört wie überall zur Ansicht darüber.
91. **Eine offene Frage hat Vorrang.** Das Eingabefeld beantwortet die älteste; eine Entscheidung braucht eine der Möglichkeiten. Was mehrere Agenten gemeinsam bearbeiten, entscheidet man am Rechner.
92. **Rechte:** Inbox und Agenten lesen darf jedes gekoppelte Gerät, wie Sessions und Pull Requests. In der Inbox handeln braucht „Sessions starten“, denn danach arbeiten Agenten. Agenten ändern braucht beide Rechte, denn das bestimmt, was künftige Läufe dürfen.
93. **Agenten unter „Einstellungen“**, je Projekt: anlegen, ändern, freigeben. Gespeichert wird gegen die gelesene Fassung; weitere Rechte brauchen ein Ja. Freigeben gilt genau der gezeigten Fassung. Zeichen, Farbe und Löschen bleiben am Rechner.

### Freigabe auf der Startseite und Projektumschalter (Nutzer am 26.12.2026)

94. **Remote Control gibt es auch auf der Startseite**, mit demselben Symbol und Dialog wie im Projekt. Die Freigabe gilt für den Rechner, nicht für ein Projekt.
95. **Projektumschalter in den Einstellungen des Handys**, für den Anfang nur dort. Er setzt dieselbe Wahl wie die Filter über den Listen; sie gilt für Chats, Inbox, Backlog, Agenten und neue Chats und bleibt auf dem Gerät. Ein offenes Projekt ohne Einträge zeigt eine leere Liste, nicht alle.
96. **Ein geschlossenes Projekt öffnet der Rechner, wenn man es wählt.** Sonst nützte die Freigabe auf der Startseite nichts, denn bedienen lässt sich nur, was ein Fenster hat. Zur Wahl stehen nur zuletzt geöffnete, ohne Pfade. Es braucht das Recht „Sessions starten“; ein eigenes Recht gibt es dafür nicht.

## Beim Bau zu klären

- Der unteilbare Anspruch zweier Rechner ist geklärt, siehe Ticket 24.
- Das Label nur von Personen mit Schreibrecht im Repository gelten lassen: Tickets aus einem fremden Pull Request sind Anweisungen an einen Agenten ohne Aufsicht.
- Abgleich ohne unnötige Last: nur offene Pull Requests, mit Grund bei erreichtem Limit.
- Rückfragen von Claude lassen am Handy heute keinen Freitext zu, Rückfragen von Codex gar keine Antwort.

## Nicht enthalten

Zugriff auf Remote Control über das Internet, Merge vom Handy, Einstellungen des Autopiloten auf dem anderen Rechner.
