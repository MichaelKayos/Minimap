# 21: Tests für die Lücken

**What to build:** Die Stellen mit der meisten Logik und den wenigsten Tests sind abgedeckt, und E2E prüft die Zustände, die in dieser Review von Hand gefunden wurden. Befunde Q8, Q10. Tests, die zu einem anderen Ticket gehören, entstehen dort. Hier kommt, was übrig bleibt.

1. **Unit-Tests**, in dieser Reihenfolge:
   - `src/renderer/src/stores/terminals.ts`: Aufbau je Session, Rang beim Anhängen, Beenden und Fortsetzen.
   - `src/main/terminals.ts`: Besitz, Schreiben und Größe von einem fremden Fenster, Ende.
   - `src/main/ipc/routes/terminal.ts`: die Kette der Entscheidungen beim Anhängen.
   - `src/main/resume.ts`.
   - `src/main/language.ts` und `json-file.ts`: Sprache merken und wieder lesen (offenes Kriterium in `i18n/01`).
   - `src/main/explorer/entries.ts` und `src/main/folders.ts`: Pfade außerhalb, `..`, Laufwerk wechseln, UNC, Verknüpfung nach außen. Direkt, nicht über die Vorschau.
   - `src/main/windows.ts`: Navigation und neue Fenster abgelehnt.
   - `src/renderer/src/fuzzy.ts`.
2. **E2E**, was fehlt: wartende Kachel, Sprache bleibt nach Neustart, Start mit `MINIMAP_LANGUAGE=en`, weniger Bewegung (`prefers-reduced-motion`: kein Überblenden, kein drehender Kreis), fehlendes mitgeliefertes ConPTY.
3. **Der zeitweise rote Fall** „beendet eine Session über … auf der Kachel“: Ursache finden und beheben. Kein Wiederholen als Lösung.
4. **Übersprungene Tests sichtbar:** `npm run check` nennt am Ende die Zahl der übersprungenen Tests und warum (Plattform, Rechte für Verknüpfungen).
5. **Fake näher am Echten:** Der nachgebaute `attach` im E2E kann synchronisierte Ausgabe (`ESC[?2026h/l`), neu zeichnen nach Größenänderung und die Platzhalter-Zeilen aus Ticket 04. Als Schalter, damit bestehende Fälle bleiben.

**Blocked by:** 05, 06

**Status:** ready-for-agent

- [ ] Für jede der acht Stellen gibt es Tests, Zahl der Tests vorher und nachher unter „Comments“
- [ ] Die fünf E2E-Fälle sind da und grün
- [ ] Der zeitweise rote Fall: Ursache unter „Comments“, zwanzig Läufe hintereinander grün
- [ ] `npm run check` nennt die übersprungenen Tests
- [ ] E2E dreimal hintereinander grün
- [ ] Offene Kriterien in `i18n/01` und `windows-terminal/06` (weniger Bewegung, vorhandene Session öffnen), die damit belegt sind, sind dort abgehakt

## Comments

