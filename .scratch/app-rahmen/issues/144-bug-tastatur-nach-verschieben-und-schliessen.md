# 144: Bug: Nach dem Ziehen oder Schließen eines Feldes hat das aktive Terminal keine Tastatur

**What to build:** Nach dem Ziehen eines Feldes an der Kopfzeile oder nach ✕ an einem anderen Feld liegt der Fokus auf `body`, obwohl eine Session als aktives Feld hervorgehoben ist; was man tippt, geht verloren, bis man ins Feld klickt.

**Type:** bug

**Status:** needs-triage

## Was passiert

Das Terminal nimmt die Tastatur nur, wenn sich eine der Quellen in `src/renderer/src/composables/use-session-terminal-focus.ts` ändert, etwa das aktive Feld.

- **Ziehen:** Der Griff auf die Kopfzeile nimmt dem Terminal den Fokus. Das gezogene Feld war und bleibt aktiv, also ändert sich keine Quelle. `onDragend` in `use-pane-handle.ts` gibt den Fokus nur im vergrößerten Feld zurück.
- **✕ an einem anderen Feld:** Der Klick setzt den Fokus auf ✕, wählt das Feld aber nicht (`data-closes-pane` in `LayoutPane.vue`). Mit dem Feld verschwindet ✕, das aktive Feld bleibt dasselbe, keine Quelle ändert sich.
- **„Neues Terminal“ über „Daneben öffnen“:** Das neue Feld ist als aktiv hervorgehoben, der Fokus liegt auf `body`, der erste Befehl geht verloren. Die Ursache ist noch nicht gesucht.

## Was passieren sollte

Das aktive Terminal bekommt die Tastatur wie nach dem Teilen. Halten ein Dialog, die Suche oder ein Overlay sie, bleibt sie dort (`focusStep`).

## Schritte zum Nachstellen

1. Zwei Sessions nebeneinander öffnen, in die rechte klicken und tippen.
2. Die rechte an ihrer Kopfzeile auf die linke Seite ziehen und tippen: Nichts kommt an.
3. ✕ am Feld der anderen Session klicken und tippen: Nichts kommt an.
4. ⋯ „Session oder Terminal daneben öffnen“, „Neues Terminal“, „Rechts“ und tippen: Nichts kommt an.

## Abnahmekriterien

- [ ] Tests stellen Ziehen und ✕ am nicht aktiven Feld nach: vor der Änderung rot, danach nimmt das aktive Terminal den Fokus.
  - Prüfung: standard · Ausgabe vor und nach der Änderung im Kommentar · manual
- [ ] Ebenso nach ✕ am aktiven Feld: Das Feld, das danach aktiv ist, hat die Tastatur.
  - Prüfung: standard · Komponententest und Blick in die App · manual
- [ ] Fragt ✕ vorher („Abbrechen“ bei ungespeicherter Datei), springt der Fokus nicht ins Terminal eines anderen Feldes.
  - Prüfung: standard · Komponententest · manual
- [ ] Eine Shell als aktives Feld verhält sich gleich.
  - Prüfung: standard · Komponententest · manual
- [ ] Nach „Neues Terminal“ über „Daneben öffnen“ hat die neue Shell die Tastatur, der erste Befehl kommt an.
  - Prüfung: standard · Test vor der Änderung rot, danach grün; Ausgabe im Kommentar · manual
- [ ] In der App zeigen die Schritte den Fehler nicht mehr; getippt wird nur in eine eigene Testsession.
  - Prüfung: standard · Zeichen kommt an, Weg im Kommentar · manual

## Comments

- 2026-12-25, aus der Freigabeprüfung des App-Rahmens (REL-69, P2, hält nicht auf). Sie sah `body` nach beiden Wegen in der App, auf `9b82e546e` und auf `f7e1724df`; also älter als der Umbau.
- 2026-12-25, am Code bestätigt auf `68c54c1da`; ein Wegwerf-Komponententest mit zwei Terminals zeigt nach dem Verschieben und nach ✕ am nicht aktiven Feld keinen Aufruf von `focus()`. Nach ✕ am aktiven Feld ruft das Nachbarterminal `focus()` dort auf; ob das in der App genügt, ist offen, der Befund nennt das Feld nicht. Nicht geprüft: Shell und die App selbst.
- Verwandt, eigener Fall: terminal/83 (Fokus springt nach „Umbenennen“ in die andere Session).
- 2026-12-25, dritter Fall und Kriterium ergänzt (REL-86, P2, Nachprüfung der Release-Sitzung): „Neues Terminal“ über „Daneben öffnen“, in der App gesehen auf `68afc9ecd` und ebenso auf `bd8fa8bdc`. Hier weder nachgestellt noch am Code bestätigt.
- Verwandt: terminal/82 (Tastatur nach „Umbenennen“ einer Shell).
