---
stage: verify
---

# 357: Beim Wiederöffnen eines Chats erscheinen neue Antworten ruhig statt plötzlich

**What to build:** Wer einen Chat wieder öffnet, behält den Inhalt, den er sieht. Neue Antworten blenden darunter ein, eine Marke „Neu“ zeigt, wo sie beginnen, und der Verlauf gleitet zum Anfang der ersten neuen Antwort.

**Type:** bug

**Status:** ready-for-agent

Meldung: FB-137 · Verwandt: 339 (letzte Zeile sagt, was lädt), 348 (Ladezeichen statt „Senden“), 354 (Backlog aktualisiert sich ruhig), 218 (Verlauf bleibt ruhig), 294 (gelesen, wenn das Ende zu sehen war), 58 (schnell und ohne Flackern)

Plan: [Nahtlos weiterarbeiten](../specs/nahtlos.md)

## Was passiert

Der Nutzer am 28.12.2026: „Das neuladen von antworten passiert sehr abrupt und überraschend. Wenn ich eine Session wieder öffne sehe ich den Inhalt, ich sehe den lade zustand am button, und plötzlich ist die antwort aktualisiert, das fühlt sich nicht gut ab“

## Was passieren sollte

Man sieht, dass noch etwas kommt, dann, was neu ist, und verliert die Stelle nicht, an der man gerade las.

## Schritte zum Nachstellen

1. Einen Chat öffnen, bis zum Ende lesen und zur Liste zurückgehen.
2. Warten, bis der Agent dort eine neue Antwort geschrieben hat.
3. Den Chat wieder öffnen: Der alte Inhalt steht da, dann ist der Verlauf plötzlich ein anderer.

## Ursache

**Belegt** (nur gelesen):

- Beim Wiederöffnen zeigt das Handy sofort den zuletzt gesehenen Verlauf und ersetzt ihn, sobald der Rechner antwortet (`use-seen.ts`, `use-session.ts`).
- Wer am Ende stand, folgt dem neuen Ende: Der Verlauf rollt ohne Übergang dorthin (`use-chat-scroll.ts`). Bei einer langen neuen Antwort steht man damit an ihrem Schluss, und das eben Gelesene ist aus dem Bild.
- Nichts kennzeichnet, was neu ist. Dass geladen wird, sagt nur der Knopf am Eingabefeld (348), nicht der Verlauf.

## Abnahmekriterien

- [x] Kommen beim Wiederöffnen neue Einträge dazu, bleibt der sichtbare Inhalt stehen, und das Neue blendet darunter ein. Nichts, was schon dastand, blinkt oder baut sich neu auf.
  - Prüfung: critical · Test im Browser · Nutzer
  - Beleg: `tests/e2e/jobs/18-vom-handy-weiterarbeiten/nach-einer-pause-weiterlesen.e2e.mjs`
- [x] Vor dem ersten neuen Eintrag steht eine ruhige Marke „Neu“. Sie bleibt, bis man den Chat verlässt.
  - Prüfung: standard · Komponententest · Nutzer
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`
- [x] Wer am Ende stand, gleitet in höchstens 400 ms so weit, dass die erste neue Antwort mit ihrem Anfang im Bild steht, nicht an ihren Schluss. Passt alles Neue ins Bild, steht das Ende da.
  - Prüfung: critical · Test im Browser mit kurzer und langer Antwort · Nutzer
  - Beleg: `tests/e2e/jobs/18-vom-handy-weiterarbeiten/nach-einer-pause-weiterlesen.e2e.mjs` (lange und kurze Antwort; 320 ms)
- [x] Wer weiter oben stand oder schon selbst rollt, bleibt an seiner Stelle; der Knopf zum Ende zeigt wie heute, dass unten Neues steht.
  - Prüfung: critical · Test im Browser
  - Beleg: `tests/e2e/jobs/18-vom-handy-weiterarbeiten/nach-einer-pause-weiterlesen.e2e.mjs`, Finger: `tests/unit/renderer/src/phone/ChatScroll.test.ts`
- [x] War die letzte Antwort noch unvollständig, wächst sie an ihrer Stelle weiter, ohne dass ihr Anfang springt.
  - Prüfung: standard · Test im Browser
  - Beleg: `tests/e2e/jobs/18-vom-handy-weiterarbeiten/nach-einer-pause-weiterlesen.e2e.mjs`
- [x] Ist nichts neu, bewegt sich nichts, und es gibt keine Marke.
  - Prüfung: standard · Komponententest
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`
- [x] Wartet eine Frage oder Freigabe, führt der Weg wie heute dorthin.
  - Prüfung: standard · vorhandene Tests
  - Beleg: vorhandene Tests in `tests/unit/renderer/src/phone/ChatScroll.test.ts`
- [x] Dasselbe gilt, wenn das Handy entsperrt oder die App wieder nach vorn geholt wird und der Chat noch offen ist.
  - Prüfung: critical · Test im Browser · Nutzer am iPhone
  - Beleg: `tests/e2e/jobs/18-vom-handy-weiterarbeiten/nach-einer-pause-weiterlesen.e2e.mjs`; am iPhone noch anzusehen
- [x] Fehlt zwischen altem und neuem Stand zu viel, um beides zu verbinden, wird der Verlauf weich überblendet statt ausgetauscht.
  - Prüfung: standard · Komponententest
  - Beleg: `tests/unit/renderer/src/phone/ChatLoads.test.ts`
- [x] Während man einer laufenden Antwort zusieht, ändert sich nichts gegenüber heute.
  - Prüfung: critical · vorhandene Tests
  - Beleg: vorhandene Tests in `tests/unit/renderer/src/phone/ChatScroll.test.ts`. Wer nach kurzem Sperren einer laufenden Antwort zusah, deren Anfang schon oben hinaus war, folgt ihr weiter
- [x] Mit „Bewegung reduzieren“ gibt es kein Gleiten, nur ein Einblenden.
  - Prüfung: standard · Komponententest
  - Beleg: `tests/unit/renderer/src/phone/StepWords.test.ts`

## Comments

- 28.12.2026, Feedback: Vorschlag: mit 339 zusammen bauen. Die Ladezeile kündigt an, dieses Ticket zeigt, was ankam; einzeln löst keines das Gefühl ganz.
- 28.12.2026, Feedback: Annahme: Man will neue Antworten von oben lesen, nicht an ihrem Schluss landen. Kleinste nützliche Fassung, falls es eng wird: Einblenden mit der Marke „Neu“ und Rollen zum Anfang des Neuen.
- 28.12.2026, Projektleitung: Freigegeben, 339 und 357 zusammen, im eigenen Pull Request nach #372 mit 351 und 356, vor 0.1.0.
- 01.01.2027, Umsetzung: gebaut mit 358, 339 und 357 in einem Zweig; unabhängig geprüft, die Funde zu Marke, Sprüngen und Wortlaut sind behoben.
