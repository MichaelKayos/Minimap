---
stage: verify
---

# 53: Speicher bei sehr großen Transkripten

**What to build:** Der Hauptprozess liest ein wachsendes Transkript nicht jedes Mal ganz, sodass sein Speicher auch bei Sessions über 100 MB ruhig bleibt.

**Type:** bug

**Blocked by:** None

**Status:** needs-triage

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen keine

**Anforderungen:** A1

## Abnahmekriterien

- [x] Wächst ein Transkript von 150 MB, liest Minimap nur, was dazukam.
  - Prüfung: critical · Unit-Test
- [ ] Der Speicher des Hauptprozesses schwankt dabei um höchstens 200 MB.
  - Prüfung: standard · Messung in der App

## Comments

- Beobachtet am 25.12.2026 auf Linux mit 8 GB: Bei einer laufenden Session mit 151 MB Transkript schwankte der Hauptprozess zwischen 0,9 und 2,1 GB und las rund 77 MB in 10 s. Welcher Leser es ist, ist noch nicht bestimmt.
- Der Leser war der Verlauf: `transcripts.ts` verwarf ihn mit jeder neuen Zeile, und die nächste Ansicht las das ganze Transkript neu (gemessen 61 MB in 10 s, 6,4 GB in sechs Minuten). `followHistory` liest jetzt nur, was dazukam. Die Messung in der App steht noch aus.
- 26.12.2026: Gebaut, `Entwurf grün` für `b27efff720` ([Lauf 51862974244](https://github.com/MichaelKayos/Minimap/actions/runs/51862974244)). Offen: die Speichermessung in der laufenden App.
