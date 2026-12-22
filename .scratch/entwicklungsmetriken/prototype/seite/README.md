# Clickdummy: Seite „Metriken“

Start: `npm run clickdummy -- entwicklungsmetriken/seite`. Ticket: [01](../../issues/01-clickdummy-der-seite.md).

| Hash | Zeigt |
|---|---|
| `#seite` | Tabelle mit der letzten vollen Woche, der Vorwoche und dem Verlauf |
| `#verlauf` | Cycle Time geöffnet; jede Zeile öffnet sich per Klick |
| `#zuordnung` | CI-Workflow und Labels mit der Änderung an `ENVIRONMENT.md` |
| `#ohne-github` | Teilumfang aus Git und Tickets |
| `#erstmals`, `#laedt` | vor dem ersten Abruf, während des Abrufs |
| `&abgemeldet` | GitHub CLI nicht angemeldet, alter Stand bleibt |
| `&last` | 26 Wochen |

**Echt:** die Werte aus `bericht.json` (Lauf vom 22.12.2026 über Minimap), Tabelle, Dialograhmen, Umschalter und Stile der App.

**Erfunden:** die Läufe je Workflow in der Zuordnung außer „Prüfungen“, die 26 Wochen unter `&last` (wiederholte echte Wochen) und der Durchsatz ohne GitHub (zeigt die Zahl der PRs statt der Merges). Texte stehen noch nicht im Katalog und nur auf Deutsch. Seitenleiste und Ribbon fehlen.
