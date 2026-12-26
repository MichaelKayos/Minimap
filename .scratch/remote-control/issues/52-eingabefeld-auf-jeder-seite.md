---
stage: verify
---

# 52: Eingabefeld auf jeder Seite, einzeilig bis zum Antippen

**What to build:** Auf jeder Seite steht unten dasselbe Eingabefeld: in Ruhe eine Zeile, beim Antippen größer, links immer ein Knopf für Fotos und Dateien. Von dort beginnt sofort eine neue Session.

**Type:** task

**Blocked by:** 51

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 10, 11, 23, 47, 48, 51 bis 53

**Anforderungen:** A1

## Anlass

Vom Nutzer am 25.12.2026: „Der composer auf der chat seite ist in seinem verhalten vertauscht. Der ein zeilige composer wird on click größer. Wir brauchen links auch immer einen button um fotos, datein, etc. in den kontext legen zu können. Der plus button auf der chatseite oben rechts ist nicht nötig. Generell sollte jede seite den composer unten haben um von der jeweiligen seite sofort eine neue session starten zu können.“

Stand im Code:

- Der Chat (`ComposeDock.vue`) nutzt `folds`: in Ruhe zwei Zeilen mit Auswahl, neben der Tastatur eine. Unter den Sessions (`SessionStart.vue`) gilt `rests`: leer eine Zeile, beim Tippen mit Ort und Auswahl. Gewollt ist überall das Verhalten von `rests`.
- Der Knopf zum Anhängen (`PhoneComposer.vue`, `.add`) steht in der Leiste neben den übrigen Knöpfen, fehlt ohne `images.allowed` und nimmt nur Bilder.
- Das Backlog hat kein Eingabefeld.

## Abnahmekriterien

- [x] Im Chat ist das leere Eingabefeld ohne Fokus eine Zeile. Beim Antippen wird es größer und zeigt die Auswahl, auch bei offener Tastatur; leer und ohne Fokus wird es wieder eine Zeile. Ein begonnener Text und Anhänge bleiben sichtbar.
  - Prüfung: standard · Komponententest und Bilder bei 390×844, mit und ohne Tastatur · manual
- [x] Der Knopf zum Anhängen steht in jedem dieser Eingabefelder ganz links, in Ruhe wie beim Tippen. Geht Anhängen gerade nicht, bleibt er stehen und nennt den Grund.
  - Prüfung: standard · Komponententest je Eingabefeld · manual
- [x] Hinter dem Knopf stehen „Einfügen“, „Foto“ und „Datei“. Eine gewählte Datei steht mit Namen am Feld, lässt sich entfernen und kommt beim Agenten an, im Chat wie beim Start einer Session.
  - Prüfung: critical · Unit- und Komponententest · manual
- [x] Der Rechner prüft Art, Größe und Zahl der Dateien selbst und lehnt andere ab. Bleibt die Nachricht liegen, bleiben Text und Anhänge stehen.
  - Prüfung: critical · Unit-Test · manual
- [x] Das Plus oben rechts auf der Chatseite entfällt. Eine Idee beginnt weiter über „Abzweigen“ oder den Arbeitsordner „Idee mit Draft-PR“.
  - Prüfung: standard · Komponententest · manual
- [x] Chat, Sessions, Backlog, Pull Request und Gerät haben das Eingabefeld unten. Außerhalb eines Gesprächs beginnt die erste Nachricht eine neue Session: im Projekt der Seite, am Pull Request mit ihm verknüpft. In einem Gespräch schreibt es weiter in dieses.
  - Prüfung: critical · Komponententest je Seite · manual
- [x] Ohne das Recht, Sessions zu starten, fehlt das Eingabefeld für neue Sessions, wie heute unter den Sessions.
  - Prüfung: standard · Komponententest · manual
- [ ] Verhalten und Höhe am iPhone geprüft: Eingabefeld, Navigation und Tastatur verdecken einander nicht.
  - Prüfung: review · am Gerät · Nutzer

## Beim Bau zu klären

- **Dateien:** welche Arten, wie groß, und wie der Agent sie bekommt. Entscheidung 11 schließt Dateien am Handy bisher aus, 51 nimmt nur Bilder.
- **Plus in Sessions und Backlog:** Der Nutzer nennt nur die Chatseite. Dort bleibt es vorerst (Entscheidung 47).
- **Pull Request:** Entscheidung 23 behält das Eingabefeld der Antwort an den Autopiloten vor. Wartet eine Frage, geht die Antwort vor; sonst beginnt es eine Session.
- **Plan nachführen:** Dieses Ticket ändert die Entscheidungen 11, 23 und 47. Der Plan ist noch nicht angepasst.

## Comments

- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)). Offen: Höhe und Tastatur am eigenen iPhone.
