# Bedienung

Der bestehende [native Entwurf](../../native-agent-sessions/prototype/agent-sessions/README.md) und der gemeinsame Startdialog aus native-agent-sessions/07 sind die Grundlage. Reihenfolge bei mehreren Anbietern:

```text
Neue Session
Name             Anmeldung prüfen
Anbieter         Codex ▾              Terminal | Chat
Konfiguration    Standard ▾  Aufwand ▾  Beaufsichtigt ▾
Erste Nachricht  Prüfe die Änderungen am Login.
Optionen         Ordner, Worktree, weitere Einstellungen
Verknüpfen       Ticket #42
                                   Abbrechen   Starten
```

## Start und Auswahl

**Q34 · Dialog** — Anbieter und Art direkt unter dem Namen, vor der ersten Nachricht. Beide ohne Aufklappen sichtbar.

**Q35 · Wechsel** — Anbieter zuerst. Art behalten, falls möglich. Nur eine unterstützte Art darf automatisch vorausgewählt werden, mit sichtbarem Hinweis. Name, Text, Ordner, Worktree und Bezug bleiben. Eigene Optionen pro Kombination wiederherstellen. Kein automatischer Start.

**Q36 · Einzelanbieter** — Kompakter Indikator mit Zugang zur Verwaltung. Erst bei mehreren Anbietern eine Auswahlliste.

**Q37 · Vorrang** — Explizite Wahl vor Vorlage, Umgebungswert und globaler Vorgabe. Nur bei Ersteinrichtung erste passende Kombination anbieten. Altprofile behalten Claude-Terminal. Bei Ausfall Entscheidung abwarten.

**Q38 · Merken** — Vorgaben bleiben stabil. „Letzte Auswahl pro Ordner merken“ ist optional und standardmäßig aus. Nur erfolgreiche Starts merken.

**Q39 · Schnellstart** — Hauptknopf öffnet den Dialog. Pfeilmenü startet ausdrücklich gewählte Kombinationen, zeigt letzte Vorlagen und Verwaltung. Fehlende Voraussetzungen führen zum Dialog.

**Q40 · Tasten** — Befehle für Standardstart, einzelne Ziele, Wechsel und Verwaltung dynamisch registrieren. Bestehende Kürzel erhalten, weitere frei belegbar.

**Q41 · Kennzeichnung** — Symbol mit zugänglichem Namen und Tooltip im Baum. Kachel und Kopf zeigen Anbieter, Art und Statuswort. Nur zulässige Markenressourcen verwenden.

**Q42 · Gestaltung** — Gemeinsame Minimap-Stile und Statusfarben. Keine anbieterspezifischen Rahmen oder flächigen Markenfarben.

**Q43 · Organisation** — Gruppierung nach Anbieter, Art oder Status ergänzen. Bisherige Gruppierung bleibt Standard. Filter nach Anbieter, Konto, Art und Status auch in Suche, Archiv und Auswahl.

**Q44 · Einstellungen** — Anbieterseite mit Vorgaben, Installationen und verfügbaren Erweiterungen. Details zeigen Version, Pfad, Konto, Fähigkeiten, Diagnose und Optionen.

**Q45 · Erststart** — Erkannte Installationen vorschlagen. Überspringen erlaubt Arbeit mit Explorer, Editor, Git und Board ohne Agenten.

**Q46 · Ausfall** — Aktivierte, abgemeldete oder ausdrücklich konfigurierte Anbieter sichtbar lassen. Konkrete Abhilfe direkt im Dialog. Entwurf über die Anmeldung retten.

**Q47 · Kurzzeile** — Unterstützte Modelle, Aufwand und Rechte direkt anzeigen. Weitere Optionen aufklappbar. Keine unsichtbaren Restwerte eines anderen Anbieters mitsenden.

**Q48 · Laufdetails** — Anbieter, Art, Konto, Modell, Aufwand, Rechte, Ordner, Startzeit und Verbindung aufklappbar. Bestätigt, angefordert und unbekannt unterscheiden. Aktive Optionen nur bei sicherer Unterstützung ändern.

**Q49 · Vorlagen** — Portabel mit benötigten Fähigkeiten, an Anbieter gebunden oder vollständig konfiguriert. Inkompatibilität erklären und passende Ziele anbieten.

**Q50 · Überschreiben** — Text und Kontext behalten. Unpassende Optionen verwerfen und Unterschiede offenlegen. Rechte vor Start neu bestätigen, falls nicht erhaltbar eine neue Wahl verlangen. Vorlage nur ausdrücklich speichern.
