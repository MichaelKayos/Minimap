---
stage: build
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 59: Arbeitsanordnung, Vorlagendraft und benannte Ansichten

**What to build:** Arbeitsanordnung, Vorlagendraft und benannte Ansichten, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** 56, 57

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 3–6 C/D/E. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [ ] Die aktive Ansicht, unbenannte Arbeitsanordnung und angewandte Vorlage haben getrennte Arbeitsstände. Anlegen einer View kopiert den aktiven Stand.
- [ ] Speichern, Wechseln, Umbenennen, Duplizieren und Löschen verwenden stabile IDs. Aktive Ansicht merkt nur eigene Änderungen. Auswahl der bereits aktiven Ansicht lässt Zoom und Arbeit stehen.
- [ ] Anwenden übernimmt Inhalte baumgeordnet nur bei ausreichender Kapazität, oder öffnet leere Plätze. Ein geänderter Vorlagenentwurf wird durch eine bewusste Auswahl geschützt.
- [ ] Wiederherstellung liest Altstände, erhält Fokus und Anteile. Fehlende Inhalte bleiben mit füllbarem Platz ohne Start; fehlende Referenzen überstehen automatische Speicherung.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 8f3ebc17, a1240da3; gebaut in Welle 2, Prüfung am Ende.
