---
stage: verify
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

- [x] Vor der Änderung plant der Wechsel Zielpositionen, Fokus, Anteile, tatsächliche Abgänge und ID-Erhalt.
- [x] Mehrere Datei- und Canvas-Entscheidungen werden vor Speichern oder Verwerfen gesammelt. Abbruch lässt Entwürfe, Verlauf, Zoom und Fokus intakt.
- [x] Layoutwechsel löst Terminalansichten unter Erhalt der laufenden Prozesse. Keine Zielauswahl startet einen Prozess.
- [x] Veraltete Pläne dürfen nicht übernommen werden. Umordnung und Zurück/Vor erhalten Zielanteile und Laufzeit-IDs.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 67c7b4f7, 821701f7; gebaut in Welle 1, Prüfung am Ende.

- 2026-12-11 – npm run check grün mit 7880 bestandenen Tests in 652 Dateien und 31 plattformbedingten Überspringern. npm run quality:change -- --base 18d48160 grün ohne neue Befunde. npm run build:e2e grün.
- Fake Electron unter Windows: Im vollen Lauf 171 bestanden, 16 fehlgeschlagen und drei nicht ausgeführt. Beide vorübergehenden Fehler und die drei nicht ausgeführten Fälle wurden separat wiederholt. Über alle 190 Fälle sind 174 bestanden und 16 gleichartig auf der PR-Basis 18d48160 fehlgeschlagen. Alle vier Workspace-Fälle sind im vollen Lauf und mit Aufnahmen bestanden.
- 67c7b4f7, 821701f7, b995c48e und c30a429b. Von Hand bleiben der Wechsel mit echten PTYs und eine geänderte Canvas, auch wenn gleichzeitig mehrere Rückfragen anstehen.
