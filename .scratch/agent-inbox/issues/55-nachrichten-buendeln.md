---
stage: verify
---

# 55: Nachrichten je Gespräch und Empfänger bündeln

**What to build:** Mehrere kurz aufeinander folgende Nachrichten an denselben Agenten lösen einen gemeinsamen Turn aus statt je einen. Dringendes startet sofort.

**Type:** task

**Status:** ready-for-agent

## Frage für die Triage

Wie lang sind Ruhefenster und Höchstwartezeit? Vorbild: 20 Sekunden Ruhe, höchstens 60 Sekunden oder 20 Nachrichten.

## Abnahmekriterien

- [x] Nachrichten im selben Gespräch an denselben Empfänger innerhalb des Ruhefensters ergeben einen Turn, spätestens nach der Höchstwartezeit.
  - Beleg: test · `delivery-bundles.test.ts`: 20 Sekunden Ruhe, höchstens 60 Sekunden, ab 20 Nachrichten; `delivery-bundling.test.ts`: ein Turn nach dem Fenster · 7ef79f633
- [x] Dringende Nachrichten starten ohne Wartezeit.
  - Beleg: test · `delivery-bundling.test.ts`: startet Dringendes sofort und nimmt Wartendes mit · 7ef79f633
- [x] Ein Bündel zählt als eine Aktivierung der Kette, und jede Nachricht behält ihren nachvollziehbaren Ausgang.
  - Beleg: test · `delivery-bundling.test.ts`: eine Aktivierung, je Nachricht ein Ausgang; `claims-bundles.test.ts` und `dispatch-bundles.test.ts`: dasselbe im gemeinsamen Anspruch · 7ef79f633
  - Beleg: test · `delivery-crash.test.ts`: Prozess-Kill an acht Grenzen eines Bündels, keine Nachricht verloren oder zweimal gestartet · 7ef79f633
- [x] Nach längerer Abwesenheit entsteht je Gespräch ein Turn statt vieler.
  - Beleg: test · `delivery-bundling.test.ts`: startet nach langer Abwesenheit je Gespräch einen Turn · 7ef79f633

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
- 2026-12-24 (Entscheidung, Nutzer): Ruhefenster 20 Sekunden, höchstens 60 Sekunden oder 20 Nachrichten. Dringendes startet sofort.
- 2026-12-24 · Umgesetzt in 7ef79f633 (Branch `pr-352/alltag-tickets`). Die jüngste Nachricht führt: Auf sie antwortet der Agent, und die Antwort geht an alle Absender. Jeder Übergang eines Bündels steht in einer Zeile des Journals und des Anspruchsprotokolls. Auch eine einzelne Nachricht wartet 20 Sekunden; Freigegebenes, erneute Versuche, Antworten des Menschen und Fortsetzungen starten sofort. 20 Nachrichten lösen den Start aus, sind aber keine Obergrenze; was über 20.000 Bytes Text hinausgeht, folgt im nächsten Turn. Eine ältere App-Version kann ein Anspruchsprotokoll mit Bündeln nicht lesen. Keine eigene E2E-Journey, weil das Fenster keinen Auslöser des Nutzers hat; der Testbuild nutzt kurze Fenster. Die CI steht aus, der Branch ist nicht gepusht.
- 2026-12-24 · Mit `main` zusammengeführt (mehrere-konten/08): Ein Bündel läuft als Ganzes in einem Konto und wartet als Ganzes mit dessen Grund. Nach einer verlorenen Session beginnt es als Ganzes im Standardkonto neu. Führt der Nutzer am Limit ohne Zeitpunkt eine der Nachrichten erneut aus, gehen die übrigen im selben Turn mit.
- 2026-12-24 (Entscheidung, Nutzer): Die Priorität einer Nachricht ist wählbar.
- 2026-12-24 · Nach einer unabhängigen Prüfung (5340ff854, 1a0edd0d5, 80ae19d4d, e91c2b1b3, 899f76acd, 76c3027cf, d76543097). Die Priorität (dringend, normal, niedrig) steht im Eingabefeld, in „Neue Unterhaltung“ und in `send_message` und `delegate`; die Datei nennt nur, was von „normal“ abweicht. Koordinierte Bündel enthalten nur Nachrichten desselben Absenders. Das Ende einer Kette beendet nur deren Auftrag; der andere steht mit „unterbrochen“ in „Braucht dich“. Nachrichten verschiedener Ketten laufen nur zusammen, wenn beide gleich viel Zeit haben. Ein Bündel belegt einen Platz, sein gleicher Text gilt nicht als Wiederholung, und eine Entscheidung erfahren alle Absender. Eine Freigabe hebt kein Limit mehr auf. Auch koordinierte Zustellungen lassen sich am Limit erneut versuchen, solange sie noch nicht begonnen haben; ein gescheiterter Anspruch startet nie erneut. Die Journey `chat-beginnen.e2e.mjs` wählt die Priorität.
- 2026-12-25 · Von Hand geprüft mit echtem Claude (Windows 11, Claude Code 2.1.355, Haiku, Stand aa705176c): Zwei Nachrichten im Abstand von 5 Sekunden ergaben einen Aufruf von `claude -p` und eine Antwort, die beide berücksichtigt; Start 22,5 Sekunden nach der zweiten. Eine Nachricht mit `priority: urgent` startete nach 4 Sekunden.
