---
stage: verify
---

# 26: Technischen Schreibschutz für Review durchsetzen

**What to build:** Eine prüfbare Startbedingung für die unabhängige Review bereitstellen. Ein Prompt allein genügt nicht.

Plan: [Prüfen und Abnehmen](../spec.md), Q4, Q39, Q74. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vor dem Start die tatsächlich verfügbaren Rechte des Providers prüfen. Das Profil read-only aus src/main/sessions/automation-run.ts nur verwenden, wenn es Änderungen an Projekt, Ticket und Konfiguration sowie indirekte Schreibwege technisch ausschließt.
- [x] Explizit nur die freigegebenen Leseoperationen anbieten. Keine schreibenden Tools oder freien Befehle. Bei unzureichendem Schutz, fehlender Freigabe oder Widerruf keinen ungeschützten Ersatz starten.
- [x] Tests mit isolierten Fixtures prüfen abgelehnte Schreibversuche und unveränderte Dateien, verweigerte Tools, verweigerten Start bei unzureichendem Provider und einen erlaubten Leseweg.
- [x] Die Startgrenze vor und nach Tool-Freigaben im Hauptprozess prüfen. Review-Ausgaben über einen getrennten, validierten Ergebnisweg zurückgeben. Die prüfende Session erhält keinen schreibenden Zugriff auf das Ticket.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 897cf7886 · gebaut in Welle 3, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md). Schreibschutz mit einem echten Anbieter separat prüfen.
- 2026-12-17 Review-Befund behoben: Test mit isolierter Fixture: Schreibanfragen verworfen, Dateien unverändert, --tools leer (008eac322)
- 2026-12-17 Review-Befund behoben: Aufräumen des Temp-Ordners ist best effort und verwirft kein fertiges Ergebnis (ac1f31423)
- 2026-12-17 Review-Befund behoben: kein Pin auf 2.1.346 mehr, die werkzeuglose Review prüft ihre Optionen per `--help`; fehlt eine, zeigt die Review „Nicht verfügbar: CLI-Version“ und versucht es nach einem CLI-Wechsel neu (4a4e2970a, e15d38651)
