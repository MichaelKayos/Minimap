---
stage: verify
---

# 339: Beim Öffnen eines Chats sagt das Ende des Verlaufs, was gerade geladen wird

**What to build:** Solange ein geöffneter Chat lädt, steht als letzte Zeile eine animierte Anzeige mit dem Wort dazu, was gerade geladen wird. Ist der aktuelle Stand da, verschwindet sie.

**Type:** task

**Status:** ready-for-agent

Meldung: FB-125, FB-132 · Verwandt: 58 (schnell und ohne Flackern), 218 (Verlauf bleibt ruhig)

Plan: [Nahtlos weiterarbeiten](../specs/nahtlos.md)

## Anlass

Der Nutzer am 28.12.2026: „wenn ich einen chat öffne und der verlauf geladen wird soll ein animierter loading indicator als letztes item erscheinen“

Ergänzt am selben Tag (FB-132): „wenn eine session geladen wird wird auf der letzten zeile gesagt was geladen wird mit einem animierten indikator.“

**Nutzen:** Man erkennt, ob man schon die neueste Antwort liest oder ob noch etwas nachkommt. Dauert es länger, steht da, woran es liegt.

## Befund

**Belegt** (nur gelesen):

- War der Chat auf diesem Handy schon offen, zeigt er sofort den zuletzt gesehenen Verlauf und holt den neuen Stand im Hintergrund (`use-session.ts`). Im Verlauf weist nichts darauf hin; das alte Ende sieht aus wie das aktuelle.
- Ob der Stand aktuell ist, weiß die Seite bereits (`fresh`), der Verlauf bekommt es aber nicht.
- Beim ersten Öffnen stehen vier graue Balken da (`LoadingState.vue`). Sie blenden ein und bewegen sich danach nicht.

## Was in der Zeile steht

| Lage | Text (deutsch / englisch) |
| --- | --- |
| Das Projekt des Chats geht am Rechner erst auf | Projekt wird geöffnet … / Opening project … |
| Noch kein Verlauf da | Verlauf wird geladen … / Loading history … |
| Früherer Verlauf steht da, der neue Stand fehlt | Neue Nachrichten werden geladen … / Loading new messages … |

## Abnahmekriterien

- [x] Die Zeile nennt mit Zeichen und Wort, was gerade geladen wird, nach der Tabelle oben. Sie wechselt den Text nur, wenn wirklich der nächste Schritt läuft; erfundene Schritte oder Prozente gibt es nicht.
  - Prüfung: critical · Komponententest je Lage, deutsch und englisch · Nutzer
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`, beide Sprachen: `tests/unit/renderer/src/phone/StepWords.test.ts`
- [x] Steht beim Öffnen schon ein früherer Verlauf da, erscheint darunter als letzte Zeile eine animierte Ladeanzeige, bis der aktuelle Stand da ist.
  - Prüfung: review · Komponententest, Bild bei 390 Pixel · Nutzer
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`, Bilder bei 390 und 320 Pixel
- [x] Beim ersten Öffnen ohne früheren Verlauf ist dieselbe animierte Anzeige zu sehen, unten, wo die neueste Nachricht erscheinen wird.
  - Prüfung: review · Komponententest, Bild · Nutzer
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`
- [x] Ist der Stand nach einem Augenblick da (Richtwert 250 ms wie heute), blitzt nichts auf.
  - Prüfung: standard · Komponententest mit gestellter Uhr
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts` (250 ms)
- [x] Erscheinen und Verschwinden verschieben den gelesenen Text nicht. Wer am Ende steht, bleibt am Ende; wer nach oben gerollt hat, behält seine Stelle.
  - Prüfung: critical · Browsertest
  - Beleg: `tests/e2e/jobs/18-vom-handy-weiterarbeiten/nach-einer-pause-weiterlesen.e2e.mjs`
- [x] Die Anzeige ist nicht mit „arbeitet“ zu verwechseln. Zeigt der alte Stand einen laufenden Agenten, steht unten nur eine der beiden Anzeigen.
  - Prüfung: review · Komponententest
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`
- [x] Ohne Verbindung oder nach einem Fehler dreht sich nichts weiter: Der Grund steht als Wort da, bei einem Fehler mit „Erneut versuchen“. Der frühere Verlauf bleibt lesbar.
  - Prüfung: standard · Komponententest je Fall
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`, `StepWords.test.ts`
- [x] Spätere Aktualisierungen eines offenen Chats zeigen die Anzeige nicht.
  - Prüfung: standard · Komponententest
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`
- [x] Mit „Bewegung reduzieren“ steht sie still und bleibt erkennbar; Vorleser hören einmal, dass geladen wird.
  - Prüfung: standard · Komponententest
  - Beleg: `tests/unit/renderer/src/phone/StepWords.test.ts` (dreht nur mit `motion-safe`), Ansage als `role=status` in `ChatLoads.test.ts`

## Comments

- 28.12.2026, Feedback: Annahmen: Gemeint ist der Chat am Handy, beim ersten wie beim erneuten Öffnen. Die Ansicht eines Terminals und „Ältere laden“ am oberen Ende bleiben unverändert.
- 28.12.2026, Projektleitung: Angenommen, wartet auf den Umbau und kommt danach früh, zusammen mit 335 und 336.
- 28.12.2026, Feedback: FB-132 ergänzt: Die Zeile nennt, was geladen wird. Annahme: Gemeint ist das Öffnen eines vorhandenen Chats; der Start eines neuen hat mit 296 eigene Schritte.
- 28.12.2026, Projektleitung: FB-132 angenommen, Reihenfolge unverändert.
- 28.12.2026, Projektleitung: Freigegeben, 339 und 357 zusammen, im eigenen Pull Request nach #372 mit 351 und 356, vor 0.1.0.
- 01.01.2027, Umsetzung: gebaut mit 358, 339 und 357 in einem Zweig; unabhängig geprüft, die Funde zu Marke, Sprüngen und Wortlaut sind behoben.
