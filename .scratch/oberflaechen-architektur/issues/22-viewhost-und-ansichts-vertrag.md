# 22: `ViewHost` und der Ansichts-Vertrag

**What to build:** Eine Region zeigt eine Ansicht nur über Typ-ID und Angaben durch `ViewHost`; Fokus, Esc, Verlauf, Name im Tab und Ansage laufen über den Vertrag.

**Type:** task

**Blocked by:** 21

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 1 · Entscheidungen 5, 17, 49, 89, 101, 106, 109

**Anforderungen:** A8, A9, A11, A21

## Abnahmekriterien

- [ ] `ViewHost` zeigt zu Typ-ID und Angaben die Ansicht aus dem Register und lädt sie erst dann; die Angaben prüft das Schema der Ansicht.
  - Prüfung: standard · Komponententest: Lader läuft erst beim Zeigen; ungültige Angaben zeigen keine Ansicht · test
- [ ] An einer Probe-Ansicht geprüft: Fokus nach dem Zeigen, Esc, Eintrag im Verlauf, Name im Tab, Ansage. Die Ansicht importiert dafür keinen Store des Rahmens.
  - Prüfung: standard · Komponententest je Punkt · test
- [ ] Eine Ansicht darf über `ViewHost` eine andere aufnehmen; sie spricht eine andere nie direkt an, sondern löst einen Befehl aus oder gibt dem Rahmen einen Wunsch (`navigate`).
  - Prüfung: standard · Test: Ansicht in Ansicht; Probe-Ansicht ohne Import einer anderen Ansicht · test
- [ ] Eine geladene Ansicht erscheint in höchstens 100 ms, beim Zeigen und beim Umhängen (Entscheidung 89). Vor dem Umbau ist der heutige Wert gemessen; liegt er darüber, entscheidet der Nutzer, bevor weitergebaut wird.
  - Prüfung: standard · Messung in der echten App mit `npm run live`, vom Auslösen bis zum ersten gezeichneten Bild, zehn Läufe, Median, vorher und nachher auf demselben Rechner, Werte im Kommentar · manual
- [ ] Lädt eine Ansicht zum ersten Mal, zeigt die Region `LoadingNotice`, und der Fokus geht nach dem Laden an die Ansicht.
  - Prüfung: standard · Komponententest mit verzögertem Lader · test
- [ ] Das Budget des Einstiegs hält.
  - Prüfung: standard · `npm run budget` · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, aus dem Review zu 74 (NACHARBEIT-2): Das Terminal nimmt nach einem Dialog dem Knopf ⋯ des Rahmens (`PaneMenu.vue`) über den Klassennamen `.pane-more` den Fokus (`menuToRelease` in `terminal/terminal-focus.ts`, genutzt von Session und Shell). Weil es über das DOM geht, sieht es keine Importliste. Mit dem Ansichts-Vertrag gibt der Rahmen den Fokus selbst an die Ansicht zurück (A8), und die Stelle entfällt.
- 2026-12-25, Kriterium zur Grenze von 100 ms aus Entscheidung 89 nachgetragen (Ticket 13).
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Fokus: Der Rahmen setzt ihn nicht bei leisem Wechsel (`quiet`), bei `activate: false`, wenn die rechte Leiste nur folgt, und nicht, wenn er schon in der Ansicht steht; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test je Fall.
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Die Ladeanzeige erscheint wie heute bei den Seiten erst nach 300 ms (`PAGE_LOADING_DELAY_MS` in `MainPages.vue`); bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test: Lädt eine Ansicht schneller, steht keine Anzeige da.
