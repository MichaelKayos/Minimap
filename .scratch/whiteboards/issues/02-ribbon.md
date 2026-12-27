---
stage: verify
---

# 02: Whiteboards im Ribbon öffnen

**What to build:** Eine eigene Übersicht in die Navigation aus PR 65 einbinden.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 1, 2, 4, 11.

## Abnahmekriterien

- [x] Der aktive Speicherbereich ist auch bei schmalem Fenster und im Editor sichtbar und umschaltbar. Im schmalen Editor genügt dafür die Schublade der Seitenleiste.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsPanel.test.ts` › „im schmalen Fenster trägt der Kopf den Speicherbereich“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsPanel.test.ts` › „ebenso im breiten Fenster mit eingeklappter Seitenleiste“ · 82c2cbaa8
- [x] Ribbon und „Gehe zu“ öffnen dieselbe Übersicht mit Vorschaukacheln und Gruppen in der Seitenleiste.
  - Beleg: test · `unit/renderer/src/frame/whiteboards-area.node.test.ts` › „zeigt dieselbe Übersicht und die Seitenleiste, ohne Kürzel“ · 82c2cbaa8
  - Beleg: test · `e2e/jobs/04-projektdateien-lesen-und-aendern/canvas-bearbeiten.e2e.mjs` › „Ein Board der Bibliothek behält Gruppe und Strich“ · 82c2cbaa8
- [x] Zurück, Vor, Tastatur und schmale Ansicht folgen dem App-Rahmen.
  - Beleg: test · `unit/renderer/src/frame/whiteboards-area.node.test.ts` › „hat eine Übersichtsseite ohne Angaben“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/composables/use-ribbon-areas.test.ts` › „ohne die Schublade zu schließen“ · 82c2cbaa8
- [x] Whiteboards ist neben den bestehenden Ribbon-Bereichen erreichbar. Der Einstieg startet im Projekt. Die leere Übersicht funktioniert bereits ohne Index. Die Kacheldaten folgen in 03.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsPanel.test.ts` › „startet im Projekt; beide Speicherbereiche als Segmente“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsPanel.test.ts` › „zeigt Überschrift und Leerzustand, ohne Index“ · 82c2cbaa8

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Ribbon, Bereichswahl und Navigation mit leerer Übersicht.

17.12.2026 · Gebaut in Welle 1 des Umsetzungslaufs (`feature/whiteboards`), Commits 31a6241b3. Prüfung am Ende.

25.12.2026 · Kriterium 1: Im schmalen Editor genügt der Umschalter in der Schublade (Entscheidung des Nutzers).

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Von Hand prüfen: Bereich im schmalen und breiten Fenster öffnen, Speicherbereich wechseln.
