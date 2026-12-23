# 39: Mehrfachinstanz: eine Aufgabe für jedes Element einer Liste

**What to build:** Eine Agentenaufgabe, Promptaufgabe oder ein Aufruf läuft „für jedes Element von <Liste>“ (etwa Tickets einer Welle, Perspektiven eines Reviews) mit einer Grenze gleichzeitiger Instanzen und einer Join-Regel (alle, erste erfolgreiche, Quorum). Der Monitor zeigt die Instanzen als Zeilen.

**Type:** task

**Blocked by:** 41, 44

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E3 · Befunde F18 · Einstieg `src/shared/workflows/model.ts` (Einstellungen), Engine unter `src/main/workflows/`, `monitor/RunMonitor.vue`

## Abnahmekriterien

- [ ] Eine Aufgabe kann als Mehrfachinstanz über eine Liste aus Eingabe oder Ausgabe eines Vorgängers markiert werden; das Element steht in der Aufgabe als Variable bereit.
  - Prüfung: standard · Modell- und Engine-Test mit drei Elementen · manual
- [ ] `maxParallel` begrenzt gleichzeitige Instanzen; weitere warten mit dem Wort „wartet“.
  - Prüfung: standard · Engine-Test mit Grenze 2 und vier Elementen · manual
- [ ] Die Join-Regel (alle, erste erfolgreiche, Quorum n) entscheidet, wann der Fluss weiterläuft; abgebrochene Instanzen werden beendet, nicht vergessen.
  - Prüfung: review · Engine-Test je Regel · manual
- [ ] Der Knoten zeigt „× n“; der Monitor listet jede Instanz mit Element, Statuswort und „Session öffnen“.
  - Prüfung: standard · Komponententest · manual
- [ ] Ausgaben der Instanzen werden je Element gesammelt und haben eindeutige Namen.
  - Prüfung: standard · Engine-Test · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E3). Offen vor dem Bau: Fester Satz von Join-Regeln; ob Mehrfachinstanz auch für Mensch-Aufgaben gilt; Verhältnis zur festen Parallel-Verzweigung (beide behalten?). Prüftiefen sind Vorschläge.
