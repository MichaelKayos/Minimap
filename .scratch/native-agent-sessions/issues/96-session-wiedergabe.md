---
references: ["docs/harness-details.md","src/shared/harness/turns.ts"]
---

# 96: Eine Session mit einer verschiebbaren Zeitmarke nachverfolgen

**What to build:** Ergänze die Systemkarte um eine rein lesende Wiedergabe gespeicherter Schritte über Zuggrenzen hinweg.

**Type:** task

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Start, Pause, Geschwindigkeit und Sprünge zum nächsten Werkzeug, Fehler oder zur Freigabe funktionieren auch per Tastatur.
- [ ] Parallel laufende Schritte überlappen sich. Ohne Messzeiten gilt die Ereignisfolge mit sichtbarem Hinweis.
- [ ] Neue Live-Ereignisse verschieben die Zeitmarke nicht. Wiedergabe startet weder Anbieter noch Werkzeuge und erteilt keine Freigaben.

## Comments
