---
stage: build
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 57: Geplanter Layoutwechsel und Entwurfschutz

**What to build:** Geplanter Layoutwechsel und Entwurfschutz, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 3, 4 und 6 B/E. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [ ] Vor der Änderung plant der Wechsel Zielpositionen, Fokus, Anteile, tatsächliche Abgänge und ID-Erhalt.
- [ ] Mehrere Datei- und Canvas-Entscheidungen werden vor Speichern oder Verwerfen gesammelt. Abbruch lässt Entwürfe, Verlauf, Zoom und Fokus intakt.
- [ ] Layoutwechsel löst Terminalansichten unter Erhalt der laufenden Prozesse. Keine Zielauswahl startet einen Prozess.
- [ ] Veraltete Pläne dürfen nicht übernommen werden. Umordnung und Zurück/Vor erhalten Zielanteile und Laufzeit-IDs.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 67c7b4f7, 821701f7; gebaut in Welle 1, Prüfung am Ende.
