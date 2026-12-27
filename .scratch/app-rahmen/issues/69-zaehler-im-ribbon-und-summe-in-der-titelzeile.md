---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/prototype/seitenleiste/README.md
---

# 69: Zähler im Ribbon und Summe in der Titelzeile

**What to build:** Sessions und Inbox tragen im Ribbon eine amberfarbene Zahl auf der oberen rechten Ecke ihres Symbols, nur für das, was dich braucht; die Titelzeile zeigt die Summe als Wort. Ausgeklappt steht unter jedem Namen sein Zähler als Wort.

**Type:** task

**Blocked by:** 65

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 3, 5, 10 (letzter Satz) und 13; Clickdummy `placeCount`, `ribbonBadge`, `ribbon()` in [`clickdummy.html`](../prototype/seitenleiste/clickdummy.html), README „Entscheidungen“ 2. Stand 2026-12-14:

- Die Titelzeile zeigt schon die Summe: `components/frame/TitleAttention.vue` liest `total` aus `stores/inbox-attention.ts`, das ist die Zahl der Einträge der Inbox, die dich brauchen (`items`), plus die Zahl der nicht archivierten Sessions mit Status `needs-you`. Text `t.workflow.needsYou.count(n)` mit `status-needs-you status-word`.
- `SidebarViews.vue` (in 65 entfallen) zeigte beim Feature Backlog „n braucht dich“ in Amber aus `stores/workflow-sessions.ts` (`needsYouTotal`), bei der Inbox `attention.items.length` in Amber oder `inbox.openCount`, bei Alle Sessions die Zahl im Raster, bei Workflows die Läufe darunter (`stores/workflow-runs.ts`, `active`).
- Zähler sind heute für Vorleser still (F-097).

## Was gebaut wird

1. **Zählregel als eine Funktion** (rein, ohne Vue), aus der Ribbon und Titelzeile lesen, damit die Summe immer stimmt:
   - Sessions: Zahl der Sessions, die dich brauchen (dieselbe Menge wie in `inbox-attention.ts`).
   - Inbox: Zahl der Einträge, die dich brauchen (`items`).
   - Titelzeile: Summe dieser beiden; die Filter aus 72 wirken nicht darauf.
2. **Eingeklappt:** Nur Sessions und Inbox zeigen eine Zahl, amber, auf der oberen rechten Ecke des Symbols, ab 10 als „9+“; die Leiste wird nicht breiter (Entscheidung 5). Die Zahl ist für Vorleser verborgen; der Name des Knopfs trägt das Wort („Sessions, 2 brauchen dich“).
3. **Ausgeklappt:** unter dem Namen das Wort, alle Zeilen gleich hoch:
   - Sessions: „n braucht dich“ in Amber, sonst „n läuft“ in Blau, sonst die Zahl im Raster
   - Feature Backlog: neutral „n Features“, kein Amber mehr
   - Inbox: „n braucht dich“ in Amber, sonst neutral „n neu“
   - Workflows: „n läuft“ in Blau, sonst nichts
   - Workspace: Zahl der Felder; Worktrees: Zahl; Studio: „n offen“ (Rückmeldungen) oder die Zahl der Prototypen
4. **DESIGN.md:** die Ausnahme aus Entscheidung 13 (Zahl am Symbol, Wort in Titelzeile und Name des Knopfs) bei der Regel „The Word Beside the Colour“ vermerken.

## Abnahmekriterien

- [x] Die Zählregel ist eine reine Funktion mit Unit-Tests: Sessions und Inbox amber, Summe gleich Titelzeile, archivierte Sessions zählen nicht, 0 zeigt nichts, ab 10 „9+“
- [x] Ribbon eingeklappt: Zahl auf der Ecke nur bei Sessions und Inbox, Breite bleibt 44 px (Unit-Test); Ribbon ausgeklappt: Wörter wie in der Liste oben, Feature Backlog ohne Amber (Unit-Test)
- [x] Die Zahl in der Titelzeile ist immer die Summe der Zahlen im Ribbon, auch nach einer Antwort in der Inbox und nach dem Archivieren einer Session (Unit-Test)
- [x] Vorleser hören am Knopf Name und Wort; die Zahl auf der Ecke ist `aria-hidden` (Unit-Test)
- [x] Neue Wörter („n Features“, „n neu“ falls nicht vorhanden) im Katalog de und en, mit Einzahl und Mehrzahl
- [x] DESIGN.md nennt die Ausnahme
- [x] `npm run check` und `npm run quality:change` grün

## Comments
- 2026-12-14: gebaut in Welle 3 auf `feature/app-rahmen-seitenleiste` (64fceec24, bd7ff07b3, 882824836), Prüfung am Ende. Zahlen auch für Workspace, Worktrees und Studio wie im Ticket, 0 ausgeblendet; „9+“ im schmalen Fenster von Hand ansehen.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
