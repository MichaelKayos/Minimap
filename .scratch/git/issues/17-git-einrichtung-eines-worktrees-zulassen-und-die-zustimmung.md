# 17: Git: Einrichtung eines Worktrees zulassen und die Zustimmung entziehen, nur der Mensch

**What to build:** Die Befehle der Einrichtung eines Worktrees zulassen und die Zustimmung entziehen sind Operationen, die das Tor nur vom Fenster annimmt; das Zulassen ist vom Vorbereiten getrennt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 16, 11

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 123, 132, 146, 97, 107

**Anforderungen:** A2, A4, A23, A28

Einträge (1): `git.revokeSetupApproval`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-git.md), Gruppe G4. Präfix der Operationen: `git.*` (E146). Abweichung von der Reihenfolge „schreibend vor nur der Mensch“: Diese Gruppe steht vor 18, weil die Vorbereitung ohne `approved` sonst im Fenster nichts mehr zulassen könnte.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Eine neue Operation nimmt die Liste der Befehle und merkt die Zustimmung für den Ordner (heute `approved` in `git.prepareWorktree`). E123 nennt sie `git.approveSetup`; sie führt nichts aus.
  - Prüfung: critical · Test: Zustimmung gemerkt, kein Prozess gestartet; Test je Art von Aufrufer · manual
- [ ] `git.prepareWorktree` nimmt kein `approved` mehr. Das Fenster erteilt nach „Ausführen“ zuerst die Zustimmung und ruft dann die Vorbereitung, die nur noch die Befehle ausführt; der Ablauf im Fenster bleibt.
  - Prüfung: critical · Schema im Diff; bestehende Tests der Vorbereitung laufen; die betroffenen E2E-Journeys · manual
- [ ] Die Zustimmung trägt Rechte (E132): Sie liegt nur im Profil, und ist sie unlesbar, gilt kein Befehl als zugelassen (A28).
  - Prüfung: critical · Test mit unlesbarer Datei: Die Vorbereitung antwortet `approval` und startet keinen Prozess · manual

## Comments
