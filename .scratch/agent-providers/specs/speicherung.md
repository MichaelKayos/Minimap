# Speicherung und Betrieb

## Datenhoheit

**Q83 · SQLite** — Strukturierte Session-Daten hinter einem Speicherport. Einstellungen bleiben in App-JSON, Zugangsdaten im geschützten Speicher, Tickets in Markdown, Originalgespräche beim Anbieter.

**Q84 · Geltung** — Ein lokales Register pro Minimap-Nutzerprofil. Mehrere überlappende Umgebungen können dieselbe Session zeigen. Der Besitz gilt über Fenster und Ordner hinweg.

**Q85 · Begriffe** — Session, externes Gespräch, Laufzeit, einzelner Auftrag (Turn), Ansicht und Beziehung getrennt modellieren. Nur gelieferte Fakten speichern.

**Q86 · Ereignisse** — Adapter übersetzen Erkennung, Laufzeit, Turn, Nachrichten, Werkzeuge, Freigaben, Dateien, Verbindungsverlust und Archivierung in gemeinsame Ereignisse. Native Ereignisse als Ausgangspunkt nutzen.

**Q87 · Verlauf** — Aktueller Stand plus wichtige Übergänge, fertige Nachrichten, Werkzeugzusammenfassungen, Entscheidungen, Fehler und Übergaben. Keine dauerhafte Aufzeichnung einzelner Tokens, Terminalbilder oder Rohprotokolle.

**Q88 · Cache** — Extern standardmäßig beim Öffnen, alternativ nur Metadaten oder alle zugänglichen Gespräche. Erforderlichen nativen Verlauf separat erhalten. Größe, Aufbewahrung und Löschen steuerbar machen.

**Q89 · Suche** — Lokal erlaubte Inhalte nach Anbieter, Konto, Umgebung, Worktree, Datum, Status, Ticket, Autor und Art durchsuchbar machen. Unvollständige Abdeckung kennzeichnen.

## Logisches Modell für den Speicherport

| Bestand | Schlüssel und Invariante |
| --- | --- |
| Instanz, Konto, Speicherbereich | Lokale Referenzen ohne Geheimnisse. Wechselnde Pfade oder Profile sind kein Besitznachweis. |
| Session, Umgebung | Session-ID als Primärschlüssel. Mitgliedschaft je Umgebung eindeutig. Arbeitsordner, lokaler Titel und Archivzustand getrennt vom Anbieterstand. |
| Bindung, Alias | Anbieter, Instanz, Speicherbereich, bestätigtes Konto und Thread als qualifizierte Referenz. Nur eine aktuelle Zuordnung pro belegtem Gespräch. Vorgänger bleiben auflösbar. |
| Laufzeit, Turn | Session, Generation, Anforderungs-ID, bestätigte Optionen und Ergebnis. Gleiche Anforderung führt zu höchstens einem Start. |
| Stand, Ereignis | Monotone Folge je Session und Generation. Doppelte Ereignisse verwerfen. Bei Lücken neu abgleichen. |
| Beziehung | Quelle, Ziel, Art und optional geprüfter Stand. Mehrere Quellen pro Synthese. |
| Inhalt und Index | Eigene native Daten und regenerierbaren Cache trennen. Entfernen eines Cache-Eintrags entfernt auch Suchtreffer. |

Bei unbekanntem Konto keine automatische Zusammenführung. Unterschiedliche Instanzen können denselben Speicher verwenden. Vor einem Schreibzugriff den tatsächlichen Speicherbereich und mögliche Aliase prüfen. Eine Instanz-ID allein erlaubt keinen parallelen Zugriff. Ansichten halten flüchtige Abonnements. Persistierte Laufzeitdaten dienen nach Neustart nur der Wiederherstellung.

## Betrieb

**Q94 · Aktualisierung** — Ereignisse und zuverlässige Wächter bevorzugen. Sichtbares zeitnah, Hintergrund seltener, inaktive App minimal, deaktivierte Anbieter gar nicht abfragen. Fehler verlängern Abstände. Ergebnisse fensterübergreifend teilen.

**Q95 · Start** — Register und Layout sofort zeigen und Anbieter unabhängig abgleichen. Zuvor aktive Sessions zeigen „Status wird geprüft“. Gespeichertes „frei“ erlaubt keinen Schreibzugriff.

**Q96 · Ausfall** — Fristen, Abbruch, Rückmeldung, erneute Prüfung und Verbindungen pro Anbieter trennen. Hängende Einzelabfrage darf keine fremde Liste aufhalten.

**Q97 · Reparatur** — Transaktionen, versionierte Migration, Backup vor destruktiver Änderung, Integritätsprüfung und bestätigte Wiederherstellung. Erkennbare Daten neu erfassen, lokale Verluste benennen. Besitz nie aus dem Backup ableiten.

**Q98 · Verwaltung** — Größe für Register, native Gespräche, Cache, Index und Backups getrennt zeigen. Aufbewahrung wählen, Cache leeren, Index erneuern und Daten exportieren.

**Q99 · Transport** — Versionierter Export ausgewählter Inhalte, Metadaten, Beziehungen, Übergaben, Prüfergebnisse und optionaler Anhänge. Keine Tokens, Maschinenbindung oder Besitzansprüche. Import zuerst nur lesbar. Fortsetzung nur nach neuer Prüfung oder Übergabe.
