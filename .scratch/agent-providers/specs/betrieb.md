# Vertrauen, Diagnose und Verbrauch

## Lokale Kontrolle

**Q117 · Lokal** — Kein eigenes Onlinekonto oder Backend, keine zusätzliche Telemetrie oder Cloud-Synchronisierung als Vorgabe. Suche und Metadaten lokal. Nur gewählte Anbieter kontaktieren ihre Dienste.

**Q118 · Umgebungsregeln** — Optional Anbieter, Art, Übergaben und autonome Ausführung einschränken. Auf Dialog, Schnellstart, Vorlage, Inbox, Turn und Automation anwenden. Repo-Regeln können lokale Rechte nur verringern.

**Q119 · Vertrauen** — Lesen, Bearbeiten und sichere Metadaten vor Vertrauen erlauben. Agentenausführung und Einrichtung erst nach ausdrücklicher Entscheidung. Keine Vertrauensabfrage des Anbieters automatisch beantworten.

**Q120 · Diagnose** — Installation, Zugriff, Protokoll, Verbindung, Ordner und Fähigkeiten getrennt mit Abhilfe zeigen. Standardprüfung ohne Modell und Änderungen. Verbrauchende Probe vorher ankündigen und ausdrücklich starten lassen.

**Q121 · Bericht** — Versionen, System, Fähigkeitsbefunde, Fehlerarten, Zustandswechsel und Laufzeiten aus freigegebenen Feldern. Ohne Inhalte, Terminalausgabe, Tokens, Kontokennungen und private Pfade. Vor Teilen einsehbar.

**Q122 · Fehler** — Geschlossene Gründe für fehlende Installation, inkompatible Version, Anmeldung, Ablauf, falsches Konto, fehlendes Modell, Rechte, Limit, Verbindungsverlust, fehlende Session, unsicheren Besitz und Anbieterfehler. Abhilfe lokalisieren. Details bereinigen.

**Q123 · Verbrauch** — Optionaler UsageProvider liefert belegte Eingabe-, Ausgabe-, Cache- und Reasoning-Tokens, Modell, gemeldete Beträge, API-Schätzung und Limits getrennt. Abo-Verbrauch ist keine Rechnung.

**Q124 · Vergleich** — Die [Kostenansichten](../../kosten/spec.md) um Anbieter und Konto erweitern. Bestehende Summenregeln für Unteragenten und geteilte Tickets erhalten. Lücken und abweichende Zählung erklären. Keine Geldbeträge auf Kacheln oder automatische Rangliste.

**Q125 · Kontingente** — Nur offiziell verfügbare Fenster und Rücksetzzeiten mit Aktualität in Konto und Einstellungen anzeigen. Keine Schätzung fehlender Werte oder häufige Abfragen.

**Q126 · Ersatz** — Bei Ausfall Warten, bewusste Kontowahl oder Übergabe anbieten. Kein stiller Wechsel und keine erneute Sendung. Nur vorab ausdrücklich konfigurierte Automationen dürfen nach festgelegten Kontext- und Rechteregeln ausweichen.

**Q127 · Änderungen** — Aktive Instanz, ausführbare Version, Konto, Speicher, Modell und Rechte beibehalten. Neue Vorgaben nur bei neuen Starts. Ungültige Verbindung kontrolliert abgleichen.

**Q128 · Deinstallation** — Metadaten, Verweise und erlaubte lokale Historie erhalten. Installation, historische Ansicht und lokale Datenverwaltung anbieten.


## Beispiel für eine Ablehnung

Eine portable Prüfvorlage fordert Lesen. Die Umgebung sperrt den gewählten Anbieter. Der Hauptprozess verweigert den Start vor Erzeugung eines Prozesses, einer Übergabe oder eines Worktrees. Die Oberfläche erklärt die Ordnerregel und bietet nur ausdrücklich wählbare, zugelassene Ziele an. Der Entwurf bleibt erhalten.
