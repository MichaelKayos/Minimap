---
stage: verify
---

# 07: Whiteboards kopieren und verschieben

**What to build:** Ein Whiteboard im Kachelmenü von „Persönlich“ nach „Projekt“ oder umgekehrt übertragen und dabei Zielname und Gruppe wählen.

**Type:** task

**Blocked by:** 04, 06, whiteboard-canvas/02

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 7, 8, 15, 16.

## Abnahmekriterien

- [x] Beide Richtungen zeigen Ausgangsbereich, Zielbereich und die Gruppen des Ziels. Verschieben macht das Entfernen am Ursprung vor Bestätigung sichtbar.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTransfer.test.ts` › „führt aus Persönlich ins Projekt mit den Gruppen des Projekts“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTransfer.test.ts` › „nennt vor der Bestätigung das Entfernen am Ursprung“ · 82c2cbaa8
- [x] Eine Kopie ist unabhängig bearbeitbar. Die Quelle bleibt mit ihrer Priorisierung erhalten.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „legt eine unabhängige Kopie im Profil an“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „lässt die Quelle gleich, wenn die Kopie danach bearbeitet wird“ · 82c2cbaa8
- [x] Abbruch und Namenskonflikte überschreiben oder entfernen nichts. Ein neuer Name kann im selben Dialog eingegeben werden.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „weist einen vergebenen Namen ab und überschreibt nichts“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTransfer.test.ts` › „sperrt einen im Ziel vergebenen Namen“ · 82c2cbaa8
- [x] Verschieben entfernt die Quelle erst nach erfolgreichem Schreiben und Prüfen des Ziels. Bei fehlgeschlagenem Entfernen sind beide Stände auffindbar.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „entfernt die Quelle nicht, wenn das Ziel beim Zurücklesen abweicht“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „lässt beide Stände stehen, wenn sich die Quelle nicht entfernen lässt“ · 82c2cbaa8
- [x] Externe Änderungen, offene Entwürfe und relative Dateiverweise sind vor Übertragung geprüft. Referenzierte private Dateien gelangen nicht automatisch ins Projekt.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „schreibt nichts, wenn sich die Quelle seit der Vorschau geändert hat“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTransfer.test.ts` › „sperrt bei einem ungeschriebenen Entwurf“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTransfer.test.ts` › „sperrt auch, was erst bei offenem Dialog gezeichnet wurde“ · 82c2cbaa8
- [x] Im Ziel gültige relative Bezüge erhalten und auf dieselbe Quelle umrechnen. Sonst vor Bestätigung in der Vorschau einen neutralen Platzhalter zeigen. Keine privaten Pfade, Dateien, Chats oder Freigaben übertragen. Das Ziel öffnet ohne Pin.
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-origin.test.ts` › „zeigt über Persönlich in einem anderen Projekt einen Platzhalter, im eigenen bleibt der Bezug“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „macht einen Verweis auf eine vorhandene Unterhaltung der Inbox zum Platzhalter“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-transfer.test.ts` › „das Ziel ist nicht angeheftet“ · 82c2cbaa8

## Comments

[Projekt nach Persönlich](../prototype/bibliothek/clickdummy.html#copy) · [Persönlich nach Projekt](../prototype/bibliothek/clickdummy.html#personal&move)

15.12.2026 · Übergabe an den Autopilot. Übertragung mit Zielprüfung und Konfliktschutz.

18.12.2026 · Gebaut in Welle 6 des Umsetzungslaufs (`feature/whiteboards`), Commits d2c8e78fe,f13b42266,b791d486b. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Grenzen: Persönliche Boards merken sich ihr Projekt am Ordner. In einem anderen Worktree oder nach dem Verschieben des Ordners werden Verweise zu Platzhaltern. Von Hand prüfen: Ein Board kopieren und verschieben, in beide Richtungen.
