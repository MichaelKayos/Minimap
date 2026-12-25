# 17: Limit als Grund an Sessions im Terminal und im Hintergrund

**What to build:** Stößt eine Session von Claude im Terminal oder im Hintergrund ans Limit, zeigt sie „braucht dich“ mit „Limit bis {Zeit}“, wie ein Chat.

**Type:** task

**Blocked by:** eine echte, anonymisierte Transkriptzeile eines abgelehnten Turns, je einmal aus dem Terminal und mit `--bg`

**Status:** needs-info

**Plan:** [Entwurf](../specs/konten.md) Q4 · [10](10-limit-erreicht.md) Kriterium 1

## Abnahmekriterien

- [ ] Ist der letzte Eintrag im Transkript eine Ablehnung wegen des Limits und die Session frei, steht sie auf „braucht dich“ mit „Limit bis {Zeit}“, ohne Zeitpunkt „Limit erreicht“.
  - Prüfung: standard · Test mit der echten Zeile als Fixture · manual
- [ ] Eine Session, die auf etwas anderes wartet, bekommt den Grund nicht, auch wenn ihr Konto am Limit ist.
  - Prüfung: standard · Test · manual

- [ ] An einem echten Limit wechselt Minimap nie das Konto, und der Autopilot wartet.
  - Prüfung: critical · Beobachtung am nächsten echten Limit · manual

## Comments

2026-12-24: Aus 10 herausgelöst. `claude agents --json` nennt keinen Limit-Grund, und das Lesen der Transkripte (`src/main/adapters/claude-data/jsonl-reader.ts`) kennt keine Kennzeichnung dafür.

2026-12-24: Die Zeile sammelt der Nutzer mit [limit-zeile.mjs](../research/konten/limit-zeile.mjs) (D30). Findet es nichts, wartet das Ticket auf das nächste echte Limit; das letzte Kriterium kommt aus 13.
