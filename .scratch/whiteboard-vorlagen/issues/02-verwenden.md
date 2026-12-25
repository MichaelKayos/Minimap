---
stage: verify
---

# 02: Mit einer Vorlage beginnen

**What to build:** Beim Erstellen zwischen leerer Canvas und einer Vorschau aus der Vorlagenbibliothek wählen.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [whiteboard-vorlagen/spec.md](../spec.md), Entscheidungen 1, 3, 4, 8.

## Abnahmekriterien

- [x] Eine statische Vorlage zeigt nur Name, Ziel, Gruppe, Vorlage und Vorschau. „Erstellen“ öffnet das Board unmittelbar.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „zeigt nur Name, Gruppe, Vorlage und die Vorschau der Kopie“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „erstellt die Kopie in der Gruppe und öffnet sie unmittelbar“ · 82c2cbaa8
- [x] Beim Erstellen aus einer Vorlage entstehen weder Rollen noch Tickets oder Sessions.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-template-use.test.ts` › „startet aus einer Arbeitsvorlage nichts“ · 82c2cbaa8
- [x] Die Kopie hat einen eigenen Namen und lässt sich unabhängig bearbeiten.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-template-use.test.ts` › „legt eine unabhängige Kopie unter eigenem Namen an“ · 82c2cbaa8
- [x] Fehlende Vorlagen führen zu einer neuen Auswahl ohne Datenverlust.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „eine fehlende Vorlage führt zurück zur Auswahl“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „verschwindet die Vorlage vor dem Erstellen“ · 82c2cbaa8
- [x] Ohne mitgelieferte oder eigene Vorlagen funktioniert die leere Erstellung. Die Erstellung prüft die Bezüge am Ziel erneut und zeigt vor dem Ersetzen eine Vorschau.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „wartet mit Knopf und Enter, bis die Vorschau“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-template-use.test.ts` › „prüft die Bezüge am Ziel erneut“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „ohne Vorlagen bleibt nur die leere Canvas“ · 82c2cbaa8

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Statische Kopie ohne Ausführung.

18.12.2026 · Gebaut in Welle 6 des Umsetzungslaufs (`feature/whiteboards`), Commits 593478fc1,568a89e27,ae618b330. Prüfung am Ende.

25.12.2026 · Kriterium 1 nennt jetzt auch „Ziel“, das `whiteboard-canvas/02` im Dialog verlangt (Entscheidung des Nutzers).

25.12.2026 · Der Teil „Arbeitsvorlage“ des zweiten Kriteriums steht jetzt in [04](04-arbeitsvorlage.md), das sie anwendet (Entscheidung des Nutzers).

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Von Hand prüfen: Ein Board aus einer Vorlage erstellen.
