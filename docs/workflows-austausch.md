# Workflows austauschen

Im Menü einer gespeicherten Definition öffnet **Export und Dokumentation** die Vorschau. Erst **Datei speichern** startet den Download.

- **Standard-BPMN** enthält das Diagramm mit Aufgaben, Bahnen und Verbindungen. Der Export setzt `isExecutable` auf `false` und entfernt Minimap-Attribute. Agenten und Prompts erscheinen als Dienstaufgaben. Minimap-Abschlussregeln, Einstellungen und Versionsbindungen fehlen in diesem Format.
- **Minimap-Paket** ist eine einzelne UTF-8-JSON-Datei mit der Endung `.workflow.json`. Sie enthält das Manifest mit `schema_version: 1`, den Ablauf, seine gebundenen Teilprozesse und die erzeugte Markdown-Dokumentation. Das Manifest nennt die benötigten Agenten, Skills, Dateien, Namen von Geheimnissen und Aufrufe. Die exportierten Einstellungen beschränken sich auf deklarative Angaben. Feldvorgaben, lokale Freigaben, Sitzungsdaten und Laufhistorie bleiben im Projekt oder auf dem Rechner. Vor der Weitergabe eigene Freitexte, besonders Prompts, auf vertrauliche Angaben prüfen.
- **Dokumentation** erzeugt eine Markdown-Datei mit Eingaben, Aufgaben, Regeln, Verbindungen und Änderungen. Wenn möglich vergleicht Minimap mit der nach Versionsbezeichnung vorangehenden Fassung.

## Import

Unter **Importieren** eine BPMN-Datei oder ein Minimap-Paket bis 4 MB wählen. Namen der Zieldatei prüfen. Agenten als lokale Adresse wie `agent:reviewer`, Projektskills als Namen unter `.claude/skills/`, Dateien relativ zum Projekt und Geheimnisnamen dem lokalen Speicher zuordnen. Aufgerufene Teilprozesse müssen bereits in der passenden Fassung im Zielprojekt vorliegen. Der Import ersetzt sie nicht.

Bei **Als persönliche Vorlage exportieren** muss jede Umgebung die Übernahme ausdrücklich bestätigen. Die Bestätigung gilt nur für die gewählte Umgebung. Die Übernahme erzeugt stets einen neuen Entwurf. Bestehende Dateien, Freigaben und laufende Prozesse bleiben unverändert.

## Als Skill speichern

Im Menü einer Definition in der Bibliothek schreibt **Als Skill speichern …** eine veröffentlichte Fassung als Skill im offenen Format [Agent Skills](https://agentskills.io/specification). Er liegt im Repository und wirkt auch ohne Minimap: Wer das Projekt klont und mit einem Agenten arbeitet, bekommt dieselben Schritte, Entscheidungen, Rückfragen und Abschlussprüfungen. Ein Entwurf wird nie zum Skill. Die Entscheidung steht in [ADR 0035](adr/0035-eigene-skill-ordner-fuer-workflows.md), der Plan in [Workflows als Skills](../.scratch/workflows/specs/workflows-als-skills.md).

**Ziele.** Der Dialog zeigt je Ziel eine eigene, echte Kopie, kein Symlink:

- `.claude/skills/<name>/` für Claude Code,
- `.agents/skills/<name>/` für Codex, Gemini CLI und weitere Agenten.

Vorgewählt sind die Ziele der verbundenen Anbieter; Ollama liest keine Skills und bringt kein Ziel mit. Jedes Ziel lässt sich abwählen. Name und Ordner leitet Minimap einmal aus dem Namen des Workflows ab (`a-z0-9-`, höchstens 64 Zeichen); danach bleibt der Name an der Workflow-ID. Die Sprache des Gerüsttexts wählt der Dialog, vorbelegt mit der Sprache der App. Prompts bleiben, wie sie geschrieben sind.

**Zustände.** Die Zeile zeigt je Ziel ein Wort, die Zahl der geschriebenen Ziele als „1 von 2“:

- *nicht eingerichtet*: Es gibt keinen Ordner.
- *aktuell*: Der Ordner passt zur gewählten Fassung.
- *veraltet*: Eine andere Fassung ist veröffentlicht. **Skill aktualisieren …** zeigt den Diff.
- *abweichend*: Jemand hat den Skill von Hand geändert, oder der Workflow wurde umbenannt. Minimap zeigt den Diff und fragt; ohne Bestätigung wird nichts ersetzt.
- *fremd*: Ein Ordner gleichen Namens ohne Marker, mit dem Marker eines anderen Workflows oder mit Verweisen und unlesbaren Dateien. Minimap schreibt und entfernt ihn nie.

Nichts aktualisiert sich von selbst, nicht beim Öffnen, nicht beim Start und nicht nach einer neuen Veröffentlichung. Hat sich der Ordner seit dem gezeigten Diff geändert, schreibt Minimap nicht und liest neu. Vor dem Schreiben prüft Minimap die Form (Name, Länge der Beschreibung, erlaubte Schlüssel, höchstens 500 Zeilen in `SKILL.md`); Formfehler sperren das Schreiben, fehlende Dateien oder Skills sind nur Hinweise.

**Marker.** Die Frontmatter der `SKILL.md` trägt unter `metadata` `minimap-workflow` (die ID), `minimap-version` (die Fassung) und `minimap-fingerprint` (die Prüfsumme des erzeugten Inhalts). Nur ein Ordner mit diesem Marker gehört Minimap. Die Zeilenenden zählen für die Prüfsumme nicht.

**Entfernen.** **Skill entfernen …** zeigt, was wegfällt, und löscht nur Ordner mit dem Marker dieses Workflows, in jedem gewählten Ziel. Ein von Hand geänderter Ordner geht erst nach Bestätigung. Alle anderen Dateien und Ordner bleiben, wie sie waren; ein leerer Ordner `.agents/skills/` bleibt stehen.

**Keine Skripte und keine Rechte.** Der Skill besteht nur aus `SKILL.md` und Markdown-Dateien unter `references/`; lange Prompts stehen dort. Es gibt kein `scripts/`. Befehle aus Dienstaufgaben stehen als Text, den der Agent unter seinen eigenen Rechten ausführt. Geheimnisse und HTTP-Ziele erscheinen nur mit Namen, nie mit Wert. Die Frontmatter enthält nur `name`, `description` und `metadata`, nie `allowed-tools`, `hooks` oder Befehlseinschübe. Hat der Workflow eine Dienstaufgabe oder einen Aufruf, trägt allein die Kopie unter `.claude/skills/` zusätzlich `disable-model-invocation: true`, damit Claude Code ihn nicht von selbst startet. Rechte gibt der Nutzer weiter in seinem Werkzeug.
