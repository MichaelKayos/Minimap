# 01: Vorlagen verwalten

**What to build:** Ein Board als Vorlage sichern, die Vorlage bearbeiten, umbenennen oder entfernen.

**Type:** task

**Blocked by:** whiteboards/03, whiteboard-canvas/02

**Status:** ready-for-agent

Plan: [whiteboard-vorlagen/spec.md](../spec.md), Entscheidungen 1–3, 8.

## Abnahmekriterien

- [ ] „Als Vorlage sichern“ speichert direkt das Layout. Laufende Sessions, persönliche Ausgaben, Freigaben und ausführbare Regeln werden nicht übernommen.
- [ ] Nach einem Git-Abgleich sieht ein zweites Profil die Projektvorlagen. Persönliche Vorlagen bleiben lokal.
- [ ] Änderungen an der Vorlage verändern weder Quelle noch bestehende Boards.
- [ ] Entfernen verlangt Bestätigung und lässt sich abbrechen.
- [ ] Zulässige Verweise bleiben beim Speichern erhalten. Für nicht auflösbare Verweise zeigt die Vorschau neutrale Platzhalter. Private Dateien und Profilpfade bleiben im Ursprung.

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Unabhängige Layouts je Speicherbereich.
