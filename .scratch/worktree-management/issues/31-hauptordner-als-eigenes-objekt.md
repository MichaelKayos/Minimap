---
stage: verify
---

# 31: Hauptordner als eigenes Objekt

**What to build:** Die Ansicht des Hauptordners hat eine eigene Gestalt statt der eines Worktrees mit Lücken: Branch, ob er Basis ist, seine Sessions und offenen Änderungen.

**Type:** task

**Blocked by:** 29

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Neuordnung der Ansicht (Recherche und Clickdummy, 2026-12-14)“; [Clickdummy](../prototype/worktree-ansicht/README.md) (Ticket 27); [Informationsarchitektur](../research/worktree-ansicht-redesign/informationsarchitektur.md). Aus STORY-03; Q47, Q48, Q52.

## Abnahmekriterien

- [x] Kopf: „Hauptordner“, darunter Branch · „Basis von n Worktrees“ (wenn zutreffend) · „offene Änderungen“ als Wort; nur die Werkzeuge, kein Schritt, kein Zusammenführen, Aufräumen oder Entfernen.
- [x] Darunter seine Session-Karten, dann „Offene Änderungen“ und „n beendet“ zum Zuklappen; keine Commit- und Dateiliste, keine Liste der Worktrees.
- [x] Neues Wort im Katalog de und en: „Basis von n Worktrees“.
- [x] Unit-Tests; E2E angepasst.

## Comments

**2026-12-15:** Gebaut in Welle 3 (d3225d056), Prüfung am Ende. Ohne offene Änderungen steht „sauber“ da, wie im Clickdummy; nicht gelesen oder nicht lesbar: kein Wort.

**2026-12-15, Prüfung am Ende (Stand `5e46a70e7`):**

- `npm run check` grün: 14112 Tests bestanden, 41 übersprungen. `npm run quality:change -- --base origin/main` grün.
- E2E (fake) 249 bestanden, 2 rot, 1 übersprungen. Rot sind `32b` („ein Chat: Enter öffnet ihn in der Inbox“) und `40-agent-inbox-lesen`. Beide fallen nach `22e` auch auf unverändertem `main` (`87c238eef`) aus und laufen ohne `22e` grün: `22e` lässt einen Filter der Inbox stehen. Nicht aus diesem Ticket.
- Echte App unter Windows mit einem Beispiel-Repo ohne Sessions angesehen; kein Screenreader, macOS und Linux nicht geprüft.
- Gesehen: Kopf mit Branch, „Basis von 2 Worktrees“ und „sauber“, leerer Abschnitt zu.
