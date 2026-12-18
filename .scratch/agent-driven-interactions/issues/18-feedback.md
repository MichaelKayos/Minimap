# 18: Kommunikationsleiste und Annotationen einbauen

**What to build:** Verbinde versionsgebundene Annotationen und explizit freigegebene Live-Felder mit dem Sessionkanal aus dem Composer. Nutze den vorhandenen Agentenlauf.

**Type:** task

**Blocked by:** 17, native-agent-sessions/47

**Status:** needs-triage

Plan: [Q21, Q24–25, Q56, E4, Q81](../specs/entscheidungen.md) · [Auftrag 18](../specs/uebergabe.md#auftrag-18) · [Bedienkonzept](../specs/bedienung.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Ein Marker mit Kommentar ist auch auf Custom-Seiten ohne deren Mithilfe möglich. Verwaiste Marker bleiben auffindbar.
- [ ] Die Leiste nutzt denselben Sessionkanal. Ein expliziter Auftrag aktualisiert die richtige Version.
- [ ] Live-Modus überträgt nur freigegebene Felder und endet bei Widerruf. Lokale Eingaben sind vorher unsichtbar.
- [ ] Der native Composer referenziert die konkrete Frage, Version oder Fundstelle und erhält einen parallelen Nachrichtenentwurf. Die Rückfrage überträgt keine anderen lokalen Antworten.

## Comments
