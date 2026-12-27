# 21: „Neue Erweiterung…“ in der Befehlspalette

**What to build:** Der Befehl „Neue Erweiterung…“ steht zusätzlich in der Befehlspalette und öffnet denselben Ablauf wie in den Einstellungen unter „Erweiterungen“; kein neuer Knopf in der Oberfläche.

**Type:** task

**Status:** wontfix — aufgegangen in 32, 2026-12-18

Entschieden am 2026-12-18 in der Fragerunde vor dem Merge von PR #49 (Q5). Umsetzung nach dem Merge.

## Abnahmekriterien

- [ ] „Neue Erweiterung…“ ist in der Befehlspalette zu finden (de und en, Text aus dem Katalog) und startet denselben Ablauf wie der Eintrag in den Einstellungen.
  - Prüfung: standard · Befehl erscheint in der Palette, der Ablauf öffnet sich wie aus den Einstellungen · studio
- [ ] Der Befehl steht im Befehlsregister wie die anderen Befehle; ist die Erweiterungsverwaltung abgeschaltet oder der abgesicherte Modus aktiv, verhält er sich wie der Eintrag in den Einstellungen.
  - Prüfung: standard · Komponenten- oder Unit-Test für Register und abgesicherten Modus · manual

## Comments

2026-12-18: Aufgegangen in [32](32-erweiterungs-entwicklung-als-kern-erweiterung.md); die Kriterien stehen dort. Entscheidung des Nutzers nach dem Review der Pläne.
