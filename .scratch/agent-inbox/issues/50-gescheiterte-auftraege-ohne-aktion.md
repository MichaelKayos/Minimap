---
stage: verify
---

# 50: Gescheiterte Aufträge bleiben ohne Aktion in „Braucht dich“

**What to build:** Ein koordinierter Auftrag, der gescheitert ist, steht dauerhaft in „Braucht dich“, ohne dass die Oberfläche eine Aktion anbietet. Auch „Als gescheitert abschließen“ führt dorthin.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Ein koordinierter Auftrag, der gescheitert ist, steht dauerhaft in „Braucht dich“, ohne dass die Oberfläche eine Aktion anbietet. Auch „Als gescheitert abschließen“ führt dorthin.

## Abnahmekriterien

- [x] Ein gescheiterter Auftrag lässt sich erledigen, erneut beauftragen oder neu zuweisen und verlässt danach „Braucht dich“.
  - Beleg: test · claims-lifecycle.test.ts schließt ab und beauftragt neu, InboxJobs.test.ts bietet die drei Aktionen an. Die Journey „Ein gescheiterter Auftrag geht noch einmal an denselben Agenten“ prüft „Braucht dich“ davor und danach. · fc62e9f68
- [x] Erneut beauftragen legt genau einen neuen Auftrag an. Der gescheiterte Anspruch startet nie wieder, auch nicht bei wiederholtem Aufruf.
  - Beleg: test · claims-lifecycle.test.ts wiederholt den Aufruf und findet genau einen neuen Auftrag; der abgeschlossene Anspruch lässt sich nicht erneut reservieren. · 934c13d62
- [x] Ein bestätigtes Ende eines unklaren Auftrags zählt nicht noch einmal und lässt sich nachträglich abschließen.
  - Beleg: test · question-actions.test.ts zählt „resolved“ nicht, claims-lifecycle.test.ts schließt den geklärten Auftrag nachträglich ab. · 934c13d62
- [x] Die Zustellung an der Nachricht führt mit „Klären“ zur Entscheidung, auch bei einfachen Nachrichten, die in der Auftragsliste fehlen.
  - Beleg: test · InboxDelivery.test.ts öffnet die Entscheidung über „Klären“, die Journey tut es an einer einfachen Frage. · fc62e9f68
- [x] Ein unklarer Auftrag lässt sich auch in einem archivierten Chat klären.
  - Beleg: test · InboxJobs.test.ts klärt „unklar“ im archivierten Chat. · 934c13d62
- [x] Tests stellen den Fehler nach und bestehen nach der Behebung.
  - Beleg: test · Die Journey scheitert ohne den Knopf am Schritt „Klären“ und besteht mit ihm. · fc62e9f68

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
- 2026-12-22 · Umgesetzt, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51132832452) auf 934c13d62. Typprüfung, ESLint und `quality:change` lokal grün. `check:fast` hatte unter Last fünf Zeitüberschreitungen, die fünf Dateien bestehen einzeln. `run.mjs --affected`: 220 von 221 bestanden; `ticket-pruefen` („Chat true“) scheiterte am Aufklappen des Umfangs auf dem Board und bestand danach zweimal einzeln.
- 2026-12-22 · Der Schritt zu „Braucht dich“ in der Journey kam mit fc62e9f68 dazu. Er bestand beim Abhaken nur lokal, der CI-Lauf darauf stand noch aus. Eine frühere CI war zweimal rot in „Coverage und fallow“ (Vorlage von InboxMessageDeliveries.vue, `printTurn` der Ersatz-CLI); beide sind zerlegt.
- 2026-12-22 · Bekannte Grenze: Nach „Als gescheitert abschließen“ ändert sich die Zustellung erst beim nächsten Abgleich, spätestens nach 30 Sekunden, denn dabei entsteht keine Datei.
- 2026-12-22 · Bekannte Grenze: „Erneut beauftragen“ bleibt in derselben Kette. Ist deren Limit abgelaufen, wartet auch der neue Auftrag, bis es verlängert wird.
- 2026-12-22 · Nicht geprüft: echtes Claude Code (nur Ersatz-CLI) und die Darstellung von Hand in schmaler Breite.
