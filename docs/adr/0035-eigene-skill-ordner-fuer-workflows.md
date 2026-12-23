# Eigene Skill-Ordner für Workflows

Entschieden im Grilling vom 20. Dezember 2026 (S1, S4, S11, S12, S16 in [Workflows als Skills](../../.scratch/workflows/specs/workflows-als-skills.md)). Ergänzt [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md). Die Nummern 0029 bis 0034 sind auf anderen Zweigen vergeben, diese ADR nimmt darum 0035.

**Ausgangslage.** ADR 0028 erlaubt Minimap nur eigene MCP-Einträge in Projektdateien von Agenten und schließt alles unter `.claude/` aus. Die Zusage gilt allen Agenten-Werkzeugen, nicht nur Claude Code (`PRODUCT.md`, Stand `bbe0014e8`). Ein Workflow soll auch für Agenten ohne Minimap ausführbar sein. Dafür muss er als Skill dort liegen, wo die Agenten suchen. Claude Code liest nur `.claude/skills/`, Gemini CLI liest `.agents/skills/` vor `.gemini/skills/` (beides im Wortlaut der Dokumentation belegt). Codex, Copilot und Cursor lesen nach ihren Seiten ebenfalls `.agents/skills/`, die beiden letzten auch `.claude/skills/`; diese Angaben sind nicht alle im Wortlaut geprüft ([Recherche](../../.scratch/workflows/research/workflows-als-skills/agent-skills.md)). Einen gemeinsamen Ort für alle gibt es nicht; die Entscheidung trägt schon allein der Unterschied zwischen Claude Code und Gemini CLI.

**Entscheidung.**

- **Nur eigene Skill-Ordner.** Minimap schreibt `.claude/skills/<name>/` und `.agents/skills/<name>/` nur für Skills, die es selbst aus einem veröffentlichten Workflow erzeugt. Ein Ordner gehört Minimap nur, wenn seine `SKILL.md` den Marker in `metadata` trägt (`minimap-workflow`, `minimap-version`, `minimap-fingerprint`). Ordner ohne Marker und alle übrigen Dateien bleiben Byte für Byte, wie sie waren.
- **Nur auf Klick, mit Diff.** „Als Skill speichern …“, „Skill aktualisieren …“ und „Skill entfernen …“ zeigen zuerst den Unterschied; geschrieben wird nach Bestätigung. Nichts geschieht beim Öffnen, beim Start oder bei einer neuen Veröffentlichung. „Projekt einrichten …“ bietet den Standard-Skill nur als nicht vorbelegten Haken an.
- **Nie still überschreiben.** Zustände je Ziel: *nicht eingerichtet*, *aktuell*, *veraltet*, *abweichend*. *Abweichend* (eine Änderung von Hand, Prüfsumme passt nicht) zeigt den Diff und fragt. Hat sich die Datei seit dem gezeigten Diff geändert, schreibt Minimap nicht (`file-changed`).
- **Zwei echte Kopien.** Je Ziel eine eigene Kopie, kein Symlink.
- **Keine Rechte und kein Code.** Der Skill enthält nie `allowed-tools`, `hooks`, Befehlseinschübe oder `scripts/`, sondern nur `SKILL.md` und `references/*.md`. Nur die Kopie unter `.claude/skills/` eines Workflows mit Wirkung erhält `disable-model-invocation: true`.
- **Wieder entfernbar.** „Skill entfernen …“ löscht nur Ordner mit dem Marker. Leere Elternordner (`.agents/skills/`) bleiben stehen.

**Warum.** Ein Skill ist der Weg, den alle großen Agenten-Werkzeuge kennen (offener Standard agentskills.io), damit Abläufe eines Projekts ohne Minimap ausführbar sind. Marker, Diff und Zustände halten die Zurückhaltung aus ADR 0028: Die Ordner sind klein, benannt, sichtbar und lassen sich zurücknehmen. Ohne Rechte und Code bleibt ein geklontes Repository ein Text, den der Agent liest; Rechte gibt der Nutzer weiter in seinem Werkzeug.

**Verworfen.**

- **Neutraler Ort zum Kopieren** (`docs/workflows/<id>/SKILL.md`): Kein Agent findet ihn, und der Gleichlauf geht verloren.
- **Nur `.agents/skills/`:** Claude Code liest den Ordner nicht.
- **Symlink zwischen beiden Orten:** bricht unter Windows ohne `core.symlinks`.
- **Automatisch aktualisieren nach einer Veröffentlichung:** ändert Projektdateien ohne Klick.
- **Liste der Skills in `AGENTS.md`:** eine weitere Datei, die mitlaufen müsste.

**Folgen.**

- ADR 0028, Abschnitt „Was unberührt bleibt“, bekommt einen Nachtrag mit Verweis hierher; `PRODUCT.md` nennt die Ausnahme in der Zusage (workflows/35).
- Jeder weitere Skill-Ort eines Werkzeugs (etwa `.github/skills/`) bekommt ein eigenes Ticket nach diesem Muster.
- Die Sperrliste der Erweiterungs-API gilt weiter: Erweiterungen schreiben keine Skill-Ordner; das ist ein Weg des Kerns.
