# 50: „Daneben“ bietet „Neue Session“ und „Neues Terminal“

**What to build:** Das Fenster „Session daneben öffnen“ (Knopf „Daneben“ in der Kopfzeile eines Feldes, `SessionPicker.vue`) zeigt vor den Sessions immer zwei Karten „Neue Session“ und „Neues Terminal“. Wer eine davon wählt und dann eine Seite (Links, Rechts, Oben, Unten), startet eine neue Session bzw. öffnet eine neue Shell in einem neuen Feld an dieser Seite des Feldes, von dem aus „Daneben“ geöffnet wurde.

**Type:** task

**Blocked by:** 42, 35

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 23 (dazu 21, 22). Wunsch des Nutzers vom 10. Dezember 2026, mit Bildschirmfoto des Fensters.

## Abnahmekriterien

- [ ] Im Fenster „Session daneben öffnen“ stehen als erste zwei Karten immer „Neue Session“ und „Neues Terminal“, vor allen Sessions, auch wenn es keine Session gibt (dann ohne den Text „Keine Session verfügbar.“ als einzigen Inhalt).
- [ ] Eine der beiden Karten wählen und dann eine Seite (Knopf oder Pfeiltaste) öffnet an dieser Seite des Ausgangsfeldes ein neues Feld, das aktiv wird: „Neue Session“ startet dort eine Session wie der Knopf „Neue Session“ der Karte im Raster (gleicher Start, gleiche Sperre ohne Claude Code), „Neues Terminal“ öffnet dort eine Shell wie „Neues Terminal“ (geht auch ohne Claude Code).
- [ ] Ohne Claude Code ist die Karte „Neue Session“ gesperrt wie der Knopf in der Karte im Raster; „Neues Terminal“ bleibt an.
- [ ] Ziehen einer der beiden Karten an einen Rand verhält sich wie Wählen und Seite, sofern Sessions sich dort ziehen lassen.
- [ ] Die beiden Karten sind als neu erkennbar (Zeichen für Session bzw. Terminal), ohne erklärende Sätze; Texte auf Deutsch und Englisch.
- [ ] Der Modus für ein leeres Feld („Session für das leere Feld“) bleibt, wie er ist: Das leere Feld bietet „Neue Session“ und „Neues Terminal“ schon selbst.
- [ ] Tests für Auswahl, Seite, Sperre ohne Claude Code und das Öffnen beider Arten an jeder Seite; ein E2E-Fall.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-10, angelegt aus dem Wunsch des Nutzers (Bildschirmfoto „Open a session beside“).
