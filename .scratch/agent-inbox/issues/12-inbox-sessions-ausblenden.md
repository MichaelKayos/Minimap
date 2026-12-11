# 12: Inbox-Sessions ausblenden und Verlauf ansehen

**What to build:** Sessions der Inbox-Turns erscheinen nicht in Raster, Session-Baum, Status-Zählern und „Was dich braucht“; die Zustelldetails zeigen ihr Transkript lesend; in *Kosten* stehen sie unter „Inbox“.

**Type:** task

**Blocked by:** 09, 10

**Status:** needs-triage

Plan: [spec.md](../spec.md), Q7, Q14, MI-20.

## Abnahmekriterien

- [ ] Sessions, deren ID im Journal steht, fehlen in Raster, Session-Baum, Status-Zählern und „Was dich braucht“ (MI-20).
- [ ] „Verlauf ansehen“ zeigt das Transkript lesend; übernehmen oder fortsetzen geht nicht (Q7).
- [ ] In *Kosten* zählen sie unter „Inbox“ (Q14).
- [ ] Keine Änderung der Claude-Konfiguration, keine Hooks.
- [ ] Unit-Tests für den Filter im Read-Model; e2e mit einer Inbox-Session im Fixture.

## Comments
