---
resolved_from: needs-triage
---

# 09: Last auf dem Rechner: Zuständigkeit

**What to build:** Gehört die Begrenzung der Last auf dem Rechner (parallele Sessions, Prüfläufe, Speicher) zum Harness, oder bleibt sie bei infrastructure und dem Ressourcenbudget in `AGENTS.md`?

**Type:** grilling

**Status:** resolved

[Spec](../spec.md) (Lücke „Last auf dem Rechner“) · [infrastructure/27](../../infrastructure/issues/27-pruefschleife-nacharbeit.md) · Systemmonitor (`system-monitor`, Kern-Erweiterung)

## Abnahmekriterien

- [x] Entschieden ist, ob der Autopilot vor dem Start eines Laufs die freie Last prüft, und wer zuständig ist.
  - Prüfung: standard · Entscheidung in der Spec · manual
  - Beleg: manuell · Nutzer am 2026-12-20: keine Lastprüfung vor dem Start; zuständig bleibt infrastructure/27. Steht in [spec.md](../spec.md) (Tabelle, Zeile „Last auf dem Rechner“) und in [laufgrenzen/spec.md](../../laufgrenzen/spec.md#zuständigkeit)

## Comments

- 2026-12-20, Triage: geschlossen. Entschieden: Der Autopilot prüft vor einem Start keine freie Last. Die Gleichzeitigkeit (Q8) und [infrastructure/27](../../infrastructure/issues/27-pruefschleife-nacharbeit.md) mit `MINIMAP_TEST_WORKERS` und dem Ressourcenbudget in `AGENTS.md` reichen. Die Zeile in der Spec des Epics, die das noch offen nannte, folgt jetzt `laufgrenzen/spec.md` § Zuständigkeit.
