---
stage: build
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 56: Workspace-Vertrag und persistente Bibliothek

**What to build:** Workspace-Vertrag und persistente Bibliothek, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 5 und 6 B. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [ ] Der bestehende Layout-Vertrag akzeptiert v1-Lesestände. Dauerhafte freie Plätze und feste Geometrie werden optional ergänzt.
- [ ] Geometrievorlagen ohne Inhaltsreferenzen gelten profilweit. Benannte Ansichten mit Inhaltsreferenzen, Fokus und Anteilen gelten je Umgebung.
- [ ] Valibot prüft Grenzen und gespeicherte Einträge. Atomare Änderungen je ID melden Schreibfehler und bewahren die letzte gültige Fassung. Unabhängige Einträge überschreiben sich nicht.
- [ ] Tests decken v1, freie Plätze, ungültige Einträge und Schreibfehler ab.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 5ee9d941, 97ef991c, bcba3ae3; gebaut in Welle 1, Prüfung am Ende.
