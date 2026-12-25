# Werkzeuge von Agenten mit Code aus dem Projekt

24. Dezember 2026 · Angenommen (E160), nach den Entscheidungen E52, E55 bis E61, E93, E103 und E156 im Plan [Zielarchitektur](../../.scratch/architecture/specs/zielarchitektur.md#werkzeuge-mit-code). Tickets: agentenwerkzeuge/05 bis 07.

**Ausgangslage.** Der Grundsatz H3 des Harness lautet „Daten statt Code“: Profile, Verhaltensbäume, Grenzen und Vorlagen sind Dateien mit Schema, und aus Projektdateien wird kein Code ausgeführt. Code kam bisher nur über Erweiterungen, denen der Nutzer vertraut hat. Ein Agent kann sich damit kein Werkzeug bauen, das ihm eine wiederkehrende Arbeit abnimmt.

**Entscheidung.**

- **Ein Agent darf für ein Werkzeug Code schreiben.** Ein Werkzeug ist ein JavaScript- oder TypeScript-Modul mit festem Einstieg in einem eigenen Ordner unter dem Ordner des Agenten, ohne Pakete von außen.
- **Schnittstelle (E156).** Der Einstieg ist `tools/<name>/tool.mjs` oder `tool.ts` mit einem Export aus `name`, `description`, `input` (JSON Schema) und `run(input, ctx)`. `ctx` gibt genau drei Dinge: `call(operation, input)` durch das Tor, den Arbeitsordner und ein Abbruchsignal. Die Antwort ist ein JSON-Wert oder ein Grund. TypeScript nur mit Typen, die die Laufzeit selbst entfernt, ohne Build; trägt der `utilityProcess` das nicht, bleibt der erste Schnitt bei JavaScript.
- **Untätig bis zur Aktivierung.** Der Nutzer aktiviert ein Werkzeug im Fenster, auf diesem Rechner, nach einem Diff. Die Aktivierung gilt für den Hash über jede Datei des Ordners; jede Änderung lässt sie ruhen, auch nach `git pull`. Aktivieren kann nur der Mensch. Ist die Ablage der Aktivierungen unlesbar, gilt „nicht aktiviert“.
- **Eigener Prozess je Aufruf.** Der Code läuft in einem `utilityProcess`, nie im Kern, mit dem Arbeitsordner des Agenten als Verzeichnis, einer Zeitgrenze und einer Grenze der Ausgabe. Die Fuse `runAsNode: false` bleibt; Minimap setzt kein `node` im PATH voraus.
- **Ein Weg zu Minimap.** Für alles, was Minimap betrifft, hat ein Werkzeug nur den Aufruf durch das Tor, mit der Stufe seines Aufrufers.
- **Die Laufzeit führt nichts Unaktiviertes aus.** Seinen Entwurf testet der Agent in der Shell seiner eigenen Session, was er ohnehin kann. Ein Agent auf Autopilot schlägt ein Werkzeug vor und arbeitet ohne es weiter.
- **Zuerst nur für den Agenten, der es geschrieben hat.**

**Warum.** Der Nutzer will, dass ein Agent sich seine Arbeit mit eigenen Werkzeugen erleichtern oder erst ermöglichen kann (E52). Die Aktivierung für genau diesen Inhalt hält die Kontrolle beim Menschen. Der eigene Prozess hält Abstürze und Hänger vom Kern fern.

**Grenze.** Der eigene Prozess schützt den Kern vor Abstürzen und Hängern, nicht vor böswilligem Code: Das Werkzeug läuft mit den Rechten des Benutzerkontos. Davor schützt nur die Aktivierung, und die Oberfläche sagt das bei der Aktivierung als Wort.

**Verworfen.**

- **Werkzeuge nur als Daten** (eine Folge aus Operationen und Prompts): Der Nutzer hat das geändert; es deckt nicht, was ein Agent sich bauen will.
- **Code nur über eine installierte Nutzer-Erweiterung:** zu schwer für ein Werkzeug, das ein Agent in einer Session schreibt.
- **Ausführen im Kern oder im Erweiterungs-Host:** Ein Hänger träfe alle.
- **Pakete von außen im ersten Schnitt:** Der Hash deckte dann nicht mehr, was läuft.

**Folgen.**

- Das ist eine benannte Abweichung von H3, nur für Werkzeuge von Agenten. Für Profile, Bäume, Grenzen und Vorlagen bleibt H3.
- [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md) und [ADR 0035](0035-eigene-skill-ordner-fuer-workflows.md) bleiben unberührt: Kein Werkzeug eines Herstellers wird geändert, und Minimap schreibt den Code nicht selbst ins Projekt.
- Ein geklontes Projekt kann Werkzeuge mitbringen. Sie bleiben untätig, bis der Nutzer sie auf diesem Rechner aktiviert.
