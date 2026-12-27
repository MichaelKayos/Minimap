---
stage: verify
---

# 57: „Braucht dich“ schneller abarbeiten

**What to build:** Zurückstellen gilt auch für Fehler, Freigaben und Grenzen, die Liste sortiert nach Wartezeit, Hinweise beachten Ruhezeiten und Priorität, und Fragen lassen sich mit der Tastatur beantworten.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Jeder Eintrag in „Braucht dich“ lässt sich zurückstellen und kehrt zum gewählten Zeitpunkt zurück.
  - Beleg: test · `deferrals-search.test.ts`: vertagt eine gescheiterte Zustellung bis zur Frist · 97aa4397d
  - Beleg: test · `InboxDelivery.test.ts`: vertagt eine Zustellung für sich und holt sie zurück · 97aa4397d
- [x] Bei gleicher Priorität steht der am längsten wartende Eintrag oben.
  - Beleg: test · `attention-order.test.ts`: der am längsten wartende Eintrag oben, auch zwischen Frage und Fehler · 97aa4397d
- [x] In der Ruhezeit erscheinen nur dringende Hinweise.
  - Beleg: test · `quiet-hours.test.ts`, auch über Mitternacht; `notices.test.ts`: in der Ruhezeit nur dringende Hinweise · 97aa4397d
- [x] Optionen einer Frage lassen sich per Taste wählen und absenden, ohne Kürzel anderer Bereiche zu verdrängen.
  - Beleg: test · `InboxQuestionKeys.test.ts`: Ziffer wählt, Enter sendet, Kürzel anderer Bereiche bleiben · 97aa4397d

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
- 2026-12-24 (Entscheidung, Nutzer): Ruhezeit mit Von und Bis in den Einstellungen der Inbox, zuerst aus. Darin kommen nur dringende Hinweise.
- 2026-12-24 · Umgesetzt in 97aa4397d und e36b13526 (Branch `pr-352/alltag-tickets`). Tasten: 1 bis 9 wählen, Enter sendet, im Textfeld Strg oder Cmd mit Enter; sie gelten nur in der Nachricht der Frage. Hinweise, die in der Ruhezeit wegfallen, kommen danach nicht nach; der Eintrag steht weiter in „Braucht dich“. Die Journey `fragen-beantworten.e2e.mjs` ist um die Antwort per Taste erweitert, aber noch nicht gelaufen. Die CI steht aus, der Branch ist nicht gepusht.
- 2026-12-24 · Nach einer unabhängigen Prüfung (4f973f364, a9d093a04): Die Ruhezeit steht neben den übrigen Hinweisen, damit eine ältere Fassung das Gedächtnis der Inbox weiter liest. Zustellungen in „Braucht dich“ tragen die Priorität ihrer Nachricht. Eine gehaltene Taste sendet nicht noch einmal.
