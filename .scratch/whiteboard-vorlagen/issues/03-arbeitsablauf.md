# 03: Arbeitsablauf an einer Vorlage einrichten

**What to build:** Über das Vorlagenmenü einen optionalen Arbeitsablauf ergänzen, bearbeiten oder unabhängig vom Layout entfernen.

**Type:** task

**Blocked by:** 01, whiteboard-canvas/17

**Status:** ready-for-agent

Plan: [whiteboard-vorlagen/spec.md](../spec.md), Entscheidungen 2, 4, 9.

## Abnahmekriterien

- [ ] Der normale Speicherdialog bleibt unverändert. Nur das Vorlagenmenü öffnet den Ablaufeditor.
- [ ] Rollen lassen sich einzeln aufklappen, hinzufügen und entfernen. Anbieter, Aufgabe, Übergabemodus und Voraussetzung bleiben je Schritt bearbeitbar.
- [ ] Platzhalter für Thema und Boardname sind in Aufgaben und Inhalten nutzbar. Fehlende Werte werden vor dem Anwenden angezeigt.
- [ ] Projektvorlagen können Ziele für Epic, Feature und Tickets vorbereiten. Persönliche Vorlagen enthalten keine projektgebundenen Schreibziele.
- [ ] Das Entfernen des Ablaufs erhält das Layout und alle bereits angelegten Boards.
- [ ] „Als Vorlage sichern“ übernimmt keine ausführbaren Regeln des Boards.

## Comments

[Vorlagenbibliothek](../../whiteboards/prototype/bibliothek/clickdummy.html#templates)

15.12.2026 · Übergabe an den Autopilot. Optionale Rollen und Abläufe ohne Berechtigungen.

25.12.2026 · Das Kriterium zu ausführbaren Regeln kommt aus [01](01-verwalten.md) (Entscheidung des Nutzers).
