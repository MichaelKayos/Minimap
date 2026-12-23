---
stage: verify
---

# 161: Inbox-Ansicht und Entwürfe aus IPC herauslösen

**What to build:** Entwürfe, Ansicht, Zurückstellungen, Hintergrundwahl und Vorlagen über fachliche Ports bereitstellen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] IPC-Routen und Inbox verwenden dieselben Operationen für Entwurf und Ansicht. Inaktive Inboxen erkennen bestehende Entwürfe.
- [x] Tests prüfen zwei Umgebungen, verschiedene IDs und Wiederöffnen mit unveränderten Vorlagen.
- [x] Schreibfehler melden keine erfolgreiche Änderung. Das Zustelljournal bleibt unabhängig.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Inbox- und Routentests prüfen getrennte Ordner, Ansichten, Entwürfe und gespeicherte Vorlagen. Der separate Journaladapter bleibt zuständig für Zustellungen.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
