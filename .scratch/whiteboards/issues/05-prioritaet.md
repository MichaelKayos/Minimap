---
stage: verify
---

# 05: Anheften und manuell sortieren

**What to build:** Boards je Gruppe und in der Gesamtansicht unabhängig innerhalb der angehefteten und übrigen Kacheln umordnen.

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 3, 5, 9, 12, 14.

## Abnahmekriterien

- [x] Der sichtbare Pin auf der Kachel heftet ein Board mit einem Klick an oder löst es wieder. Auswahlzustand und zugänglicher Name ändern sich. Seitenleiste und Übersicht zeigen dieselbe Priorisierung der aktuellen Ansicht.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardPriority.test.ts` › „heftet mit einem Klick an und löst wieder; Zustand, Name und Seitenleiste folgen“ · 82c2cbaa8
- [x] Anheften und Sortieren ändern ausschließlich das lokale Profil. Ein zweites Profil und der Git-Arbeitsbaum bleiben unverändert.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/views.test.ts` › „ändert nur das eigene Profil: Arbeitsbaum und zweites Profil bleiben unverändert“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „schreibt Anheftung und Reihenfolge nur ins eigene Profil“ · 82c2cbaa8
- [x] Anheften, Loslösen und Umordnen ändern nur die aktuelle Ansicht. Der Wechsel zwischen Gruppe und „Alle Whiteboards“ erhält beide Zustände.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardPriority.test.ts` › „wirkt nur in der gezeigten Ansicht; der Wechsel erhält beide Zustände“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/views.test.ts` › „hält die Ansichten je Umgebung und Ansicht getrennt“ · 82c2cbaa8
- [x] Ziehen und Tastaturaktionen erlauben dieselbe Reihenfolge.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardPriority.test.ts` › „im Kachelmenü führen zur selben Reihenfolge“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/whiteboards/priority.node.test.ts` › „führt mit moved zum selben Ergebnis wie das Ziehen“ · 82c2cbaa8
- [x] Loslösen, Filtern und erneutes Öffnen verlieren keine Boards oder gespeicherte Ordnung.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardPriority.test.ts` › „verliert beim Filtern keine Ordnung der ausgeblendeten Boards“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/whiteboards/priority.node.test.ts` › „heftet an und löst wieder, ohne die Reihenfolge zu verlieren“ · 82c2cbaa8
- [x] Beim Gruppenwechsel startet das Board in der Zielgruppe ohne Pin. Anheftungen im Gesamtbestand bleiben erhalten.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/views.test.ts` › „startet in der Zielgruppe ohne Pin“ · 82c2cbaa8

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Lokale Reihenfolge und Pins je Ansicht.

18.12.2026 · Gebaut in Welle 5 des Umsetzungslaufs (`feature/whiteboards`), Commits b02bde2a3,d7db25541,456d8a501,32ae3a485. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Grenzen: Schnelles Zeichnen auf dem Pfad eines gelöschten Boards übernimmt dessen Gruppe und Anheftung. Von Hand prüfen: Boards mit der Maus und über das Kachelmenü umordnen.
