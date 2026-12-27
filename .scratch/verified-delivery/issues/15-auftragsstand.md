---
stage: verify
---

# 15: Ursprünglichen Auftrag beim Start sichern

**What to build:** Die vereinbarten Anforderungen und die freigegebene Entwurfsfassung für spätere Vergleiche versioniert im lokalen Prüfverlauf festhalten.

Plan: [Prüfen und Abnehmen](../spec.md), Q33, Q43. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Beim Start der Umsetzung aus Board oder Autopilot den bestätigten Auftrag vor dem ersten Schreibzugriff einmalig festhalten. Pro Umgebung, Ticket und Umsetzungsbeginn Kriterien, Beschlüsse, Referenzen, Commit und Inhaltshashes zuordnen. Eine Nacharbeit überschreibt das Original nicht.
- [x] Nur zugängliche Projektquellen über bestehende Ports lesen. Fehlt bei Altbeständen der ursprüngliche Stand, dies kenntlich machen. Den heutigen Stand nicht rückdatieren.
- [x] Eine reine Vergleichsfunktion unterscheidet ergänzt, entfernt und geändert. Wiederholte Überschriften oder mehrdeutige Zuordnungen erfordern Klärung.
- [x] Fixtures für zwei Ticketfassungen, Startwiederholung, fehlenden Prototyp und zwei Nacharbeiten belegen die Unveränderlichkeit.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 602215cd9, a1634ded2 · gebaut in Welle 2, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Alte Aufträge beim Sichern entfernt, Dateigröße begrenzt; erster Start bleibt maßgeblich (Q33) (0252e8e93)
