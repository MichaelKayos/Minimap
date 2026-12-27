---
stage: verify
---

# 33: Zugänglichkeit von Ansicht und Reiter

**What to build:** Gesperrte Schritte, Abschnitte, Reiterzeilen und der Rückweg sind mit Tastatur und Screenreader bedienbar.

**Type:** task

**Blocked by:** 28, 29, 32

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Neuordnung der Ansicht (Recherche und Clickdummy, 2026-12-14)“; [Clickdummy](../prototype/worktree-ansicht/README.md) (Ticket 27); [Informationsarchitektur](../research/worktree-ansicht-redesign/informationsarchitektur.md). Aus STORY-06.

## Abnahmekriterien

- [x] Gesperrte Schritte und Aktionen sind mit Tab erreichbar, ihr Name nennt den Grund.
- [x] Die Zeilen der Reiterliste haben eine passende Rolle (WCAG 4.1.2); Pfeiltasten, Enter und Umschalt+F10 wie bisher.
- [x] Der Rückweg über Ansicht und Diff ist eine benannte `nav`.
- [x] Wechselt der Schritt, sagt eine höfliche Live-Region den neuen an (WCAG 4.1.3).
- [x] Unit-Tests für Rollen und Namen.

## Comments

**2026-12-15:** Gebaut in Welle 3 (10e3542c9), Prüfung am Ende. Der Reiter ist ein `tree` mit `treeitem`. Offen: die `nav` im Kopf des Diffs, sobald Ticket 30 übernommen ist. Im Menü ⋯ bleiben Einträge gesperrt ohne Grund, die nicht durch Sessions oder Terminals gesperrt sind (Q38).

**2026-12-15:** `nav` im Kopf des Diffs ergänzt (4503c2072).

**2026-12-15, Prüfung am Ende (Stand `5e46a70e7`):**

- `npm run check` grün: 14112 Tests bestanden, 41 übersprungen. `npm run quality:change -- --base origin/main` grün.
- E2E (fake) 249 bestanden, 2 rot, 1 übersprungen. Rot sind `32b` („ein Chat: Enter öffnet ihn in der Inbox“) und `40-agent-inbox-lesen`. Beide fallen nach `22e` auch auf unverändertem `main` (`87c238eef`) aus und laufen ohne `22e` grün: `22e` lässt einen Filter der Inbox stehen. Nicht aus diesem Ticket.
- Echte App unter Windows mit einem Beispiel-Repo ohne Sessions angesehen; kein Screenreader, macOS und Linux nicht geprüft.
- **Offen, deshalb noch nicht in der Prüfspalte:** Kriterium 1. Im Kopf nennt jede gesperrte Aktion ihren Grund, ebenso im Menü ⋯, wenn Sessions, Terminals oder eine fremde Sperre sperren. Einträge, die zum Zustand nicht passen (etwa „Aufräumen“ bei „2 Commits voraus“), stehen im Menü gesperrt ohne Grund. Zu entscheiden: ausblenden oder ein Wort je Grund.

**2026-12-16, Kriterium 1 erfüllt (2d6fdd08b, Stand mit `main` `13437e232`):** Entschieden: ausblenden (Q57). Was zum Zustand nicht passt, fehlt im Menü ⋯; gesperrt steht nur, was Sessions, Terminals oder eine fremde Sperre halten, mit Grund. Ein Test prüft das über alle Zustände.

- `npm run check` grün mit `MINIMAP_TEST_WORKERS=8`: 14160 Tests bestanden, 41 übersprungen. Der Lauf davor ohne Begrenzung hatte zwei rote Fälle in `App.test.ts` (Übersicht der Tastenkürzel); einzeln dreimal grün, vermutlich Zeitdruck unter Last.
- `npm run quality:change -- --base origin/main` grün. E2E (fake) 249 bestanden, 2 rot, 1 übersprungen: dieselben Fälle in `32b` und `40` wie oben.
- Das geänderte Menü ist nicht in der echten App angesehen.
