---
stage: verify
---

# 81: Agenten-Sessions archivieren und wiederherstellen

**What to build:** Agenten-Sessions bekommen ein Archiv wie Terminal-Sessions. Eine beendete Agenten-Session lässt sich archivieren und wiederherstellen; archivierte stehen unter „Archiviert“. Heute hat das Register der Agenten-Sessions keinen Archivzustand (`native-overview.ts` setzt `archived: false`), und Archivieren ist für sie ausgeblendet (`commands.ts`, `use-session-tree-menu.ts`).

**Type:** feature

**Blocked by:** 80

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Das Register der Agenten-Sessions speichert, ob eine Session archiviert ist; gespeicherte Einträge ohne die Angabe gelten als nicht archiviert (Valibot, Vorgabe bei fehlendem Feld).
- [x] Neue Routen im Vertrag archivieren und stellen eine Agenten-Session wieder her, mit Ergebnis statt Ausnahme (`busy`, `gone` als geschlossene Gründe). Archivieren geht nur bei einer beendeten Session.
- [x] Die Übersicht liefert `archived` aus dem Register; archivierte Agenten-Sessions stehen unter „Archiviert“, nicht unter „Beendet“.
- [x] Archivieren und Wiederherstellen stehen dort, wo sie bei Terminal-Sessions stehen (Session-Baum einzeln und „Alle archivieren“, Liste „Beendet“ und „Archiviert“), und im ⋯ der Kopfzeile einer beendeten Agenten-Session (aus 80).
- [x] „Verlauf lokal löschen“ bleibt für beendete und archivierte Agenten-Sessions.
- [x] Tests: Register (alter Stand ohne Feld, archivieren, wiederherstellen, Speicherfehler), Routen, Übersicht, Menüs; der Test „bietet für native Verläufe weder einzelnes noch gemeinsames Terminal-Archivieren an“ wird ersetzt.

## Comments

- 2026-12-19: Entschieden: ein echtes Archiv statt nur „Verlauf lokal löschen“.
- 2026-12-19: Umgesetzt in PR #161, CI grün auf `11e5670a0`. Kachel gestrichen: Beendete Sessions stehen nie im Raster, und Terminal-Sessions haben dort auch kein Archiv. Fortsetzen holt eine archivierte Session aus dem Archiv, auch wenn das Speichern scheitert. Hinweis: Ein älterer Minimap-Build liest eine Registerdatei mit archivierter Session als beschädigt. Offene Lücke von vorher: Eine beendete Session mit unbekanntem letzten Ergebnis steht nicht unter „Beendet“ und lässt sich nur über das ⋯ der Kopfzeile archivieren.
- 2026-12-19: Umnummeriert von 56 auf 81; die Nummer war im Bereich doppelt vergeben (M15 und main).
