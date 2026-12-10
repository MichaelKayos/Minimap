---
references:
  - .scratch/app-rahmen/specs/felder.md
  - .scratch/app-rahmen/issues/39-jede-session-und-datei-nur-einmal.md
---

# 79: Start im Hintergrund für Felder klären

**What to build:** Klären und aufräumen, wie eine neue Session in einem Feld startet. PR 20 hat `startInBackground` in `stores/new-session.ts` für das Board bewusst entfernt; die Felder-Arbeit (app-rahmen/38, 39) hält es intern am Leben für `startInPane` und `startInActivePane`.

**Type:** task

**Status:** needs-triage

## Ausgangslage

- Beim Merge von PR 20 in die Felder-Arbeit blieb `startInBackground` als nicht exportierter Schnellstart ohne Anfrage und Ticket erhalten, samt lokalem Typ `BackgroundStart`. 39 hat ihm `request` und `ticket` zurückgegeben.
- Inzwischen gibt es den Composable `use-create-start` (codebase-quality/69) für den Start nach dem Anlegen.
- Zwei Wege für „Session starten und danach zeigen“ sind eine versteckte Kopplung.

## Offen für die Triage

- Lässt sich der Start in ein Feld auf `use-create-start` oder einen gemeinsamen Weg mit dem Board stützen?
- Was passiert, wenn das Ziel-Feld sich ändert, bevor die Session ihre ID hat (heute: die Session läuft weiter, ohne Feld; siehe Comments in 39)?

## Kriterien (Entwurf)

- [ ] Ein Weg für „Session im Hintergrund starten, danach in ein Ziel“; kein privater Doppelgänger in `new-session.ts`.
- [ ] Verhalten der Felder unverändert (E2E app-rahmen/38, 39, 43 grün).
- [ ] `npm run check` und `npm run quality:change` grün.
