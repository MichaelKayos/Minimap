# 12: Warnung bei fehlendem Skill

**What to build:** Beginnt der Prompt einer Vorlage mit `/name` und ist dieser Skill oder Befehl für das Projekt nicht installiert, warnt Minimap, bevor die Session startet. Sonst meldet `claude` nur „Unknown command“, schickt nichts an das Modell und der Text der Vorlage ist verloren (geprüft 2026-12-07, siehe „Skills im Prompt“ in `spec.md`).

**Type:** task

**Blocked by:** 05, 06

**Status:** needs-triage

## Abnahmekriterien

- [ ] Minimap erkennt den Skill am Anfang des Prompts (nach dem Einsetzen der Platzhalter) und prüft, ob `claude` ihn im Ordner der Session findet: Skills und Befehle im Projekt (`.claude/skills/`, `.claude/commands/`), beim Nutzer (`~/.claude/…`), aus aktivierten Plugins (auch per Kurzname, z. B. `/grilling` → `mattpocock-skills:grilling`) und eingebaute Befehle.
- [ ] Fehlt er, zeigt der Auswahldialog an der Vorlage und in der Vorschau einen Hinweis („Skill /name ist hier nicht installiert“). „Session starten“ fragt dann nach: trotzdem starten, ohne den Skill starten (der Rest des Prompts geht als normale Nachricht) oder abbrechen.
- [ ] Der Hauptknopf (Standard-Vorlage ohne Auswahldialog) fragt ebenso nach, statt still zu starten.
- [ ] Im Reiter „Vorlagen“ zeigt die Vorlage denselben Hinweis.
- [ ] Ist nicht festzustellen, ob der Skill da ist (etwa ein unbekannter Ort für Plugins), warnt Minimap nicht.
- [ ] Tests: Erkennen des Skill-Namens, Suche über alle Orte samt Kurzname, Rückfrage beim Start; e2e mit einer Vorlage, deren Skill fehlt.

## Comments

- Entscheidung des Nutzers (2026-12-07): Minimap soll warnen, wenn eine Vorlage einen nicht installierten Skill nennt.
- Offen für die Triage:
  - Wie Minimap die installierten Skills zuverlässig findet. Mögliche Wege sind die Ordner selbst zu lesen oder eine Liste aus `claude` zu holen, falls es eine gibt. Das ist für Plugins und Kurznamen mit 2.1.337 zu prüfen.
  - Ob die Antworten der Rückfrage so passen.
