---
description: "Welche Aktionen bietet die App für Sessions außerhalb der App je Ort, und wie verhindert sie zwei Schreiber in dieselbe Session?"
---

# 03: Regeln für fremde, laufende Sessions

**Früher:** `session-app/07`

Map: [Session-App](../specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

**Blocked by:** 01

## Question

Wie geht die App mit einer Session um, die außerhalb der App gestartet wurde? Grundlage ist das Ergebnis von [Kann eine fremde, laufende Session übernommen oder mitgeschrieben werden?](02-laufende-session-uebernehmen.md): Übernahme ist nur nach `/bg` im fremden Terminal möglich, danach mit `claude attach`. Fortsetzen mit `--resume` geht erst nach dem Ende. Ein Mitschreiben aus der eigenen App ist nicht möglich.

Zu klären:
- Welche Aktion bietet die App in jedem Zustand an (läuft im fremden Terminal, im Hintergrund, beendet)?
- Wie erklärt die App den Schritt `/bg`?
- Was zeigt die Leseansicht?
- Wie verhindert die App, dass zwei Prozesse in dieselbe Session schreiben?
- Wird „live mitschreiben“ aus Q8 (c) auf diese Stufe reduziert?

## Answer

- **Ort** als zweite Angabe neben dem Status, als kleines Wort unten in der Kachel: *App*, *Terminal* (`kind: interactive`), *Hintergrund* (`kind: background`), *nirgends* (beendet). Quelle: `claude agents --json`, alle 2 s.
- **Aktion je Ort:**
  - App: Klick springt zur offenen Kachel.
  - Hintergrund: Klick öffnet sofort mit `claude attach <id>`, ohne Zwischendialog.
  - Fremdes Terminal: Leseansicht und Knopf „Übernehmen“. Dieser öffnet einen Hinweis: im anderen Terminal `/bg` tippen oder `←` bei leerer Eingabe drücken, mit Kopier-Knopf und „Abbrechen“. Sobald der Ort *Hintergrund* ist, hängt sich die App automatisch mit `claude attach <id>` an.
  - Nirgends: Leseansicht und Knopf „Fortsetzen“. Keine Kopie mit `--fork-session` in v1.
- **Leseansicht** (für Terminal und nirgends): Verlauf als Chat, Nachrichten im Klartext, Werkzeug-Aufrufe und jeder Subagent als eingeklappte Zeile mit Name, live aktualisiert, kein Eingabefeld. Daten aus dem fehlertoleranten JSONL-Leser.
- **Schutz vor zwei Schreibern:**
  1. `--resume` nur, wenn die Session nirgends läuft; der Ort wird direkt vor dem Start noch einmal geprüft.
  2. Eine Session im fremden Terminal öffnet die App nur über den Weg mit `/bg`.
  3. Jede Session ist in der App höchstens einmal offen; ein zweiter Klick springt zur offenen Kachel.
- **Schließen** trennt die App still, ohne Rückfrage und ohne Hinweis; die Session läuft im Hintergrund weiter. Hinweis: Der Hintergrund-Dienst stoppt untätige Sessions nach etwa einer Stunde.
- **Beenden** ist das bisherige „stoppen“ (ein Begriff im Glossar). Der Knopf steht in der Kopfzeile der Vollbild-Session neben „Schließen“ und im Rechtsklick-Menü jeder Kachel, auch bei Sessions im Hintergrund. Für Hintergrund-Sessions per `claude stop <id>`. Rückfrage nur, wenn der Status *läuft* ist. Bei Sessions im fremden Terminal fehlt der Knopf; im Menü steht ausgegraut „Erst übernehmen, dann beenden“.
- **Nach dem Beenden** bleibt die Kachel mit Status *beendet* im Raster und zeigt die Leseansicht mit „Fortsetzen“. Die App wählt den Befehl selbst: `claude attach <id>` für eine im Hintergrund gestoppte Session, `claude --resume <id>` sonst.
- **Sessions aus der Claude-Desktop-App oder aus VS Code:** nur lesen und nach dem Ende fortsetzen, kein „Übernehmen“, mit kurzem Hinweis warum. Vor dem Bau testen, ob sie als `interactive` erscheinen.
- **Live mitschreiben** ist Out of scope; es bleibt bei „Übernehmen nach `/bg`“.
- **Testpunkt für die Spezifikation:** Nicht dokumentiert ist, ob sich ein zweites Terminal gleichzeitig an eine Session hängen kann, die in der App offen ist.
- **Glossar:** neue Begriffe Fremde Session, Ort, Übernehmen, Fortsetzen, Beenden.
