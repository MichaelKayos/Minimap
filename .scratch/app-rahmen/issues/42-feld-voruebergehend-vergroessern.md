---
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 42: Feld vorübergehend vergrößern

**What to build:** Cmd/Ctrl+Shift+M oder ein Knopf in der Kopfzeile vergrößert das aktive Feld auf den ganzen Hauptbereich; derselbe Weg stellt die Anordnung wieder her.

**Type:** task

**Blocked by:** 38

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitt „Vorübergehendes Vollbild“. Entscheidung 6 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

## Was gebaut wird

1. **Vergrößern:** Kürzel Cmd/Ctrl+Shift+M (Menü „Gehe zu“) und ein Knopf in der Kopfzeile jedes Feldes. Er erscheint nur, wenn es mehr als ein Feld gibt, und hat einen Namen, der den Zustand nennt („Vergrößern“ oder „Anordnung wiederherstellen“).
2. **Zurück:** dasselbe Kürzel, derselbe Knopf oder Esc in einer Datei oder Leseansicht.
3. **Andere Wege heben es auf:** Teilen und Schließen stellen zuerst die Anordnung wieder her. Für Verschieben (40) und den Wechsel zum Nachbarfeld (41) stehen die Kriterien in diesen Tickets.
4. **Nicht gemerkt:** Der Zustand kommt weder in `layouts.json` (43) noch in den Verlauf (44). Zurück zum Raster hebt ihn auf.
5. Die übrigen Felder bleiben, wie sie sind: Terminals bleiben angehängt, Dateien behalten ihre Änderungen.

## Abnahmekriterien

- [ ] Kürzel und Knopf vergrößern das aktive Feld auf den ganzen Hauptbereich und stellen die Anordnung samt Teilerlage wieder her
- [ ] Esc in Datei oder Leseansicht stellt die Anordnung wieder her; im Terminal geht Esc an claude
- [ ] Teilen und Schließen heben das Vergrößern zuerst auf
- [ ] Der Zustand wird nicht gemerkt und erzeugt keinen Eintrag im Verlauf
- [ ] Mit nur einem Feld gibt es keinen Knopf, und das Kürzel tut nichts
- [ ] Terminal im vergrößerten Feld passt seine Größe an, die anderen behalten ihre
- [ ] E2E (`npm run test:e2e`): vergrößern, Esc in einer Datei, Anordnung wieder da
- [ ] `npm run check` grün

## Comments
