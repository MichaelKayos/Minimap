# 34: Shell: Titel aus der Titel-Sequenz

**What to build:** Setzt die Shell oder ein Programm darin einen Titel (OSC 0/2), zeigt die Kachel ihn; sonst heißt sie „Terminal“ plus Ordnername. Darunter steht klein der Startordner.

**Type:** task

**Blocked by:** 29

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidung 11.

## Abnahmekriterien

- [ ] Ohne Titel-Sequenz: „Terminal · <Ordnername>“ / „Terminal · <folder name>“.
- [ ] Mit OSC 0 oder OSC 2: Der gesetzte Titel ersetzt ihn, in Kachel und in der Gruppe „Terminals“ (sobald 32 da ist); ein leerer Titel fällt auf den Standard zurück.
- [ ] Der Startordner steht relativ zur Umgebung unter dem Titel.
- [ ] Sehr lange oder schnell wechselnde Titel lassen die Kachel nicht springen (gekürzt, höchstens ein Wechsel je Bild).
- [ ] Test für die Wahl des Titels.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-09, angelegt aus dem Grilling zur Shell.
