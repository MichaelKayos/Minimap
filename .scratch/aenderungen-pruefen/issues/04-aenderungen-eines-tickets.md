---
stage: verify
---

# 04: Änderungen eines Tickets öffnen

**What to build:** Ticket und Worktree auflösen und die Daten samt Dateiliste als einbindbare Ansicht bereitstellen. verified-delivery/04 bindet sie in den Hauptbereich ein.

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q11, Q21, Q28. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Das Ticket findet seinen Worktree über die bestehende Verknüpfung von Ticket, Session und Worktree; hat es mehrere, wählt der Nutzer, der neueste steht oben.
- [x] Nur Tickets mit Worktree (Q11): ohne Worktree oder ohne bekannte Basis zeigt die Ansicht „Kein Worktree“ bzw. „Basis unbekannt“ und keine Liste, die vollständig wirkt.
- [x] Eine reine Funktion berechnet Datei- und Zeilensummen für genau den angezeigten Vergleich. Bei unbekannter Grundlage liefert sie den Grund statt Nullwerten. Filter verändern diese Gesamtsumme nicht.
- [x] Unit-Tests für die Zuordnung Ticket → Worktree und die Komponente.
- [x] Das Modul lässt sich im Komponententest mit einem Ticket aufrufen, ohne eine spätere Prüfseite zu importieren. Aus zwei Worktrees öffnet es nur die gewählte Quelle.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · fb719efa4 · gebaut in Welle 4, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
