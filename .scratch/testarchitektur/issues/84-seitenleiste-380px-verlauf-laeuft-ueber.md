---
stage: verify
---

# 84: Bei 380 px läuft der Verlauf der Seitenleiste um 4 px über

**What to build:** In allen sechs Fällen von `tests/web/native-sidebar.web.mjs` bei 380 px ist `.column.transcript` 354 px breit bei 350 px Platz, die Breitenprüfung meldet waagerechten Überlauf.

**Type:** bug

**Status:** needs-triage

## Was passiert

In allen sechs Fällen von `tests/web/native-sidebar.web.mjs` bei 380 px ist `.column.transcript` 354 px breit bei 350 px Platz, die Breitenprüfung meldet waagerechten Überlauf.

Nachtlauf vom 2026-12-19 (GitHub-Issue [#254](https://github.com/MichaelKayos/Minimap/issues/254), Duplikate #255–#259 geschlossen):

- [Flake-Lauf 50462009922](https://github.com/MichaelKayos/Minimap/actions/runs/50462009922), Gruppe web unter Windows und macOS (chromium und webkit), 5 von 5: `expect(overflow).toEqual([])` erhält `[["column transcript", 354, 350]]` (`checkWidth`, `native-sidebar.web.mjs:22`).
- Betroffen: „Claude zeigt die Änderung …“, „Dateibezug ausdrücklich einreihen …“, „eine Rückfrage beantworten …“, „langer Befehl und Freigabe über die Tastatur · Ablehnen“ und „· Einmal erlauben“, „laufende Arbeit lenken …“.
- Verdacht: ein Element im Verlauf mit fester Mindestbreite oder Rand aus der jüngsten Arbeit an der Seitenleiste (Composer mit Seitenkontext).

## Was passieren sollte

Bei 380 px passt der Verlauf in seine Spalte, ohne waagerecht zu scrollen.

## Abnahmekriterien

- [x] Ein Test zeigt den Überlauf bei 380 px und läuft nach der Änderung grün.
  - Prüfung: standard · `native-sidebar.web.mjs` oder Komponententest · manual
- [x] `native-sidebar.web.mjs` läuft unter chromium und webkit grün.
  - Prüfung: standard · Ausgabe unter `## Comments` · manual
- [x] Die Seitenleiste bei 380 px ist in der echten App angesehen (`npm run live`).
  - Prüfung: standard · Bildschirmfoto unter `## Comments` · manual

## Comments

- 2026-12-19: Ursache: `.tools` unter jeder Nachricht hatte `margin-inline: -4px` (seit `1133b2146`); nach rechts gezogen ragte die Leiste 4 px aus `.transcript`. Jetzt nur noch `margin-inline-start: -4px`, bei Nutzernachrichten (rechtsbündig) keiner. In der Seitenleiste bei 380 px: `.transcript` 350/350 statt 354/350. Lokal alle sechs Fälle von `native-sidebar.web.mjs` grün (chromium; ein Fall lud beim ersten Lauf unter Last nicht und lief allein grün). WebKit und `npm run live` stehen aus.
- 2026-12-20: CI grün in [PR #264, Lauf 50518762872](https://github.com/MichaelKayos/Minimap/actions/runs/50518762872). WebKit lokal unter Windows: alle sechs Fälle von `native-sidebar.web.mjs` grün. Offen bleibt der Blick in der echten App: `npm run live` liest das echte `~/.claude`, und ein Verlauf in der Seitenleiste braucht eine native Session mit Nachrichten; das nicht ohne Rückfrage. Darum bleibt das Ticket in seiner Spalte.
- 2026-12-20: In der CI grün: „Rauchtest im Browser (macOS)“ (Chromium und WebKit) im Lauf von Hand auf `main` mit `systeme: alle`, [Lauf 50564005922](https://github.com/MichaelKayos/Minimap/actions/runs/50564005922).
- 2026-12-20: In der echten App angesehen (`npm run live`, frisches Profil, leerer Testordner, eine native Session nur lesend mit einer Frage und Antwort; danach beendet). Rechte Seitenleiste über `--right-sidebar-width` auf 380 px: `.transcript` 349/349 (scrollWidth/clientWidth), kein Element ragt rechts aus dem Verlauf, `.tools` schließt bündig ab. Bild: [84-seitenleiste-380.png](assets/84-seitenleiste-380.png).
- 2026-12-19, Ticket: `testarchitektur/84` (auch für #255–#259). ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/254#issuecomment-7869231776))
