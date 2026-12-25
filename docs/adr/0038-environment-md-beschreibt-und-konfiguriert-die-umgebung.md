# ENVIRONMENT.md beschreibt und konfiguriert die Umgebung eines Projekts

20. Dezember 2026 · Beschlossen. Seit [setup-onboarding/06](../../.scratch/setup-onboarding/issues/06-environment-md-lesen-und-bearbeiten.md) liest, beobachtet und bearbeitet Minimap die Datei (Einstellungen › Ordner); was die Felder steuern, steht aus.

## Anlass

Ein [Projekt](../../GLOSSARY.md) lebt in einem Ordner und bündelt Dokumentation und Werkzeuge für die agentische Produktentwicklung. Was zu seiner Umgebung gehört (wo Produkt, Glossar, Entscheidungen und Backlog liegen, wie man sie einrichtet, welche Werkzeuge es nutzt), steht heute verstreut: in `AGENTS.md`, `README.md`, `package.json` und unter `.minimap/` (`workflow.json`, `agents/`, `templates/`). Wer das Projekt frisch klont, ob Mensch, Agent in Minimap oder Agent von außen, findet keinen einen Einstieg, und Minimap hat keinen Ort, an dem ein Projekt sich selbst beschreibt.

## Entscheidung

Jedes Projekt hat im Wurzelordner eine Datei `ENVIRONMENT.md`: Markdown mit Frontmatter, im Repository versioniert wie `AGENTS.md` und `PRODUCT.md`.

- **Frontmatter konfiguriert.** Minimap liest sie mit einem Valibot-Schema; `version` nennt die Fassung des Schemas. Unbekannte Schlüssel bleiben unbeachtet, ungültige Teile fallen auf Vorgaben zurück, ohne die Datei zu verwerfen. Erste Fassung: `version`, `name`, `docs` (Pfade zu Produkt, Glossar, Entscheidungen, Design), `backlog` (der Ordner der Tickets, Vorgabe `.scratch`) und `setup` (Befehle zum Einrichten nach dem Klonen, in Reihenfolge).
- **Der Text beschreibt.** Unter der Frontmatter steht für Menschen und Agenten, was die Umgebung ausmacht: Zweck des Projekts in einem Satz, Einrichtung, Werkzeuge und Konventionen, Verweise statt Abschriften. Agenten lesen sie wie `AGENTS.md`; `AGENTS.md` verweist darauf.
- **Einstieg, nicht Ersatz.** Was eine eigene Datei hat, bleibt dort (`.minimap/workflow.json`, Agenten und Vorlagen unter `.minimap/`, `package.json`); `ENVIRONMENT.md` nennt sie. Kein zweiter Ablageort für dieselbe Einstellung.
- **Schreiben nur auf Klick.** Legt Minimap die Datei an oder ändert sie, zeigt es vorher den Diff und schreibt erst auf Klick, wie bei seinen Einträgen in Projektdateien ([ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md)). Fehlt die Datei, arbeitet Minimap mit den Vorgaben weiter.
- **Keine Geheimnisse.** Die Datei liegt im Repository; Tokens, Konten und Pfade auf einem Rechner gehören nicht hinein.

## Folgen

- Die Umgebung bekommt eine lesbare, versionierte Beschreibung, die ohne Minimap funktioniert.
- Ausgeschlossen: Einstellungen nur in `ENVIRONMENT.md` zu spiegeln, die schon eine eigene Datei haben; Geheimnisse oder rechnergebundene Werte in der Datei; Schreiben ohne Diff.
- Umgesetzt (setup-onboarding/06): Lesen mit Valibot je Feld, Beobachten nur der Datei im Wurzelordner, Bearbeiten der Felder in Einstellungen › Ordner, Anlegen und Speichern erst nach dem Diff gegen den gelesenen Stand; Text, unbekannte Schlüssel und Kommentare bleiben. `setup` wird nur gezeigt, nie ausgeführt.
- Später dazu (app-whiteboards/07): `whiteboards`, der Ordner der gespeicherten Whiteboards, Vorgabe `Whiteboards`; nur ein Pfad in der Umgebung. Der Hauptprozess liest ihn beim Auflisten und beim Anlegen einer Datei; ein geöffnetes Whiteboard bleibt in seiner Datei. Die Vorgabe gilt, wenn die Datei fehlt oder ihr Inhalt nicht taugt; lässt sie sich nicht lesen, meldet das Whiteboard den Grund. Ein neuer Speicherort verschiebt und löscht nichts.
- Offen: welche Felder Minimap über die erste Fassung hinaus liest (etwa Vorgaben für Anbieter oder Workflows), wie es eine abweichende oder ungültige Frontmatter zeigt (Zustand als Wort), und wie sich die Datei zu den Workflows als Skills (in Arbeit) und zur Einrichtung eines frisch geklonten Projekts verhält.
