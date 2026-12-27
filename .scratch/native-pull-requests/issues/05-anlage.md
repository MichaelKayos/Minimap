---
stage: build
---

# 05: PR aus einem Arbeitsstand erstellen

**What to build:** Die Anlage nach start-pr mit dem aktuellen Arbeitsstand und einer optionalen Auswahl aus seinem Umfang beginnen.

**Type:** task

**Blocked by:** 01, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der erste Prompt bestimmt editierbare Vorschläge. Der Wechsel des PRs erhält Eingabeentwürfe und laufende Sessions. Planungsmodus besitzt kein Code-Schreibziel.
- [ ] Erst das Absenden im neuen Arbeitsstand legt in einem Vorgang Stand, Haupt-Worktree und genau einen unveröffentlichten Draft an. Auch bei GitHub-Verbindung erfolgen weder Push noch Veröffentlichung. Fehler und Wiederholung sind für jeden Teilschritt getestet.
- [x] Die Startseite zeigt immer zuerst den Chat-Composer, dann Historie, zugehörige PRs und Änderungen. Leerzustände behalten diese Reihenfolge. Die angezeigte Arbeitskopie ist erkennbar.
- [x] Im leeren und im belegten Stand ist PR erstellen erreichbar. Der Composer zeigt Ziel und Basis. Eine Veröffentlichung ist eine eigene Aktion.
- [x] Nach Bestätigung verweist der neue Record auf den Stand. Die neue Session öffnet sich direkt. Der PR erscheint in beiden Listen.
- [x] Abbruch vor Bestätigung bleibt folgenlos. Nach Teilerfolg setzt ein erneuter Versuch ohne doppelte Records oder Worktrees fort. Die lokale Anlage funktioniert ohne GitHub.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 5–24.

2026-12-21 · Welle 1 · 03d4dab95 · Composer, Einstiege aus Board und Chat sowie kontrollierter Start und Wiederanlauf. Die Session-Tests verwenden einen Ersatzanbieter. Den echten Start nur in einem freigegebenen Testprojekt prüfen. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Einzelne Startfehler und Wiederholung sind getestet. Die vollständige Fehlermatrix mit echtem Anbieter steht aus.
