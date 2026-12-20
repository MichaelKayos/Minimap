# Eigene Agenten-Dateien für die Agenten von Minimap

Beschlossen im Grilling vom 20. Dezember 2026 (G1 bis G15 der [Spec](../../.scratch/agents-actors-and-personas/specs/agenten-nach-aussen.md). Die Nummern bis 0040 sind auf anderen Zweigen vergeben. Ergänzt [ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md) nach dem Muster von ADR 0035 (Workflows als Skills, Zweig `claude/workflows-als-skills-6e7bc2`).

**Ausgangslage.** Die Agenten von Minimap stehen als Profile in `.minimap/agents/<id>.md`. Agenten-Werkzeuge außerhalb der App kennen sie nicht. Jedes Werkzeug liest eigene Agenten-Dateien: Claude Code `.claude/agents/`, Codex `.codex/agents/` (TOML), Gemini CLI `.gemini/agents/`; VS Code/Copilot und Cursor lesen auch `.claude/agents/`. Einen gemeinsamen Ort gibt es nicht ([Recherche](../../.scratch/agents-actors-and-personas/research/agenten-nach-aussen/agenten-dateien.md)).

**Entscheidung.**

- **Eine Quelle.** Das Profil unter `.minimap/agents/` bleibt die einzige Quelle. Die Dateien für die Werkzeuge sind daraus erzeugte Kopien, keine Symlinks.
- **Nur eigene Dateien.** Minimap schreibt `.claude/agents/minimap-<id>.md`, `.codex/agents/minimap-<id>.toml` und `.gemini/agents/minimap-<id>.md` nur für Agenten, die es selbst aus einem Profil erzeugt. Eine Datei gehört Minimap nur mit dem Marker (Kommentar am Anfang des Texts mit `minimap-agent`, Fassung und Prüfsumme; G7); alle anderen bleiben Byte für Byte, wie sie sind.
- **Nur auf Klick, mit Diff.** „Für Agenten-Werkzeuge speichern …“, „Aktualisieren …“ und „Entfernen …“ zeigen zuerst den Unterschied. Nichts geschieht beim Öffnen, beim Start oder beim Speichern eines Profils.
- **Zustände als Wort, je Ziel:** *nicht eingerichtet*, *aktuell*, *veraltet* (das Profil änderte sich), *abweichend* (die Datei wurde von Hand geändert; Diff und Rückfrage), *verwaist* (das Profil fehlt), *fremd* (Datei ohne Marker). Nie still überschreiben, nie mit dem Profil löschen.
- **Keine weiteren Rechte.** Die Kopie trägt nie `permissionMode`, `hooks`, `mcpServers`, `skills` oder Befehle. Ein Profil `read-only` schränkt die Werkzeuge ein, wo das Format es kann (Claude Code `tools`, Gemini `tools`, Cursor `readonly`); `edit` und `full` lassen das Feld weg, es gelten die Rechte, die der Nutzer im Werkzeug eingestellt hat. Ein Modell steht nur in der Kopie für den Anbieter des Profils.
- **Nur im Projekt.** Nie in Ordnern unter `~`; die Kopien gehören ins Repository, `.gitignore` bleibt unberührt.
- **Wieder entfernbar.** „Entfernen …“ löscht nur Dateien mit dem Marker; leere Ordner bleiben.

**Warum.** Wer das Repository klont, bekommt die Agenten des Projekts in seinem Werkzeug, ohne Minimap. Marker, Diff und Zustände halten die Zurückhaltung aus ADR 0028; ohne Rechte bleibt die Kopie Text, den das Werkzeug liest.

**Verworfen.**

- **Werkzeuge lesen `.minimap/agents/` selbst:** keines tut das, und das Format kennt Felder, die sie nicht verstehen.
- **Nur `.claude/agents/`:** Codex und Gemini lesen den Ordner nicht.
- **Symlinks:** brechen unter Windows ohne `core.symlinks`, und die Formate unterscheiden sich.
- **Zurücklesen von Änderungen in den Kopien:** zwei Quellen; eine Änderung von Hand zeigt *abweichend*.

**Folgen.** ADR 0028 bekommt einen Nachtrag, `PRODUCT.md` nennt die Ausnahme in der Zusage. Jedes weitere Werkzeug (`.github/agents/`, `.cursor/agents/`) bekommt ein eigenes Ticket nach diesem Muster.
