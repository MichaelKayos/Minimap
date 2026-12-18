# 09: Fokusmodus und Fensterwechsel erhalten den Entwurf

**What to build:** Übertrage eine Gastansicht zwischen Kachel, Fokusmodus und Fenster über den gesicherten Checkpoint. Teste Besitzwechsel und Gastverlust getrennt.

**Type:** task

**Blocked by:** 07, 08

**Status:** needs-triage

Plan: [Q13, Q33, Q39, Q57, Q81](../specs/entscheidungen.md) · [Auftrag 09](../specs/uebergabe.md#auftrag-09) · [Systemgrenzen](../specs/architektur.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Auslagern, Andocken, Fokusmodus und Gastverlust erhalten Schritt, Formularwerte und Fokusanker über SDK-Checkpoints.
- [ ] Der vorherige Fensterbesitzer kann nicht mehr senden. Eine hängende Seite kann unabhängig beendet werden.
- [ ] Messungen begründen Größen- und Aktivitätsgrenzen. Entladen startet keinen Agenten.

## Comments
