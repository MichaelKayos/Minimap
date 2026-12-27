---
stage: verify
---

# 32: Reiterzeile mit denselben Feldern und dem Schritt

**What to build:** Jede Zeile im Reiter „Worktrees“ zeigt dieselben Felder in derselben Reihenfolge wie der Kopf der Ansicht, mit dem Schritt als Wort.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Abschnitt „Neuordnung der Ansicht (Recherche und Clickdummy, 2026-12-14)“; [Clickdummy](../prototype/worktree-ansicht/README.md) (Ticket 27); [Informationsarchitektur](../research/worktree-ansicht-redesign/informationsarchitektur.md). Aus STORY-04, STORY-05.

## Abnahmekriterien

- [x] Zeile: Name, Faktenzeile wie in 28 (bricht zwischen Fakten um, nicht mitten im Wort) · Besitzer, `Branch ← Basis`, „→ Schritt“ als Wort oder mit Sperrgrund; nur Felder der Worktree-Liste, keine Commit- oder Dateizahlen.
- [x] Bis zu zwei Sessions, „braucht dich“ zuerst, dann „+n“; „Zusammengeführt (n)“ bleibt unten.
- [x] Der Schritt steht als erster Eintrag im Menü ⋯ und im zugänglichen Namen der Zeile; der Knopf „Aufräumen“ in der Zeile entfällt.
- [x] „n Commits zurück“ statt „Basis n neuer“.
- [x] Unit-Tests; E2E angepasst.

## Comments

**2026-12-15:** Gebaut in Welle 2 (5cb45f02b), Prüfung am Ende. Der Schritt bricht in schmaler Leiste um statt abzuschneiden, damit der Sperrgrund lesbar bleibt.

**2026-12-15, Prüfung am Ende (Stand `5e46a70e7`):**

- `npm run check` grün: 14112 Tests bestanden, 41 übersprungen. `npm run quality:change -- --base origin/main` grün.
- E2E (fake) 249 bestanden, 2 rot, 1 übersprungen. Rot sind `32b` („ein Chat: Enter öffnet ihn in der Inbox“) und `40-agent-inbox-lesen`. Beide fallen nach `22e` auch auf unverändertem `main` (`87c238eef`) aus und laufen ohne `22e` grün: `22e` lässt einen Filter der Inbox stehen. Nicht aus diesem Ticket.
- Echte App unter Windows mit einem Beispiel-Repo ohne Sessions angesehen; kein Screenreader, macOS und Linux nicht geprüft.
- Gesehen: Seitenleiste mit 252 und 200 px, Umbruch nur zwischen den Fakten. Zeilen mit Sessions nicht live angesehen.
