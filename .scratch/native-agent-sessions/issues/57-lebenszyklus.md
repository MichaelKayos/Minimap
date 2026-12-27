---
stage: verify
---

# 57: M15 · Verknüpfungen und Lebenszyklus steuern

**What to build:** Vorhaben optional anbinden und ihren Zustand unabhängig von laufenden Sessions verwalten.

**Type:** task

**Blocked by:** 54

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Freies Vorhaben sowie mehrere Feature-, Ticket- und Branchbezüge prüfen. Branchwechsel oder Entfernen eines Worktrees löscht keinen Stand. Veraltete Dateien vor Nutzung kennzeichnen.
- [x] Aktiv, pausiert, abgeschlossen und archiviert als Wort zeigen. Pause erlaubt manuelle Bearbeitung, sperrt automatische und Agentenänderungen und beendet keine Session.
- [x] Abgeschlossene Vorhaben erst nach Wiederaufnahme editieren. Archiv nur separat durchsuchen, Wiederherstellung respektiert den vorherigen Zustand.
- [x] Neue Quellen bei Aktiv dynamisch, sonst fest vorbelegen. Bestehende Wahl bei einem Zustandswechsel erhalten.

## Comments

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D02, D11, D30, D31, D32, D33](../specs/m15-entscheidungen.md) · Dachkriterien 39.18, 39.39, 39.42

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 6 (c4685c89b bis 4155ff4a0, Merge 7666da72f), Prüfung am Ende. Manuelle Wiederverknüpfung bei unklarer Bindung (offen aus 49) ist enthalten. Die Wahl je Quelle speichert erst 63; hier ist nur die Vorbelegung nach Zustand gebaut. Endgültiges Löschen baut 72.

18.12.2026 · Gesamtprüfung: Nacharbeit: 1266df31d (Git-Referenzen über einen gemeinsamen Leser), 4d4f7c3ab („Schreibzugriff ruht“ am Chat bei pausiertem Schreibziel, S-56/S-63), 9b19bf99f (Zurück/Vor zu archivierten Ständen), 3f24f64d6 (Zustandswort als Menü). Alle Kriterien belegt. Grenze: Verknüpfungen lassen sich in abgeschlossenen Ständen ändern. Von Hand: S-63 mit zwei Fenstern (nur E2E). Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft.

20.12.2026 · CI unter Windows: Ein Ticket, das git mit core.autocrlf als CRLF auscheckt, galt in einer anderen Arbeitskopie als geändert. Die Fassung vergleicht den Text jetzt mit einheitlichen Zeilenenden (`link-files.ts`, Test `link-files.test.ts`).
