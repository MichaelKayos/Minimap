# Fernzugriff vom Handy im lokalen Netz, mit Rechten je Gerät

24. Dezember 2026 · Vorgeschlagen. Plan: [Ausbau der Fernsteuerung](../../.scratch/remote-control/specs/ausbau.md), Anleitung: [Remote Control](../remote-control.md). Weicht bewusst von [ADR 0024](0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md) ab.

**Ausgangslage.** ADR 0024 schloss TCP im ausgelieferten Build aus und ließ später nur `127.0.0.1` zu; „Fernzugriff bleibt kein Ziel“. Remote Control lauscht trotzdem im lokalen Netz, ohne eigene Entscheidung. Am 24. Dezember 2026 hat der Nutzer den Umfang erweitert: alle laufenden Sessions sehen, native Sessions vom Handy starten und führen, Pull Requests lesen (Plan, Entscheidungen 1 bis 11).

**Entscheidung.**

- **Das Handy ist ein weiterer Client des Kerns.** Kein Daemon: Der Server lebt im Hauptprozess, ist ab Werk aus und endet mit der Freigabe oder der App.
- **Nur im lokalen Netz.** Er bindet an eine private IPv4-Adresse, Port 47831, spricht nur HTTPS und richtet keinen Weg ins Internet ein.
- **Kopplung statt Konto.** Ein Code aus sechs Ziffern gilt einmal und 30 Minuten und endet nach fünf falschen Eingaben, die Kopplung 90 Tage, höchstens 16 Geräte. Auf dem Rechner liegt nur ein Prüfwert des Zugangs.
- **Rechte je Gerät, vergeben nur am Rechner.** Lesen und Senden gehören zur Kopplung. „Freigaben und Terminaleingaben“ und „Sessions starten“ sind eigene Rechte, anfangs aus. Ein Entzug wirkt sofort.
- **Weniger als am Rechner.** Vom Handy starten nur „Nur lesen“ und „Erst fragen“: Jede Dateiänderung und jeder Befehl braucht eine Freigabe, einmal, für genau diesen Befehl oder mit „Alles erlauben“ für alles bis zum Ende des Chats. „Alles erlauben“ braucht auch beim Start das Recht für Freigaben, wird nie gespeichert und lässt sich zurücknehmen; der Anbieter läuft weiter im fragenden Profil, die Freigaben erteilt Minimap nach denselben Prüfungen wie bei einem Klick. Ausnahme: Im Gespräch zu einer Idee ändert der Agent Dateien ihres eigenen Worktrees ohne Rückfrage, außer den Einstellungen von Git und Agenten. Projekte ohne Fenster sind nur lesbar. An Pull Requests kann das Handy eine dort gestartete Session verknüpfen, den Entwurf einer Idee anlegen und nachführen und ihn dem Autopiloten übergeben ([ADR 0062](0062-uebergabe-an-den-autopiloten-ueber-github.md)); alles andere nicht.
- **Der Rechner entscheidet.** Jede Regel prüft der Hauptprozess, die Handyseite blendet nur aus. Er nennt Kennungen statt Pfade.
- **Die Handyseite ist ein eigenes Bündel** (`out/phone`) aus Tokens, Texten und Komponenten der App, ohne Stores und ohne den Vertrag des Fensters, unter einer Inhaltsrichtlinie ohne fremde Quellen.

**Warum.** Unterwegs lesen, antworten und beginnen, ohne einen Dienst dazwischen und ohne die Projekte aus dem Haus zu geben. Eigene Rechte halten den Schaden eines verlorenen Handys klein.

**Verworfen.**

- **Relais oder Tunnel ins Internet:** ein fremder Dienst zwischen Handy und Projekt.
- **Dieselben Berechtigungen wie am Rechner:** „Arbeitsordner freigeben“ und „Ohne Rückfragen“ schalten die Rückfragen beim Anbieter ab; Minimap könnte sie dann weder prüfen noch mitten im Lauf zurücknehmen.
- **Die Seite als Zeichenkette im Hauptprozess** (vorher): eigene Farben und Texte, von keinem Werkzeug geprüft.

**Offen.** Das Handy spricht heute ein eigenes, schmales Protokoll, nicht die Agenten-API, die [Ebene 2](../architecture.md#ebene-2-prozesse) für lokale Clients vorsieht. Ob das so bleibt, ist nicht entschieden. Empfehlung: ja, solange die Handyseite mit der App ausgeliefert wird und beide immer dieselbe Fassung haben. Die Fachregeln liegen im Hauptprozess getrennt vom Protokoll, ein späterer Wechsel träfe nur den Anschluss.

**Folgen.**

- Wer im selben Netz den Code sieht, solange er gilt, kann koppeln. Der kurze Code lässt sich abtippen; erraten lässt er sich höchstens mit 5 zu 1 000 000 je Einladung. Dafür kann jemand im Netz eine Einladung mit falschen Codes beenden; am Rechner gibt es dann eine neue. Ohne eigenes Zertifikat muss der Nutzer den Fingerabdruck selbst vergleichen.
- Eine neue Fähigkeit des Handys braucht ein Recht oder die Aussage, dass Lesen genügt, und einen Test, der sie ohne dieses Recht direkt aufruft.
