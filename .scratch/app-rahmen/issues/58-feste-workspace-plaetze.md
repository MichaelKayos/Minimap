---
stage: verify
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 58: Feste Plätze füllen und schließen

**What to build:** Feste Plätze füllen und schließen, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** 56, 57

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 3 und 6 C/F. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [x] Freie feste Plätze nehmen vorhandene Sessions, Shells und Dateien per Picker und mittigem Drop auf. Neue Sessions und Shells starten im vorgesehenen Platz.
- [x] Überlauf wird vor dem Start erkannt. Ein festes Layout fügt nur nach ausdrücklichem Wechsel zur freien Form weitere Felder hinzu.
- [x] Schließen leert belegte feste Plätze. Leere Plätze werden nur in der Arbeitskopie geschlossen. Ein erneutes Öffnen stellt die Vorlagenform wieder her.
- [x] Kanten-Drops und Verschieben in freien Layouts bleiben wirksam. Datei auf Terminalmitte fügt @Pfad ein. Verspätete Auswahl oder Starts belegen kein fremdes Feld.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 6855f8ab, 0199e312; gebaut in Welle 2, Prüfung am Ende.

- 2026-12-11 – npm run check grün mit 7880 bestandenen Tests in 652 Dateien und 31 plattformbedingten Überspringern. npm run quality:change -- --base 18d48160 grün ohne neue Befunde. npm run build:e2e grün.
- Fake Electron unter Windows: Im vollen Lauf 171 bestanden, 16 fehlgeschlagen und drei nicht ausgeführt. Beide vorübergehenden Fehler und die drei nicht ausgeführten Fälle wurden separat wiederholt. Über alle 190 Fälle sind 174 bestanden und 16 gleichartig auf der PR-Basis 18d48160 fehlgeschlagen. Alle vier Workspace-Fälle sind im vollen Lauf und mit Aufnahmen bestanden.
- 6855f8ab, 0199e312, 4677aa22, ba4a1f0a und f01b82a7. Der Fake-Durchlauf bestätigt den Start mit Vertrauensfrage im gewählten Platz. Von Hand bleiben echte Worktree-Vorbereitung und Rückfragen mit laufenden Programmen.
