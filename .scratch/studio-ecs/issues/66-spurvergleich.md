---
stage: verify
---

# 66: Gespeicherte Prüfspur mit der gewählten Markierungsregel vergleichen

**What to build:** Nach erfolgreicher Wiedergabe die gespeicherten Fakten mit der aktuell gewählten Abstandsregel auswerten. Beide Entscheidungen samt Trefferzeile und Mindestabstand nebeneinander oder untereinander zeigen.

**Type:** task

**Plan:** [Umsetzungsfolge](../specs/autopilot.md) · [Vorarbeit für 59](59-beleg-gueltigkeit.md)

**Blocked by:** 60

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Spur mit Schlüssel, 95 und 64 Punkten und Abstand 32 bleibt mehrdeutig. Bei Abstand 30 ordnet die gewählte Regel zu. Abstand 32 stellt die Übereinstimmung wieder her.
  - Prüfung: critical · Beide Ergebnisse in der geöffneten Probe vergleichen · studio
  - Beleg: test · regelentwurf.e2e.mjs prüft die Wechsel 32 → 30 → 32 mit derselben Spur in Electron. · 279cb9b01
- [x] Die Ansicht unterscheidet geändertes Ergebnis, andere Trefferzeile bei gleichem Ergebnis und unveränderte Entscheidung für diese Probe.
  - Prüfung: standard · Bei umbenannter Zeile bleibt die Entscheidung gleich · studio
  - Beleg: test · MarkingReplay.test.ts prüft den Wechsel des Ergebnisses und der Zeile sowie die unveränderte Entscheidung. · 279cb9b01
- [x] Ungültige Spur oder ungültige aktuelle Regel liefert keine positive Gegenprobe. Die gespeicherten Werte bleiben unabhängig von der flüchtigen Eingabe erhalten.
  - Prüfung: critical · Ungültige Grenze und leere Eingabe getrennt prüfen · studio
  - Beleg: test · MarkingReplay.test.ts und marking-replay.test.ts prüfen ungültige Spuren, eine ungültige Regel und unveränderte gespeicherte Werte. · 279cb9b01

## Comments

22.12.2026 · [CI auf 279cb9b01 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51055269095). `npm run check` unter Windows bestanden (28.355 bestanden, 60 übersprungen), `npm run quality:change -- --base origin/main` ohne neuen Befund. Erste Electron-Stufe unter Windows vor der letzten Aufteilung 220/220, danach Linux-Electron grün. Keine echten Provider oder Teamdienste. [Prüfwege, Grenzen und Fehlerausgaben](../research/ereignisse-317.md).

#317 · Manuell auf der in #292 integrierten Wiedergabe begonnen. Keine Aktivierung, Projektänderung oder automatische Abnahme. Eine erfolgreiche Gegenprobe ist keine Aussage zur Gültigkeit aller Nachweise. Die umfassende Prüfung bleibt bei 59.

Erste Prüfung unter Windows bestanden. Vier Tests aus `MarkingReplay.test.ts` und `marking-replay.test.ts` sowie nach `npm run build:e2e` die Journey `node tests/e2e/run.mjs --files=jobs/17-produkte-im-studio-entwickeln/regelentwurf`.
