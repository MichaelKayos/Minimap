# 77: Die Ordner des Hauptprozesses als Funktionen mit Einstiegsdatei

**What to build:** Die Ordner des Hauptprozesses als Funktionen mit Einstiegsdatei.

**Type:** task

**Blocked by:** [codebase-quality/75](75-ein-besitzer-je-grenze.md), [technik/169](../../technik/issues/169-electron-aus-der-huelle.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.8, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** Jeder Ordner unter `src/main` (außer `app`, `ports`, `adapters`, `ipc`, `page`) ist eine Funktion mit einer Einstiegsdatei; andere Ordner importieren nur diese. Die zwei Zyklen (`windows` ↔ `quit`; `sessions` → `terminal` → `rename` → `sessions`) werden aufgelöst. Geprüft durch fallow (eine Zone je Ordner) nach Paket 0.4. Kein Umzug nach `features/`: entschieden am 9. Dezember 2026, siehe `technik/135`.

## Abnahmekriterien

- [ ] Die Zahl tiefer Importe über Ordnergrenzen (heute etwa 80) ist null oder steht als fallende Liste fest.
- [ ] Kein Zyklus zwischen Ordnern; ein Test mit erfundener Datei zeigt, dass die Regel greift.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
