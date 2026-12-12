# 14: Worktree ohne Git (Kopie)

**What to build:** In Ordnern ohne Git legt Minimap einen Worktree als Kopie an (wo möglich per Copy-on-Write) und spielt die Änderungen später über einen Drei-Wege-Abgleich je Datei zurück.

**Type:** task

**Blocked by:** 03, 04, 11

**Status:** needs-triage

Plan: [spec.md](../spec.md), Abschnitt „Später“; Hintergrund in der [Recherche](../research/best-practices-2026-12-09.md), Abschnitt 3.

## Abnahmekriterien

- [ ] Kopie über denselben Port wie Git, als zweite Umsetzung; Oberfläche und Zustandswörter gleich, wo sie passen.
- [ ] Copy-on-Write auf APFS, btrfs/XFS und Dev Drive (ReFS); sonst volle Kopie mit Warnung zum Platzbedarf. Vorher gemessen: Klont `fs.cp` unter Electron auf macOS wirklich?
- [ ] Grundstand beim Anlegen; „Änderungen zurückspielen“ mit Drei-Wege-Abgleich je Datei und Anzeige der Konflikte.
- [ ] Geprüft: Löst eine Kopie ohne Git beim ersten Start die Vertrauensabfrage von Claude Code aus?
- [ ] Der Schalter sagt nicht mehr „Kein Git“, sondern bietet die Kopie an.

## Comments
