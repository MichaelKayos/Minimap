# 29: Quizversuche kontrolliert teilen

**What to build:** Übermittle nur den explizit bestätigten Ergebnisumfang eines Versuchs. Prüfe die vollständige Nutzlast und sämtliche alternativen Lesepfade mit einem Fake.

**Type:** task

**Blocked by:** 28, 10

**Status:** needs-triage

Plan: [E2, Q38, Q81](../specs/entscheidungen.md) · [Auftrag 29](../specs/uebergabe.md#auftrag-29) · [MCP und SDK](../specs/vertrag.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Ohne Freigabe verlassen weder Antworten noch Punkte den lokalen Versuch, auch nicht per Live-Modus oder get_state.
- [ ] Ein Test prüft den vollständigen Inhalt für aggregate und selected. Weder Lösungsschlüssel noch nicht gewählte Aufgaben werden mitgesendet.
- [ ] Abbruch und Wiederanlauf erzeugen keine zusätzliche Abgabe. Aus einem Punktestand folgt keine Freigabe.

## Comments
