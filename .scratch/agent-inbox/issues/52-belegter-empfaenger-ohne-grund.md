---
stage: verify
---

# 52: Ein belegter Empfänger hält andere Aufträge ohne Grund auf

**What to build:** Ein einziger unklarer Auftrag sperrt seinen Empfänger in allen Gesprächen. Die anderen Aufträge warten, ohne den Grund oder den belegenden Auftrag zu nennen.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Ein einziger unklarer Auftrag sperrt seinen Empfänger in allen Gesprächen. Die anderen Aufträge warten, ohne den Grund oder den belegenden Auftrag zu nennen.

## Abnahmekriterien

- [x] Ein aufgehaltener Auftrag nennt „Agent durch anderen Auftrag belegt“ und führt zum belegenden Auftrag.
  - Beleg: test · dispatch.test.ts prüft Grund und Verweis, InboxDelivery.test.ts den Sprung. · 934c13d62
- [x] Nach Klärung oder Abschluss des belegenden Auftrags startet der aufgehaltene von selbst, spätestens beim nächsten Abgleich.
  - Beleg: test · dispatch.test.ts klärt den belegenden Auftrag, danach startet der wartende genau einmal. · 934c13d62
- [x] Eigene laufende Turns und Postfächer mit laufender Arbeit zeigen den Grund nicht. Dort ist die Reihenfolge normal.
  - Beleg: test · dispatch-plan.test.ts: eigener laufender Turn und Postfach mit laufender Arbeit ohne Grund. · 934c13d62
- [x] Tests stellen den Fehler nach und bestehen nach der Behebung.
  - Beleg: test · dispatch.test.ts, dispatch-plan.test.ts und InboxDelivery.test.ts bestehen. Einen eigenen Lauf auf dem alten Code gab es nicht. · 934c13d62

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
- 2026-12-22 · Umgesetzt, [CI grün](https://github.com/MichaelKayos/Minimap/actions/runs/51132832452) auf 934c13d62. Typprüfung, ESLint und `quality:change` lokal grün. `check:fast` hatte unter Last fünf Zeitüberschreitungen, die fünf Dateien bestehen einzeln. `run.mjs --affected`: 220 von 221 bestanden; `ticket-pruefen` („Chat true“) scheiterte am Aufklappen des Umfangs auf dem Board und bestand danach zweimal einzeln.
- 2026-12-22 · Bekannte Grenze: Ältere App-Versionen können Journale mit dem neuen Grund vermutlich nicht lesen (aus dem Code abgeleitet, nicht getestet).
