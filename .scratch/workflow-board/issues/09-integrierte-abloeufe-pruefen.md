---
sessions: ["8f15c6aa-0efb-4d2b-9a6e-db7879ed9d70"]
stage: build
---

# 09: Workflow-Board in Minimap abnehmen

**Früher:** `ai-workflow/09`

**What to build:** Die integrierten Abläufe mit kopierten Tracker-Dateien und eigenen Test-Sessions prüfen. Die bestehende [Electron-Prüfdoku](../../../docs/electron-testing.md) beschreibt die Testumgebung. Ergebnisse und offene Punkte gehören in dieses Ticket.

**Blocked by:** 05, 06, 07, 08

**Status:** ready-for-human — manuelle Prüfung auf Windows und macOS

## Abnahmekriterien

- [x] Der automatisierte Ablauf umfasst Import alter Tickets, Feature-Anlage, Dateireferenz, Session-Start und Rücksprung. Die Zuordnungen bleiben nach dem Wiederöffnen erhalten.
- [x] Pfadwechsel, parallele Dateiänderung, Schreibfehler und fehlgeschlagener Session-Start werden geprüft.
- [ ] Auf Windows und macOS sind Explorer-Drop, Tastaturbedienung, schmale Fenster und das bestehende Session-Raster manuell geprüft. Ausstehende Prüfungen bleiben offen und sind unter **Comments** benannt.

## Comments

- Automatisiert (Linux, Stufe `fake`): Der E2E-Block `Workflow-Board (workflow-board/09)` in `tests/e2e/minimap.e2e.mjs` umfasst Import alter Tickets ohne Frontmatter, Spalte, Kriterien, Schließen, Explorer-Drop, Dateiauswahl per Tastatur, fehlende und äußere Referenzen, parallele Änderung, Schreibfehler, Feature- und Ticket-Anlage samt Namenskollision, Session-Start mit Abbruch, abgelehntem Start, gescheiterter und wiederholter Verknüpfung, Rücksprung Session ↔ Ticket sowie Basisordner-Wechsel und Wiederöffnen. Er lief mehrmals hintereinander grün.
- Schreibfehler und gescheiterte Verknüpfung entstehen per `chmod`. Unter Windows wird dieser Teil übersprungen.
- Der Gesamtlauf der Stufe `fake` hat unter Linux drei Fehler, die es auf `main` genauso gibt: „zeigt das Terminal erst, wenn sein Bild steht …“, „zeigt die Farben aus claude attach …“ (erwartet Menlo) und „protokolliert Fehler der Oberfläche … (Feinschliff 19)“. Danach bricht der Lauf ab.
- Automatisiert (Windows 11, Stufe `fake`, 6. Dezember 2026, Stand `4de2cf6`): Der Block `Workflow-Board (workflow-board/09)` lief einzeln fünfmal. Einmal waren alle vier Fälle grün, viermal scheiterte „liest alte Tickets, schreibt Spalte, Referenz und Kriterien und erkennt parallele Änderungen“ an `minimap.e2e.mjs:821`: Der Hinweis „inzwischen geändert“ kam nicht. Die anderen drei Fälle (Feature- und Ticket-Anlage mit Session und Rücksprung, Archiv und Einstellen, Basisordner und Wiederöffnen) waren in jedem Lauf grün. Der Gesamtlauf der Stufe `fake` ergab 125 grüne Fälle und genau diesen einen Fehler. Die drei Fehler aus dem Linux-Lauf traten unter Windows nicht auf.
- Ursache des Fehlers an Zeile 821: Ein Rennen im Test, kein Datenverlust. Der Test schreibt die Datei von außen und klickt sofort ein Kriterium an. Er erwartet, dass der Dateiwächter die Änderung noch nicht gemeldet hat. Unter Windows meldet er sie meist vorher. Dann kennt das Board schon den neuen Hash, und das Kriterium wird zum neuen Inhalt geschrieben. Der Hauptprozess schreibt nur, wenn die Datei noch den Hash hat, den das Board kennt (`src/main/workflow/write.ts`). Die Änderung von außen bleibt also erhalten. Unter Windows ist der Konfliktweg damit nicht zuverlässig abgedeckt.
- Unter Windows nicht geprüft, weil `chmod` dort nicht greift: Schreibfehler beim Spaltenwechsel, gescheiterte Verknüpfung der Session und **Erneut verknüpfen**. Diese drei Fälle laufen nur unter Linux.
- `npm run check` brach unter Windows bei ESLint ab. Gemeldet wurden nur Dateien in den Worktrees anderer Sessions unter `.claude/worktrees/`. Ohne diese Dateien (`eslint . --ignore-pattern ".claude/**"`) war ESLint sauber. Eine Zusammenfassung des Unit-Test-Laufs lag nicht vor. Die Unit-Tests gelten hier deshalb als nicht geprüft.
- **Offen, manuell unter Windows:** Explorer-Drop einer Datei aus dem Minimap-Explorer in ein Ticket, Tastaturbedienung von Board, Suche, Filter und Dialogen, schmales Fenster um 640 px sowie das bestehende Session-Raster neben dem Board. Die E2E prüfen nur Teile davon, mit nachgebautem Ziehen, und ersetzen die manuelle Prüfung nicht.
- **Offen, manuell unter macOS:** dieselben vier Punkte. Unter macOS lief bisher auch keine E2E-Stufe, siehe `docs/electron-testing.md` im Abschnitt „CI“.
- Kriterium 3 bleibt deshalb offen. Der Status steht auf `ready-for-human`, weil nur noch die manuelle Prüfung fehlt.
- Nachtrag vom selben Tag:
  - Das Rennen an Zeile 821 behebt Ticket 22.
  - Die drei Fehlerfälle laufen jetzt auch unter Windows. `lockTicket` in `tests/e2e/minimap.e2e.mjs` macht dort die Ticket-Datei schreibgeschützt, dann scheitert das Ersetzen. Unter Linux und macOS bleibt der schreibgeschützte Ordner.
  - Geprüft unter Windows: zwei Einzelläufe des Blocks, beide mit allen vier Fällen grün. Den Fehlerfall prüft der Test dabei auch: Es bleibt keine temporäre Datei liegen.
  - Unter Linux lief die geänderte Fassung nicht.
  - ESLint und Vitest übergehen jetzt `.claude/worktrees/`. Danach waren Typprüfung und ESLint sauber. Bei Vitest liefen 1345 Tests grün, einer scheiterte: `src/main/git/branch-watch.test.ts` „endet beim richtigen Stand …“. Er lief danach einzeln dreimal grün, schwankt also unter Last. Mit dieser Änderung hat er nichts zu tun.
  - `npm ls` im Worktree ließ sich nicht prüfen, weil `node_modules` dort nur verlinkt war.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
