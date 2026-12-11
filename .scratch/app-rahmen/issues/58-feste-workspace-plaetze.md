---
stage: build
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

- [ ] Freie feste Plätze nehmen vorhandene Sessions, Shells und Dateien per Picker und mittigem Drop auf. Neue Sessions und Shells starten im vorgesehenen Platz.
- [ ] Überlauf wird vor dem Start erkannt. Ein festes Layout fügt nur nach ausdrücklichem Wechsel zur freien Form weitere Felder hinzu.
- [ ] Schließen leert belegte feste Plätze. Leere Plätze werden nur in der Arbeitskopie geschlossen. Ein erneutes Öffnen stellt die Vorlagenform wieder her.
- [ ] Kanten-Drops und Verschieben in freien Layouts bleiben wirksam. Datei auf Terminalmitte fügt @Pfad ein. Verspätete Auswahl oder Starts belegen kein fremdes Feld.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: 6855f8ab, 0199e312; gebaut in Welle 2, Prüfung am Ende.
