# 24: Interaktionen sicher exportieren

**What to build:** Exportiere einen geprüften Stand lokal in vier Formaten. Prüfe Ausgabedaten auf private Inhalte, Berechtigungen und unveränderte Zieldateien nach Abbruch.

**Type:** task

**Blocked by:** 23, 29, 31

**Status:** needs-triage

Plan: [Q35, Q40, E2–3, Q81](../specs/entscheidungen.md) · [Auftrag 24](../specs/uebergabe.md#auftrag-24) · [Rechte und Isolation](../specs/sicherheit.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] HTML, PDF, PNG und JSON geben den gewählten Stand wieder. Projekte erhalten Dateien nur nach explizitem Export.
- [ ] Tests belegen, dass keine aktiven SDK-Zugänge oder Rechte exportiert werden. Aktive Inhalte sind gekennzeichnet.
- [ ] Abbruch lässt bestehende Dateien unverändert. Offline-Grenzen werden vorab benannt.
- [ ] PDF, HTML und JSON verwenden denselben Berichtsstand. Private Quizantworten und Lösungsschlüssel werden ohne ausdrückliche Auswahl nicht exportiert.

## Comments
