---
stage: verify
---

# 16: Rechte Seitenleiste folgt dem aktiven Tab

**What to build:** Die rechte Seitenleiste zeigt die Session des Prototyps im aktiven Tab (Q9).

**Type:** task

**Blocked by:** 08, 09

**Status:** ready-for-agent

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Tabwechsel zeigt die zugehörige Session: Agenten-Session als Chat, Terminal-Session als Terminal (N1).
- [x] Im Studio ist die linke Seitenleiste eingeklappt; bei 1280 px Seite etwa 600, Rückmeldungen 300, Chat 380 px (N6).
- [ ] Eine als Feld offene Terminal-Session wird nicht verschoben; Seitenleiste zeigt Name und „Im Feld öffnen“. Ein Agenten-Chat steht zugleich in Seitenleiste und Feld, mit einem Entwurf je Session (N13).
- [x] Von Hand belegte Seitenleiste bleibt bis zum nächsten Tabwechsel.

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Die Spikes ändern hier kein Kriterium; liegt die rechte Leiste über der Seite, gilt das Einfrieren aus Ticket 09.
- 2026-12-12: gebaut in Welle 2 (Branch feature/design-studio-16, Commits cb4a8363, 60deea94; Merge d3e871dc), Prüfung am Ende. Offen: Agenten-Chat (keine nativen Sessions im Code), Spalte 300 px kommt mit 15.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: deferred (Chat nach PR 34); deferred (Chat nach PR 34).
