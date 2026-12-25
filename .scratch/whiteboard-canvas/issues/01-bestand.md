---
stage: verify
---

# 01: Bestehende Canvas öffnen

**What to build:** Canvas-Dateien der Umgebung über die Bibliothek im bestehenden Editor öffnen.

**Type:** task

**Blocked by:** whiteboards/02, whiteboards/06

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 1–3, 35.

## Abnahmekriterien

- [x] Die gleiche Datei hat über Explorer und Bibliothek denselben Bearbeitungsstand.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.shared.test.ts` › „zeigt eine Änderung aus dem Explorer sofort im Board und schreibt sie einmal“ · 82c2cbaa8
- [x] Externe Änderungen, unbekannte Felder und ungespeicherte Eingaben bleiben durch die bestehenden Schutzmechanismen abgesichert.
  - Beleg: test · `unit/renderer/src/composables/use-canvas-document.test.ts` › „führt bei Konflikt zusammen und speichert erneut“ · 82c2cbaa8
  - Beleg: test · `unit/shared/canvas/drawing-roundtrip.test.ts` › „behält beim Zeichnen, Radieren und Ändern fremde Felder“ · 82c2cbaa8
- [x] Bei einem Wechsel zwischen Explorer und Bibliothek bleibt ein ungespeicherter Testentwurf erhalten. Bei einem Konflikt schreibt keiner der Einstiege ungeprüft über die geänderte Datei.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.shared.test.ts` › „behält einen nicht geschriebenen Stand beim Wechsel vom Explorer in die Bibliothek“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.shared.test.ts` › „schreibt im Konflikt nicht über die geänderte Datei“ · 82c2cbaa8

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Gemeinsamer Dokumentzustand für beide Einstiege.

17.12.2026 · Gebaut in Welle 2 des Umsetzungslaufs (`feature/whiteboards`), Commits f3c1960c9,746d9c59b,1f8b5535d,f2f1dfac7,30b7e5bfc. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Von Hand prüfen: Dasselbe Board im Explorer und in der Bibliothek öffnen und ändern.
