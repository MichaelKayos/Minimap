# Chief of Staff im erweiterten Composer

[Orchestrator beauftragen](dist/clickdummy.html#orchestrator) öffnet den Auftrag aus Sicht des Chief of Staff. Die Rollenauswahl für neue Subsessions stammt aus der App. Beide mitgelieferten Rollen lassen sich auch mit einem eigenen Session-Namen starten. Die Antworten sind simuliert.

[Clickdummy öffnen](dist/clickdummy.html) · [Entwurf und Tickets](../../specs/session-kommunikation.md)

Der Chief of Staff koordiniert das Freitagsrelease. Die drei Vorschläge über dem Composer bereiten Beispiele vor. Mit „@ Sessions“ oder einem getippten @ lässt sich ein eigener Auftrag verfassen.

1. [Direktnachricht](dist/clickdummy.html#direkt) senden und in der Vorschau bestätigen. Migration arbeitet zunächst weiter. Während „Wartet“ lässt sich die Nachricht zurückziehen. Nach der Antwort öffnet ein Klick auf den Namen die Gegenseite.
2. [Subsession](dist/clickdummy.html#neu) mit Rolle, Modell und Ordner zum Entwurf hinzufügen. Erst „Session starten“ und die Bestätigung legen sie an. Anschließend ist sie im Menü und in der Seitenleiste erreichbar.
3. [Council](dist/clickdummy.html#council) vorbereiten. Über das Plus eine bestehende Session oder eine neue Rolle ergänzen. „Vorschau“ zeigt Empfänger und Frage. Nach der ersten Antwort mit „Jetzt zusammenführen“ einen Zwischenstand sichern. Trifft eine weitere Stimme ein, bleibt die Einschätzung erhalten. „Empfehlung aktualisieren“ bezieht neue Antworten ein. Über „Frühere Zwischenstände“ kannst du beide Stände vergleichen.
4. [Autonome Koordination](dist/clickdummy.html#autonom) erlauben und den vorbereiteten Auftrag senden. Der Chief fragt Migration, startet bei Bedarf QA und führt beide Antworten zusammen. „Delegation“ zeigt das Restbudget und erlaubt den Widerruf. Auch „Frag Migration“ und „Starte QA“ funktionieren als einzelne Beispielaufträge.

Das Prototyp-Panel bietet [viele Sessions](dist/clickdummy.html#last) und den [Ausfall der Migration](dist/clickdummy.html#council&ausfall). Mit „Erneut anfragen“ erreicht nur die ausgefallene Session dieselbe Frage. Ein offener Entwurf bleibt beim Antworten mit seinen Empfängern erhalten. Nach dem Versand oder „Antwort verwerfen“ erscheint er wieder. Neu laden verwirft alle Änderungen.

## Technik

Im Projektordner startet `npm run clickdummy -- native-agent-sessions/chef` die Werkbank. Nach einem frischen Checkout erzeugt `npm run clickdummy:build -- native-agent-sessions/chef` die eigenständige HTML-Datei im ignorierten Ordner `dist/`.

Die Werkbank lädt die Minimap-Stile und das native Popover. Der erweiterte Composer und die Sessionansicht sind ein deutschsprachiger Entwurf. Die Simulation nutzt feste Antworten zum Release, Stichwörter und kurze Zeitgeber. Keine echten Anbieteraufrufe, keine Dateizugriffe auf Projekte und keine dauerhaften Freigaben. Der Entwurf konzentriert sich auf die Koordination im Ausgangschat. Andere Composer-Funktionen wie Dateianhänge, Skills und die Bearbeitung einer Subsession sind ausgeklammert.
