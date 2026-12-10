# 49: Die Sessionliste folgt über `follow`/`poll`

**What to build:** Die Sessionliste folgt über follow/poll.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.3, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; technik/167, Kriterium 2. **Was:** Das Schicken der Sessionliste (`push`/`pushNow` mit `pushTimer` in `src/main/sessions/sessions.ts`) läuft über `follow` aus `src/shared/util/follow.ts`. Was die Liste anders macht: mehrere Fenster, kein Vergleich, `pushNow` wartet auf das Senden. Der Helfer bekommt dafür höchstens eine Ergänzung (etwa „jetzt senden und warten“), mit Test. Passt die Form nicht ohne neue Abstraktion, hält der Agent an und meldet es. Die Abfrage des Status (`sessions/activity.ts`, sessions/47) bleibt, wie sie ist.

## Abnahmekriterien

- [ ] In `src/main/sessions/` kein eigener Zeitgeber für das Schicken der Liste (Suche nach `setTimeout` für `push`).
- [ ] Ein Leistungsvertrag mit falscher Uhr zählt die Sendungen je Änderung, vorher und nachher im Ticket.
- [ ] Die vorhandenen Tests der Sessionliste und E2E `05-raster-und-terminal` laufen unverändert grün.
- [ ] technik/167 Kriterium 2 ist erfüllt; das Ticket geht mit dieser Welle in die Prüfspalte.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
