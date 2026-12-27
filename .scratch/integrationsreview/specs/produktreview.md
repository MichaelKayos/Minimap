# Produktreview

**NO-GO für den unveränderten Stand.** Minimap ist am stärksten, wenn jemand eine Entscheidung für laufende Arbeit treffen muss. Die Kachel führt zur Session, der Auftrag verweist auf reale Dateien und das Ticket bleibt im Repository prüfbar. Die neue Oberfläche macht aus der bisherigen Terminalübersicht einen Ort, an dem Teams lokale Arbeit beauftragen, beobachten und abnehmen können. Der Engpass ist Vertrauen beim Wechsel. Wer den Kontext wechselt, muss heute bisweilen wissen, welche interne Sessionliste, welcher Entwurfsspeicher oder welcher Ausführungsweg zuständig ist.

## Priorität nach Nutzerwirkung

| Rang | Beleg | Folge für die Arbeit |
|---|---|---|
| 1 | [IR-01](../issues/01-stopp.md) | Ein gestoppter Schritt kann parallel erneut wirken. |
| 2 | [IR-02](../issues/02-verlauf.md) | Eine fertige Antwort verschwindet nach einem Speicherfehler lokal. |
| 3 | [IR-03](../issues/03-ticketfassung.md) | Eine unbeaufsichtigte Session erhält möglicherweise überholte Anweisungen. |
| 4 | [IR-04](../issues/04-studiotext.md) | Ein Kommentar verliert beim Schließen seinen gespeicherten Ursprung. |
| 5 | [IR-05](../issues/05-reviewtext.md) | Eigene Änderungen an einem Review-Auftrag überstehen keinen Neustart. |
| 6 | [IR-06](../issues/06-belegung.md) | Schreibende Aufträge können kollidieren, ohne den Konflikt zu melden. |
| 7 | [IR-07](../issues/07-warteschlange.md) | Ein Ticket mit laufendem Chat kann erneut vergeben werden. |
| 8 | [IR-08](../issues/08-terminal.md) | Der Wechsel vom Chat ins Terminal bleibt an der Zielprüfung hängen. |
| 9 | [IR-09](../issues/09-prototyp.md) | Der Agent startet gegebenenfalls ohne die gewünschte Studio-Verknüpfung. |
| 10 | [IR-10](../issues/10-zweiter-start.md) | Der zweite automatische Start scheitert in der CI beider Kernplattformen. |

Die Rangfolge gewichtet irreversible Folgen und unbeaufsichtigte Wirkungen besonders hoch. Die Fehlerhäufigkeit im Alltag ist unbekannt. Die kleineren und technischen Befunde stehen im [Register](befunde.md).

## Was bleiben sollte

- Der Ordner ist die Projektgrenze. Ein Workspace merkt die Ansicht. Eine Arbeitskopie bezeichnet den tatsächlichen Ort für Dateien. Das Board gruppiert Features und Tickets, eine Session bearbeitet einen Auftrag. Diese Unterschiede sind nützlich, sobald sie am Ort einer Entscheidung sichtbar sind.
- Plan, Einzelgenehmigung, Testausgabe und Diff bilden eine überprüfbare Folge. Die Oberfläche lässt eine Antwort prüfen und fordert die Umsetzung gesondert an. Statuswörter und die kompakte Eingabe tragen auch in engen Feldern.
- Dokumente und Prototypen liefern überprüfbare Belege. Ein Nutzer kann erst markieren, dann auswählen und zuletzt senden. Das lokale Journal und ein unklarer Zustand sind gerade nach Verbindungsverlust wertvoll.
- Die Dateibasis ist für Teams besonders nützlich. Git zeigt Entscheidungen, Änderungen und Reviewstände ohne einen zweiten Projektserver. Das ist keine synchronisierte gemeinsame Echtzeitansicht aller Geräte.

## Wohin die Funktionen gehören

| Absicht | Einstieg | Vereinfachung |
|---|---|---|
| Was braucht mich? | Sessionübersicht und Inbox | Herkunft, Ticket, Ordner, nächste Entscheidung und zuständigen Stopp verlinken. Keine zusätzliche Startseite. |
| Was soll entstehen? | Feature, Ticket oder Spezifikation | Dokument als Quelle behalten. Eine Auswahl wird zum überprüfbaren Auftrag. Keine zweite Aufgabenliste aus Notizen. |
| Was läuft von selbst? | Autopilot für bereite Tickets, Zeitplan für eine Session, BPMN für fachliche Schritte | Auslöser, aktuelle Rechte und Ende im bestehenden Monitor gleich benennen. Eigene Regeln und explizite Aktivierung behalten. |
| Was soll ich prüfen? | Begleitfläche am Chat oder dauerhafter Studio-Prototyp | Eine flüchtige Aufnahme landet im Entwurf. Eine dauerhafte Rückmeldung braucht Revision, Zustellung und Abnahme. |
| Wo arbeite ich weiter? | Workspace wieder öffnen, Session auswählen | „Terminal daneben“ und „Arbeit übergeben“ sichtbar unterscheiden. Arbeitsordner, Anbieter und Konto direkt vor dem Wechsel zeigen. |

Kein Anlass für einen neuen Editor, Browser oder eine weitere Automatisierungszentrale. Den zweiten Zugang zu Änderungen nur dort reduzieren, wo die direkte Aktion sichtbar bleibt. Bei der Suche „Inbox“ von „Sessionverlauf“ unterscheiden. Die Platzierung der Projektregeln und erweiterten Anbieteroptionen hinter dem Einstieg ist sinnvoll, sofern fehlende Rechte zur passenden Einstellung führen.

## Ersatz für die Entwicklerwerkzeuge

**Für lokale, klar abgegrenzte Entwicklungsaufträge weitgehend überzeugend. Für einen vollständigen Wechsel fehlen verlässliche Übergänge.** Vergleich anhand der [offiziellen Codex-Vorstellung](https://openai.com/index/introducing-the-codex-app/) zu parallelen Arbeitskopien, Diff-Kommentaren und zeitgesteuerten Prüfungen sowie der [Claude-Desktop-Dokumentation](https://code.claude.com/docs/en/desktop) zu Vorschau, Zeilenkommentaren, PR-Status und entfernten Sessions. Dokumentenvergleich am Prüftag, keine Live-Benchmark oder Behauptung vollständiger Parität.

| Fähigkeit | Stand und tatsächlicher Ausstieg |
|---|---|
| Unterstützt | Streaming, Einreihen, Planprüfung, Datei- und Skillbezug, getrennte Befehlsfreigabe, Testausgabe, Diff, Zeilenreview und Gegenprüfung. Terminal bleibt für freie Befehle erreichbar. Je Anbieter unterscheiden sich Lenken und Warteschlange. Die Angaben aus [native-agent-sessions/18](https://github.com/MichaelKayos/Minimap/blob/228513c5b5113442f498feb18c78142d4f1644c6/.scratch/native-agent-sessions/issues/18-gespraech.md) und 32 sind keine allgemeine Laufzeitgarantie. |
| Schwer auffindbar | Team, Zeitpläne und App-Vorschau liegen im Kopfmenü. Die andere Einstiegsebene für Werkzeuge liegt hinter der Kontextanzeige. Bestehende Fähigkeiten im passenden Status verlinken. |
| Unvollständig verbunden | Übergabe, verschachtelte Aufträge und fortlaufende CI-Prüfung siehe IR-06 bis 11. Ein Vergleich von Änderungen ist vorhanden, die sichere Integration konkurrierender Arbeitsstände braucht weiter menschliche Git-Entscheidungen. |
| Bewusst begrenzt | Lokale MCP-Programme und ausgewählte lokale Endpunkte, separate Freigaben für Auflisten und Aufruf. Authentifizierte entfernte Server, weitere Plugins und Kontoverwaltung erfordern die Originalwerkzeuge. Kein vollständiger IDE-Ersatz für Debugging oder große manuelle Umbauten. |
| Geplant | Kontextdetails, Verdichtung und fortschreibbarer Arbeitsstand in M15. PR-Übersicht, Diskussion und Abschluss in M16. Wiederverwendbare Befehle, Dienste und Diagnose in M17. Heute für vollständigen PR-Abschluss GitHub und für komplexe Dienste Terminal oder externe Werkzeuge einplanen. |

## Einstieg und Dokumentationslücke

Der README-Weg über lokale Installation, vertrauenswürdigen Ordner und Claude-Terminal erklärt den Ausgangspunkt. Mit fehlender CLI bietet der erste Start eine Diagnose und erneute Prüfung. Der Anbieterwechsel zeigt im Test bei fehlender Claude-Anmeldung den zuständigen Anmeldeweg und sperrt den Start. Die Anleitung endet jedoch vor der wichtigsten Wahl für neue Nutzer. [IR-13](../issues/13-einstieg.md) sollte die erste Aufgabe konkret durchspielen, von der Ordnerwahl über die Rechte bis zur wiedergefundenen Antwort. Im selben Rundgang zeigen, dass erledigter Agentenlauf, abgenommene Rückmeldung und geschlossenes Ticket unterschiedliche Entscheidungen sind. Die Installations- und Upgradeprüfung bleibt separat offen.
