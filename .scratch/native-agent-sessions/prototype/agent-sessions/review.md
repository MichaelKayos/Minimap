# Impeccable-Review und Neuentwurf

Stand: 11. Dezember 2026 · [Neuer Clickdummy](clickdummy.html)

## Folgeprüfung für Vorschau und laufende Aufträge

Zwei unabhängige Impeccable-Prüfungen haben den vorherigen Stand anhand der eingesandten Aufnahme, des Quellcodes und isolierter Edge-Tests untersucht. Assessment A ergab **25/40**. Sichtbarkeit 2, Aufgabenbezug 3, Kontrolle 3, Konsistenz 2, Fehlervermeidung 3, Wiedererkennen 2, Effizienz 2, Gestaltung 2, Wiederherstellung 3 und Hilfe 3. Assessment B fand im vorherigen HTML keine mechanischen Treffer und reproduzierte mehrere konkrete Interaktionsfehler.

| Befund | Korrektur |
| --- | --- |
| Quelltext brach im schmalen Feld mitten in Wörtern um. Zeilenrahmen und dauerhaft sichtbare Aktionen vergrößerten jede Zeile. | Ein kompaktes horizontal scrollbares Codefeld mit Zeilennummern, erhaltenen Einrückungen und Aktionen bei Maus- oder Tastaturfokus. Der Dateikopf stapelt sich in schmalen Feldern. |
| Testabschluss setzte die Position im geöffneten Diff zurück. | Die Vorschau behält ihre Position je Session, Datei und Ansicht. |
| Mit geöffnetem Diff konnte die Freigabe einer Änderung den Fokus auf **Einmal erlauben** der nachfolgenden Testfreigabe setzen. | Der Fokus geht zur neuen Entscheidungskarte. Jede Schaltfläche gehört zur Phase ihrer Anfrage. |
| Die nächste Modellwahl im Composer konnte wie die wirksame Einstellung der offenen Entscheidung aussehen. | Laufanzeige und Freigabe nennen die Einstellungen des aktiven Auftrags. Die Auswahl für später bleibt getrennt. Der geöffnete Modell-Dialog aktualisiert die Statuszeile bei Abschluss. |
| Ein gesperrtes Berechtigungsprofil war nur über einen Maus-Tooltip erklärt. | Das Profil bleibt einsehbar und nennt den Geltungsbereich. Nach Abschluss kann der Nutzer die Änderung ausdrücklich öffnen. |

Questions skipped: Die Person hat die Prüfung und anschließende Überarbeitung gemeinsam beauftragt.

## Folgeprüfung für Session-Einstellungen

**Assessment A: 25/40 vor dem Umbau.** Sichtbarkeit 3, Aufgabenbezug 3, Kontrolle 2, Konsistenz 3, Fehlervermeidung 2, Wiedererkennen 2, Effizienz 2, Minimalismus 3, Wiederherstellung 3 und Hilfe 2. Die unabhängige Prüfung identifizierte zwei fehlende Funktionen mit hoher Priorität. Im nativen Chat waren Modell und Aufwand nirgends änderbar. Die Zugriffsanzeige war aus der Auftragsphase abgeleitet. Außerdem waren Worktree, Anbieter und Arbeitsort auf verschiedene Flächen verteilt.

**Assessment B:** Impeccable meldete im vorherigen HTML keine mechanischen Treffer. In Edge nahm die Composer-Leiste mit geöffnetem Prototyppanel bei 390 Pixeln drei Zeilen ein. Die neue schmale Ansicht stapelt das Prototyppanel unter der Arbeitsfläche. Zwei kompakte Steuerelemente zeigen Modell und Aufwand sowie Berechtigungen. Der Kontext bleibt ein eigener Einstieg im Sessionkopf. Die native Auswahl hält Entwurf und offenen Entscheidungszustand.

Die Korrektur setzt Modell und Aufwand für den nächsten Auftrag. Der aktive Auftrag behält seine eigenen Werte. Berechtigungen lassen sich im freien Zustand ändern. **Nur lesen** hält die Umsetzung an der Profilwahl an. **Mit Freigabe** erhält die einzelnen Rückfragen zu Änderung und Testbefehl. Forschungsquellen und Adaptergrenzen stehen in der [Recherche zu Chat-Mustern](../../chat-patterns.md).

Die Politur gruppiert Arbeitsort, Ausführung und Entwurfsbezüge. Der offene Kontext aktualisiert den Auftragsstand bei Testende und behält den Tastaturfokus. Der Composer kennzeichnet eine geänderte Modellwahl während des laufenden Auftrags. Falls eine Aufwandsstufe beim Modellwechsel entfällt, erklärt der Dialog die Rückkehr zum Standard. Diese Zustände wurden in Edge bei 1280 und 390 Pixeln geprüft.

Questions skipped: Die Person hat Recherche, Review und Überarbeitung gemeinsam beauftragt.

## Folgeprüfung für Code-Arbeit

Zwei voneinander unabhängige Impeccable-Prüfungen bewerteten den vorigen Stand aus Sicht der Entwickler. Assessment A prüfte HTML, Minimap-Quellen und vorhandene Edge-Aufnahmen. Assessment B führte den Quelldetektor aus und prüfte Browseraufnahmen bei 390, 700, 1030 und 1280 Pixeln. Der Detektor meldete keine Treffer. Die Browser- und Quellprüfung fand konkrete Bedienprobleme. Ein Live-Overlay war nicht Teil des Befunds.

| Nielsen-Heuristik | Vorher | Befund und Korrektur |
| --- | ---: | --- |
| Systemstatus | 3/4 | Statuswörter und Rückmeldungen waren vorhanden. Der Code-Pfad ergänzt nachvollziehbare Ausgabe sowie fehlgeschlagene, bestandene und abgelehnte Testläufe. |
| Passung zur Aufgabe | 1/4 | Es gab keinen vollständigen Entwicklerauftrag. Nordlicht zeigt eine konkrete Regression, einen Worktree und zwei betroffene Dateien. |
| Kontrolle und Freiheit | 3/4 | Unterbrechen und Ablehnen blieben nutzbar. Änderungen und Befehle brauchen getrennte Einmal-Freigaben. |
| Konsistenz | 2/4 | Minimap-Rahmen und Statusfarben bleiben die Referenz. Der Chat behält auf Nutzerwunsch kompakte eigene Beiträge. Quelltext und Diff erscheinen in der üblichen Dateivorschau. |
| Fehlervermeidung | 2/4 | Der Freigabebedarf war erkennbar. Entwickler sehen nun Pfad, Arbeitsort, Befehl und Änderungsumfang vor ihrer Entscheidung. |
| Wiedererkennen | 2/4 | Links, Zeilen und Dateinamen führen vom Plan über die Freigabe zur Vorschau und von dort in den Composer. |
| Effizienz | 2/4 | Tastatur und Kontextauswahl waren zugänglich. Der neue Code-Pfad ist direkt im Prototyppanel und in der Demo verlinkt. |
| Gestaltung | 2/4 | Bei schmaler Breite konkurrierten Startkachel und Demo mit dem aktuellen Auftrag. Die Startkachel wurde kürzer, die Erklärung scrollt und die Bedienleiste bleibt erreichbar. |
| Fehlerbehandlung | 2/4 | Eine Verbindungsstörung hatte bereits einen Wiederaufnahmeweg. Code-Arbeit ergänzt brauchbare Diagnose, erneute Freigabe und Testwiederholung. |
| Hilfe | 3/4 | Die Führung war vorhanden. Zwei zusätzliche Schritte erklären Plan, Freigaben, Tests, Diff und Zeilenkontext anhand derselben Aufgabe. |

**Vorher 22/40.** Vier von acht Prüfungen zur kognitiven Belastung fielen vor dem Umbau durch. Der wichtigste P0 war der fehlende vollständige Coding-Ablauf. Die P1-Funde betrafen abgeschnittene Hinweise in schmalen Fenstern und Dialoge, die bei Lauf-Updates Eingabe und Fokus verloren. Dieselbe Dialoginstanz bleibt jetzt bei asynchronem Fortschritt erhalten. Auf schmalen Bildschirmen führt Schließen der Vorschau zum Chat zurück.

Die unabhängige Nachprüfung fand zusätzlich, dass die Quellansicht während einer Korrektur bereits den Vorschlag zeigen konnte. Der Neuentwurf trennt jetzt **angewandten Quelltext**, **vorgeschlagenen Diff** und **beobachteten Diff**. Eine abgelehnte Reparatur ändert den ausgewiesenen Stand nicht. Der Prototyp zeigt den Umfang der gezielten Tests und vermerkt, dass die Gesamtsuite nicht ausgeführt wurde. [Entwicklerrecherche](../../code-work.md)

Questions skipped: Die Person hat unabhängige Prüfung und anschließende Überarbeitung gemeinsam beauftragt.

**Geführte Demo.** Die unabhängige Recherche und zwei Prüfungen fanden vor allem ein Problem der Auffindbarkeit. Der vorangegangene Clickdummy hatte 14 freie Szenarien, doch Kopieren und Zitieren waren erst bei Maus- oder Tastaturfokus sichtbar, und die Verbindung der Schritte musste man kennen. Die [neue Tour](clickdummy.html#demo=start) zeigt 14 nachvollziehbare Schritte in sechs Arbeitskapiteln. Die Kapitel können direkt geöffnet werden. Der Ablauf bleibt im Beispielordner Sommerfest, und **Selbst ausprobieren** übernimmt den gezeigten Zustand. Hinweise und Abspielsteuerung gehören zur separaten Demo-Oberfläche. Orca zeigt seine Arbeitsflächen in direkt wählbaren Produktabschnitten. Cursor zeigt die konkreten Aktionen und bearbeiteten Dateien. VS Code führt durch einen zusammenhängenden Fall bis zur Überprüfung. Der W3C-Leitfaden stützt die bewusst gestartete und jederzeit anhaltbare Wiedergabe. [Orca Produktdemo](https://orca.dev/), [Cursor Produktdemo](https://cursor.com/product), [VS Code Agent Quickstart](https://code.visualstudio.com/docs/agents/quickstart?agent-surface=chat-view), [WAI Carousel Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)

Der Prototyp ergänzt eine vorbereitete Antwort mit Zitat und Dateibezug, einen Einblick in den langen Verlauf, lesbare Wartesituationen und vorbereitete Ergebnisansichten. Die Beispielantwort unterscheidet Budget, Rückmeldungen und Ablauf. Referenzdaten bleiben beim Statuswechsel lesbar. Ein Vorschauwechsel in schmalen Fenstern wahrt die gespeicherte Leseposition. Direkte Einstiege zur Ergebnisansicht öffnen denselben Workspace wie der Klick aus dem Chat. Wiedergabe wechselt beispielhafte Zustände. Freigaben, Zwischenablage, Anmeldung und Senden werden durch den Nutzer ausgelöst.

**Abgleich mit dem lokalen Checkout.** Der Fensterabgleich verwendet den Hauptcheckout bei `9c18bc14`. Work-Seitenleiste und Dateidetail wurden aus dem vorhandenen Electron-Testbuild in einem getrennten Testprofil erfasst. Die Seitenleiste heißt **Work**, **Dateien** und **Worktrees**. Im Work-Reiter liegen **Workspace**, **Alle Sessions** und **Feature Backlog**. Eine einzelne Datei oder Session öffnet sich in einer Detailansicht. Die Markdown-Vorschau bietet **Gerendert** und **Quelltext**. Eine ausdrücklich daneben geöffnete Datei bildet mit der Session einen Workspace, der beim Wechsel ins Raster erhalten bleibt. Das Raster verwendet die aktuelle Mindestbreite und den aktuellen Kachelabstand. Die zusätzliche Session-Navigationsleiste entfällt. Der [lange Chat](clickdummy.html#scene=long) dient als Prüfstrecke für Werkzeugleiste, Leseposition, Aktivität, Unterbrechung, Rückfrage und Dateifreigabe. Die Werkzeugleiste blendet sich unter der Nachricht ohne Layoutsprung ein.

**Überarbeitung des Startdialogs.** Der aktuelle Minimap-Dialog zeigt zuerst Name und erste Nachricht, danach die Laufzeitoptionen und zuletzt Startordner und Worktree. Die vorherige Vorschau hatte eine Session-Art als Radiogruppe vor dem Auftrag und eine eingerahmte Verbindungsanzeige, die wie eine weitere Eingabe aussah. Der neue Entwurf übernimmt Reihenfolge, Breite und Fußleiste des Minimap-Dialogs. **Session-Art** ist eine Auswahlliste unter **Optionen**. Die Anbieteranmeldung steht als kurze Rückmeldung mit Handlungsmöglichkeit unter der Auswahl. Beim Wechsel der Art oder während der Anmeldung bleiben Name und Nachricht im Entwurf. Die Arbeitskopie zeigt in der Terminal-Ansicht den festen Zustand der Beispieldaten. [Minimap NewSessionDialog.vue](../../../../src/renderer/src/components/dialogs/NewSessionDialog.vue)

**Aktuelle Richtung nach Nutzerfeedback.** Die nachfolgende Bewertung dokumentiert die frühere Fassung und den anschließenden Versuch mit einer Aufgabenansicht. Als nächster Entwurf wurde ein sichtbarer Chat nach dem Vorbild von Orcas Arbeitsweise gewählt. Er zeigt eigene Nachrichten kompakt, Agentenantworten direkt im Verlauf und Werkzeugaktivität in aufklappbaren Zeilen. Freigaben, Rückfragen und erzeugte Dateien stehen im Kontext der Unterhaltung. Ein festes Eingabefeld nimmt Text und Dateibezüge auf. Beim Arbeiten und Warten können Nutzer einen Entwurf schreiben. Senden setzt eine freie Session voraus. Die frühere Aufgabenansicht mit verborgenem Verlauf ist damit für den Clickdummy abgelöst. Fensterrahmen und Dateivorschau folgen weiterhin Minimap. [Orca Produktdemo](https://orca.dev/), [Orca Native Chat](https://orca.dev/docs/agents/native-chat)

Zwei getrennte Bewertungen untersuchten den alten Clickdummy. Die Designbewertung erhielt die HTML-Datei und sieben Edge-Aufnahmen. Die technische Bewertung prüfte unabhängig davon dieselbe Ausgangsfassung mit dem Impeccable-Detektor und den vorhandenen Browseraufnahmen. Für den Neuentwurf wurde zusätzlich der aktuelle lokale Minimap-Electron-Testbuild mit einer temporären Umgebung geöffnet. Der aktive Fensterrahmen und das Raster stammen aus dieser Referenz. Die Zuordnung von Session- und Dateidetails folgt den aktuellen Komponenten im Hauptcheckout einschließlich der dort laufenden Arbeiten am Detailfeld. Der Clickdummy liegt weiterhin im separaten Worktree. Die Anwendung selbst war nicht Teil des Umbaus.

## Bewertung der alten Fassung

**18/40 nach den zehn Nielsen-Heuristiken.** Die unabhängige Designbewertung erkannte die Minimap-Farben und Statuswörter wieder. Die Abweichung lag in der Bedienstruktur. Das Fenster hatte eine eigene Titelzeile, zwei statt drei Reiter und zusätzliche Navigation über dem Raster. Im Session-Feld musste man zwei Gesprächsbeiträge und die Aktivität lesen, bevor man zur offenen Entscheidung kam. Das Eingabefeld blieb auch bei einer blockierten Session groß und präsent.

| Heuristik | Alt / 4 | Nächster Schritt |
| --- | ---: | --- |
| Sichtbarkeit des Systemzustands | 2 | F5, F6: Freigabeannahme, Dateiergebnis und Wiederverbindung getrennt melden. |
| Übereinstimmung mit der realen Arbeitsweise | 2 | F9, F12: Konto, Zugriff und Auftrag in vertrauten Begriffen benennen. |
| Kontrolle und Freiheit | 2 | F3, F4, F7: Seitenleiste erreichbar halten, Rückweg aus der Vorschau, Fokus beim Wechsel wiederherstellen. |
| Konsistenz und Standards | 1 | F1, F10: Vorhandene Fenster- und Rasterstruktur übernehmen. |
| Fehlervermeidung | 2 | F5, F11: Konsequenzen erklären und erst bestätigte Ergebnisse zeigen. |
| Wiedererkennen | 2 | F2, F8: Nächste Aktion und belegbare Quelle auffindbar machen. |
| Flexibilität und Effizienz | 2 | F2, F4, F8: Kürzerer Weg zur Entscheidung, Vorschau und Quelle. |
| Ästhetik und Minimalismus | 2 | F2, F10, F17: Chronologie, doppelte Navigation und leere Eingabe reduzieren. |
| Fehlerdiagnose und Wiederherstellung | 2 | F6, F14: Wiederanbindung und Ergebnis einer Kontingentprüfung anzeigen. |
| Hilfe und Dokumentation | 1 | F9, F15: Kontext und Hilfe am Ort der Handlung anbieten. |

Die Bewertung markierte sechs von acht Punkten der Cognitive-Load-Checkliste. Besonders teuer waren das Wiederfinden der offenen Freigabe, doppelte Navigationsangebote und der Wechsel auf eine Vorschau, welche die auslösende Entscheidung bei kleiner Fensterbreite verdeckte. Für Erstnutzer waren Abo und Zugriff zu abstrakt. Erfahrenen Nutzern fielen der abweichende Fensterrahmen und der zusätzliche Navigationsschritt auf. Für Tastaturnutzer konnte der Fokus beim Neuaufbau des DOM verschwinden. Vorhandene Stärken waren der konkrete Zielpfad, **Einmal erlauben**, die klar ausgeschriebenen Status und die Verknüpfung eines Ergebnisses mit seiner Quelldatei.

| Befund | Priorität | Beobachtung und Konsequenz im Neuentwurf |
| --- | --- | --- |
| F0 | P0 | Das Belastungsszenario erzeugte eine blockierte Terminal-Session ohne Antwortweg. Offene simulierte Entscheidungen gehören jetzt zu nativ bedienbaren Sessions. |
| F1 | P1 | Titelzeile und Seitenleiste wichen ab. Das Windows-Fenster erhält Menü, Seitenleistenknopf, Zurück/Vor, Ordnerkopf, Sessions/Explorer/Worktrees und Pfad-/Branch-Leiste. |
| F2 | P1 | Die offene Entscheidung stand hinter dem Chat. Jetzt erscheinen Auftrag und aktuelle Aktion oder Ergebnis gemeinsam im Detailfeld. |
| F3 | P1 | Die Seitenleiste verschwand bei enger Breite. Der Fensterknopf öffnet sie als schmale Schublade. |
| F4 | P1 | Die Vorschau verdeckte bei kleiner Breite die Entscheidung ohne gezielten Rückweg. Breite Fenster zeigen Vorschau daneben. Kleine Fenster zeigen sie als eigenes Feld mit Rückkehr zur auslösenden Aktion. |
| F5 | P1 | „Freigabe erteilt“ erschien sofort und konnte mit einem nicht erstellten Ergebnis verwechselt werden. Der Ablauf zeigt Anfrage gesendet, Annahme durch die simulierte Laufzeit und Dateiergebnis separat. |
| F6 | P1 | Fortsetzen meldete sofort *frei*, obwohl der Verbindungsfehler stehen blieb. Eine Prüfung läuft vor der Statusänderung. Der letzte gesicherte Zustand bleibt beim Fehler sichtbar. |
| F7 | P1 | Neuaufbau der DOM-Knoten verlor den Fokus. Das Modell speichert Auslöser, setzt Fokus im neuen Feld und kehrt aus der Vorschau zu demselben Auslöser zurück. |
| F8 | P2 | Ein gelesener Dateiname in der Aktivität war bloßer Text. Verifizierte Dateibezüge öffnen die vorhandene Vorschau. |
| F9 | P2 | „Verbunden · Abo“ und Leserechte halfen beim Einschätzen des Kontexts wenig. Das Detail zeigt den Arbeitsordner und das gezeigte Zugriffsprofil getrennt von der Anbieterbezeichnung. Kontoidentität ist in einer echten Verbindung bei Auswahl und Wechsel zu prüfen. |
| F10 | P2 | Das Raster hatte eine zweite Navigationszeile und einen Statusfilter für Beendet neben dem Session-Menü. Der neue Kopf orientiert sich an **Sessions**, **Beendet**, **Archiv** und **Workspace öffnen**. |
| F11 | P2 | Der Beenden-Dialog nannte nur den Titel. Die Folge für den Verlauf erscheint jetzt im Dialog und der Abbruch ist erreichbar. |
| F12 | P2 | Eine leere Session zeigte einen Chat-Eingabeplatzhalter. Sie beginnt mit der Eingabe eines Auftrags und sichtbarem Ordner. |
| F13 | P2 | Einige relevante Übergänge fehlten im Live-Bereich. Bestätigte Freigabe, Ende, Ablehnung, Unterbrechung und Dateiverfügbarkeit sind getrennte Ereignisse. |
| F14 | P2 | Die Kontingentprüfung änderte nur das Prototypprotokoll und Live-Feedback. Der Zustand und der nächste mögliche Schritt erscheinen im Arbeitsbereich. |
| F15 | P2 | Hilfen waren im Rundgang versteckt. Die UI bietet kompakten Kontext an den Stellen, an denen er eine Handlung erklärt. |
| F16 | P2 | Das Prototyppanel überdeckte im Belastungsszenario Kacheln. Es nimmt eigenen Platz ein und wird aus der Testfläche am Fensterrand geöffnet. |
| F17 | P2 | Mehrere Statuswörter und ein gesperrter Composer wiederholten die Blockade. Die laufende Session behält ihre normale Statuszeile, die Entscheidung übernimmt den Arbeitsbereich. |
| F18 | P3 | „Ergebnis“ war ein generischer Eintrag. Der Ausgabebereich zeigt Dateiname, Ort und tatsächlichen Erstellungszustand. |

Impeccable 4.13.2 meldete im alten HTML null Quellbefunde. 4.13.8 konnte in der Review-Umgebung seine Engine nicht laden. Die technische Bewertung stützte sich für das Rendern auf die vorhandenen Edge-Aufnahmen. Ein frischer Einzelversuch aus der Sandbox scheiterte beim Browserstart. Ein leerer Detektorbericht ist keine Layout- oder Bedienfreigabe. Die Designbewertung hat deshalb Vorrang bei der Bedienstruktur.

## Recherche und Designentscheidung

| Primärquelle | Muster und Übertragung |
| --- | --- |
| In einer Wizard-of-Oz-Untersuchung mit 20 Personen erwarteten Teilnehmende, dass sie neben dem Agenten weiterarbeiten können. Sie wollten eine kurze Orientierung und Details bei Bedarf. Der Nutzen der Planprüfung hing von der Aufgabe ab. [Cheng et al., IUI 2026](https://arxiv.org/html/2602.07283v1#S4.SS2) | Beim Wiedereinstieg erscheinen der Auftragskontext und der letzte gesicherte Zustand. Der Verlauf ist aufklappbar. Fortschrittsprozente und allgemeine Planpflicht entfallen. |
| Eine Studie zu Operator und Manus berichtet Kommunikationsüberlastung und Schwierigkeiten beim gezielten Eingriff. [Shome et al., CAIS 2026](https://cmu-spuds.github.io/why-johnny-can-t-use-agents/) | Eine offene Entscheidung bekommt einen festen Platz. Eingriffe sind ausdrücklich benannt. Das Ende eines Auftrags und das Ende der Session bleiben unterscheidbar. |
| DirectGPT untersuchte direkte Bearbeitung von Teilen eines Texts, Codes oder Vektordokuments. Bei diesen Aufgaben war die untersuchte Oberfläche schneller als ihre Chat-Vergleichsbedingung. [Masson et al., CHI 2024](https://arxiv.org/abs/2310.03691) | Der erste Entwurf verankert die Arbeit an der Ausgabedatei. Gezielte Bearbeitung oder Kommentare an einer Auswahl sind eigene mögliche Ausbaustufen. |
| Cowork dokumentiert Aufgabenfortschritt und Ergebnisvorschau. Antigravity stellt im Knowledge-Work-Modus Dokumente und weitere Resultate in den Vordergrund. Slack organisiert seine Workflow-Übersicht um Läufe und Zustände einschließlich offener Nutzeraktion. [Claude Cowork](https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork), [Antigravity Overview](https://antigravity.google/docs/side-panel/), [Slack Workflow Activity](https://slack.com/intl/en-gb/help/articles/360055655493-View-workflow-activity-logs) | Minimap nutzt seine vorhandene Übersicht und den Datei-Explorer. Das Detailfeld enthält Auftrag, Entscheidung und Ergebnis. Ein zusätzlicher Aufgabenmanager würde die Session-Navigation für denselben Zweck verdoppeln. |

Gewählt wurde **eine Aufgabenansicht im bestehenden Session-Detailfeld**. Die Zeitfolge bleibt für Nachvollziehbarkeit und Folgefragen verfügbar. Bei einer offenen Entscheidung stehen Wirkung, Ziel und Vorschau zusammen. Läuft die Arbeit, zeigt der Bereich einen bestätigten Fortschritt oder den Start. Nach Abschluss steht die überprüfbare Ausgabe im selben Bereich. Im freien Zustand öffnet **Auftrag ergänzen** ein Eingabefeld. Das kostet bei beiläufigen Fragen einen zusätzlichen Handgriff und reduziert die dauerhaft sichtbaren Bedienelemente bei langen Aufträgen.

**Prüfung des Neuentwurfs.** Die Aufgabenansicht wurde in Edge mit 1280, 1030 und 700 Pixeln Breite gerendert und als Screenshot geprüft. Der Browserdurchlauf deckte Raster und Navigation, Voreinstellung, Einrichtung, Terminal-Start, Ablehnen, den zeitlichen Ablauf einer Freigabe, Rückfrage, Datei-Vorschau, Verändern der Teilung per Tastatur, Fokus-Rückkehr, Eingabe eines weiteren Auftrags, Unterbrechen, Wiederanbindung, Dateisuche, Kontingent sowie das leere und gefüllte Raster ab. Für diese Fälle traten keine JavaScript-Ausnahmen im Browser auf.

**Abnahme und Restfragen.** Im Forschungstest prüfen, ob Menschen bei der Rückkehr zur Session den aktuellen Zustand, die nächste Aktion und das überprüfbare Ergebnis schneller finden. Wirkung einer Freigabe und tatsächliches Auffinden der Ausgabedatei sind aussagekräftiger als eine Bewertung des visuellen Stils. Der Prototyp verwendet simulierte Bestätigungen und darf keine Fähigkeiten, Werkzeuge oder Dateibelege voraussetzen, die ein echter Anbieteradapter nicht liefern kann. Ein Live-Test mit der Zielgruppe und eine Prüfung mit Assistenztechnik stehen aus. Der Desktop-Referenzlauf belegt den aktuellen Fensterrahmen, das Raster und die Seitenreiter. Die neue Aufgabenansicht wurde als HTML-Prototyp geprüft.

Questions skipped: Die Person hat Review, Recherche und Neuentwurf als einen zusammenhängenden Auftrag erteilt.
