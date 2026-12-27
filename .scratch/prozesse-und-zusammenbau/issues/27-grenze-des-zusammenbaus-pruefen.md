# 27: Den Zusammenbau auf Verdrahtung prüfen

**What to build:** Ein Test unter `tests/lint/` hält fest, dass in `src/main/app/` keine neue Fachlogik entsteht.

**Type:** task

**Herkunft:** [prozesse-und-zusammenbau/04](04-fachlogik-aus-dem-zusammenbau.md)

**Blocked by:** prozesse-und-zusammenbau/16, prozesse-und-zusammenbau/17, prozesse-und-zusammenbau/18, prozesse-und-zusammenbau/19, prozesse-und-zusammenbau/20, prozesse-und-zusammenbau/21, prozesse-und-zusammenbau/22, prozesse-und-zusammenbau/23, prozesse-und-zusammenbau/24, prozesse-und-zusammenbau/25, prozesse-und-zusammenbau/26

**Status:** needs-triage

## Befund

- „Der Zusammenbau verbindet Teile und entscheidet nichts Fachliches“ prüft heute niemand (`docs/architecture.md`, Zielarchitektur, Ebene 3).
- Nach den Tickets 16 bis 26 liegen dort nur Verdrahtung und die eigenen Einstiege. Vorher wäre die Liste der Ausnahmen länger als die Regel.

## Abnahmekriterien

- [ ] Der Test nennt die eigenen Einstiege und `*host-parts.ts` als einzige Dateien, die Adapter oder `node:fs` importieren, und begrenzt die Verzweigungen je Datei; jede Ausnahme hat einen Grund und wird noch gebraucht.
  - Prüfung: standard · Test grün, Gegenprobe mit einer Probedatei rot · npx vitest run --project lint
- [ ] `docs/architecture.md` nennt den Test bei der Regel.
  - Prüfung: standard · Text stimmt mit dem Code überein · manual

## Comments
