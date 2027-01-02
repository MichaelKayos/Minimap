---
name: minimap-briefing
description: Erstellt ein Stakeholder-Briefing, einen Systembericht oder eine priorisierte Architekturprüfung für Minimap. Nutze diesen Skill bei Fragen zu Projektlage, Qualitätsentwicklung, Agentenbetrieb oder Inspector-Reporting.
---

# Systembriefing vorbereiten

Bei reinem Lesezugriff vorhandene Berichte prüfen und die Erzeugung als Auftrag an die Umsetzung zurückgeben.

1. Lies AGENTS.md und scripts/type-model/README.md. Ermittle HEAD und lokale Änderungen mit `git rev-parse HEAD` und `git status --short`. Notiere Zielgruppe und Entscheidung aus dem Auftrag. Standard ist ein technisches Stakeholder-Briefing.
2. Erzeuge mit `npm run inspector:briefing` aus dem Checkout und den verfügbaren Messungen einen neuen Bericht. Für eine aktuelle lokale Neumessung nutze stattdessen `npm run inspector:briefing:refresh`. Das aktualisiert Fallow und die Vitest-Stichprobe, aber weder Build noch GitHub noch Git-Historie. Für zusätzliche Quellen die Befehle in der README nutzen. Prüfe die datierten Minimap-Exporte in `Inspector/Agentenbetrieb/` und den letzten Messzeitpunkt. Für weitere Messungen dient Inbox → Aufträge → Messpunkt exportieren. Vermische keine Umgebungen. Verwende Rohstände nur bei ausdrücklicher Bereitstellung über INSPECTOR_DELIVERY. Keine Journaldateien oder Gesprächsinhalte einsammeln.
3. Prüfe die ausgegebenen Dateipfade. Vergleiche Commit, Messzeitpunkte und CI-Zeitraum im Briefing. Fehlt Chromium, öffne die Ansicht Briefing im lokalen Inspector und nutze die Druckansicht. Kennzeichne fehlende, abweichende oder alte Messungen. Fehlt eine Vergleichsbasis, berichte nur über den Bestand.
4. Prüfe bis zu drei P1-Aufträge aus der JSON-Datei an den genannten Deklarationen. Erkläre Regel, Messwert, Grenzwert und Gegenargument. Berücksichtige beabsichtigte Rekursion und zentrale Verträge. Dateiänderungen belegen keine Änderungen an einem einzelnen Typ. Prüfe neue Hinweise über den Vergleichsstand. Ordne Testbestand, Stichprobe, CI-Fehler und technische Zustellungsquote getrennt ein.
5. Liefere den lokalen PDF-Pfad, den Inspector und die Prüfaufträge. Gib höchstens drei Entscheidungen mit Auswirkung, nächstem Schritt und messbarem Prüfkriterium an. Nenne einen sinnvollen Zeitpunkt für die Nachmessung. Trenne technische Abschlüsse von fachlichem Erfolg. Gib keine Rohdaten an Dritte weiter.

## Beratung zu Typfamilien

- Prüfe den neuesten erfolgreichen Lauf von `inspector.yml` auf main im Hauptprojekt und den Commit des bereitgestellten Snapshots. Die README beschreibt Abruf und Vergleich. Bei rein lesender Rolle nur vorliegende Dateien auswerten, fehlende Artefakte bei der Umsetzung anfordern.
- Lies `npm run --silent inspector:advice -- --priority P1`, dann `--decision review` für neue Kombinationen. Nutze `--file` für einen konkreten Typen-Snapshot, `--compare` für den Vorlauf und `--query`, `--group` und `--json` für Belege. Bei gefilterten Daten den Umfang nennen.
- Im Graphen die Familie öffnen. Prüfe je Paar Signaturdifferenz, tatsächliche Leser und Schreiber, Importregeln, ADRs und Zuständigkeit am gemessenen Commit. Gleiche Feldnamen belegen keine gleichen Einheiten, Rechte oder Lebenszyklen. Nenne begründete Ausnahmen. Erkläre Abgänge erst nach Prüfung auf Verschiebung oder Umbenennung.
- Nenne pro Vorschlag beide Fundstellen, gemeinsamen Anteil, Gegenargument, fachlichen Besitzer des Vertrags und Regressionstest. Kontrolliere beim Folgelauf die Paaränderung sowie Schichtverletzungen und Zyklen. Eine niedrigere Paarzahl allein ist kein Erfolg.
