---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 100: Feld in einen anderen Tab verschieben

**What to build:** Ein Feld lässt sich an seiner Kopfzeile auf einen Tab ziehen oder über „In Tab verschieben …“ im ⋯-Menü in einen anderen Workspace-Tab oder einen neuen bringen. Es verlässt seinen Platz wie beim Schließen und kommt im Ziel rechts neben das aktive Feld.

**Type:** task

**Blocked by:** 93, 94

**Status:** ready-for-agent

## Ausgangslage

Plan: Tickets, Entscheidung 18 (zuletzt). Vorbild: „Feld verschieben …“ (app-rahmen/45, `MovePaneDialog.vue`), Drag-Store `stores/drag.ts`.

## Abnahmekriterien

- [ ] Ziehen eines Felds auf einen Tab bringt diesen nach kurzer Verweildauer nach vorn; Loslassen auf dem Tab legt das Feld dort rechts neben das aktive Feld
  - Prüfung: standard · Komponententest, E2E · manual
- [x] „In Tab verschieben …“ bietet die offenen Workspace-Tabs und „Neuer Workspace-Tab“, per Tastatur bedienbar
  - Prüfung: standard · Komponententest · studio
- [x] Die Session behält ihr Terminal ohne neues `attach`, eine Datei ihre ungespeicherten Änderungen; ein leer gewordener unbenannter Workspace-Tab schließt sich
  - Prüfung: standard · Store-Test · manual
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 4 (a6b441fae … 4814be047), Prüfung am Ende. `frame/tab-move.ts`, Schritt `move-to-tab`; „In Tab verschieben …“ als Menü am ⋯ (auch im nativen Kopfmenü einer Datei, daher Vertrag `explorer`); Ziehen der Kopfzeile auf einen Workspace-Tab bringt ihn nach 600 ms nach vorn, nur gültige Ziele reagieren. Das Ziel kommt nach vorn; ein leer gewordener unbenannter Workspace-Tab schließt, ein gespeicherter bleibt. Risiko: nach dem Verweilen ist die Quelle entmountet, `dragend` beim Loslassen außerhalb eines Tabs noch live zu prüfen. E2E-Schritte in `06/zwischen-tabs-wechseln`, lokal nicht gelaufen.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Offen: Komponententest grün, E2E nur über das Menü; offen: Loslassen außerhalb eines Tabs nach dem Verweilen (die Quelle ist entmountet, `dragend`) von Hand prüfen.
- 2026-12-23: Das offene Kriterium geht als Folgeticket 106 weiter.
