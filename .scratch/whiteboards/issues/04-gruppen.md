---
stage: verify
---

# 04: Gruppen verwalten

**What to build:** Gruppen und Untergruppen im Baum erstellen, verschieben, umbenennen, Boards zuordnen und Gruppen auflösen.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 5, 6, 9, 13, 14.

## Abnahmekriterien

- [x] Gruppenbaum und Zuordnungen im Projekt sind nach einem Git-Abgleich auch in einem zweiten Profil sichtbar.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-groups.test.ts` › „teilt Gruppenbaum und Zuordnungen über den Projektindex mit einem zweiten Profil“ · 82c2cbaa8
- [x] Untergruppen sind über mehrere Ebenen anlegbar, aufklappbar und am vollständigen Pfad erkennbar.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardGroups.test.ts` › „zeigt Gruppen über mehrere Ebenen, auch leere“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardGroups.test.ts` › „eine Gruppe als Ansicht trägt ihren vollständigen Pfad als Titel“ · 82c2cbaa8
- [x] Beim Verschieben bleiben Untergruppen und ihre Priorisierungen erhalten. Eigene Nachfahren sind als Ziel ausgeschlossen.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/index-groups.test.ts` › „schließt die Gruppe selbst und ihre Nachfahren als Ziel aus“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/views.test.ts` › „behält Anheftung und Reihenfolge, wenn die Gruppe umbenannt und verschoben wird“ · 82c2cbaa8
- [x] Auch leere Gruppen sind in der Seitenleiste erreichbar.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardGroups.test.ts` › „zeigt Gruppen über mehrere Ebenen, auch leere“ · 82c2cbaa8
- [x] Umbenennen erhält die Reihenfolge und Anheftungen der Gruppe. Gruppenwechsel und Auflösen lassen die Priorisierung in „Alle Whiteboards“ unverändert.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/views.test.ts` › „behält Anheftung und Reihenfolge, wenn die Gruppe umbenannt und verschoben wird“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/views.test.ts` › „verwirft beim Auflösen die Ansicht der Gruppe“ · 82c2cbaa8
- [x] Auflösen erhält alle Boards und Dateien.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-groups.test.ts` › „löst eine Gruppe auf, ohne Boards oder Dateien zu verlieren“ · 82c2cbaa8
- [x] Bei Auflösung rücken Kinder zum Elternknoten. Direkt zugeordnete Boards bleiben unter „Ohne Gruppe“ erhalten. Zähler beziehen sich nur auf direkte Zuordnungen.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/index-groups.test.ts` › „löst eine Gruppe auf: Kinder rücken zum Elternknoten“ · 82c2cbaa8
  - Beleg: test · `unit/shared/whiteboards/group-tree.test.ts` › „zählt nur direkt zugeordnete, aktive Boards“ · 82c2cbaa8

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Baum und Zuordnung ohne Änderung an Dateien.

17.12.2026 · Gebaut in Welle 4 des Umsetzungslaufs (`feature/whiteboards`), Commits 07a4bc6b9,52503a24b,8daf44cf4. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Von Hand prüfen: Gruppen verschachteln, umbenennen, verschieben und auflösen.
