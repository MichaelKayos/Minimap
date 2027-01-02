---
schema_version: 3
id: "pr-delivery-system-d-lehren-aus-4bb058e"
title: "Delivery System D: Zwei Lehren aus dem Betrieb"
stage: "in-review"
assignees: []
claim:
  status: "open"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "delivery-system/d-lehren-aus-dem-betrieb"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-28T13:59:38.502Z"
updated_at: "2026-12-28T14:20:20.512Z"
github: null
---

# Delivery System D: Zwei Lehren aus dem Betrieb

`pr-delivery-system-d-lehren-aus-4bb058e` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** In Cloud-Sessions laufen der Browser-Rauchtest und Bilder vom Clickdummy jetzt nach Anleitung. Tickets, die einen alten Weg ablösen, fragen nach dem, was dabei verloren gehen könnte.

**Nutzen:** Zwei bekannte Stolperstellen kosten niemanden mehr Suchzeit oder eine Funktion.

**Outcome:** Annahme: Beide Punkte tauchen im Improvement Backlog nicht wieder auf (Nr. 14 und 16).

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/06-lehren-aus-dem-betrieb.md` · Nachprüfen

## Von Hand prüfen

- In einer Cloud-Session den Befehl „Bilder in einer Cloud-Session“ aus `docs/howto/clickdummy.md` ausführen und das Bild ansehen.

## Offen

- Der neue Satz in `slice-tickets` hat sich noch an keinem Ticket bewährt.
- Mit dem neuen Browserpfad liefen zwei Dateien des Rauchtests unter Linux, die übrigen nicht.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `tests/web/playwright.config.mjs`: neue Variable `MINIMAP_WEB_CHROMIUM` nennt ein vorhandenes Chromium, nur für das Projekt `chromium`. Ohne sie bleibt alles wie bisher.
- `docs/electron-testing.md`, `docs/howto/clickdummy.md`: der Weg in Cloud-Sessions von Claude Code. Das volle Chromium taugt nicht für den Rauchtest, `impeccable shot` startet dort nicht.
- Skills `slice-tickets` und `ui-clickdummy`: je ein Satz.
- Keine Prüfung wurde weicher, `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push -- --basis=delivery-system/v1`: bestanden
- [x] `npm run quality:change -- --base delivery-system/v1`: kein Befund
- [x] Rauchtest im Browser, `clickdummy-static` und `smoke` mit Chromium in einer Cloud-Session: 12 von 12
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
