# 39: Studio, nur der Mensch: Aufträge zustellen und Prüftab freigeben

**What to build:** Einen Auftrag an die Terminal-Session eines Prototyps zustellen und den Prüftab für eine Session freigeben oder die Freigabe widerrufen sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 38, sessions/71

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 92, 127, 97, 107

**Anforderungen:** A2, A4, A23, A24

Einträge (5): `studioHandoffs.send`, `studioHandoffs.apply`, `studioHandoffs.deliver`, `studioCheck.approve`, `studioCheck.revoke`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-3 (Frage S2) und Frage S3. Die Schreibreservierung je Session baut sessions/71.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Zustellen tippt in eine laufende Terminal-Session und geht darum nur aus dem Fenster (E92, E127). `studioHandoffs.send` und `apply` rufen im Fenster zuerst „Auftrag anlegen“ aus 31 und danach das Zustellen; `deliver` stellt einen zurückgehaltenen Auftrag zu.
  - Prüfung: critical · Test je Art von Aufrufer; bestehende Tests der Aufträge laufen · manual
- [ ] Das Zustellen geht weiter über den einen Weg in die Terminals (`terminals.beginPrompt`) und tippt nichts, solange ein anderer in die Session schreibt (A24); der Auftrag bleibt dann im Journal.
  - Prüfung: critical · Test mit einem zweiten Schreiber · manual
- [ ] `studioCheck.approve` erteilt einer Session für höchstens 15 Minuten das Recht, den Prüftab des rufenden Fensters zu steuern; `approve` und `revoke` brauchen ein Fenster und antworten ohne Fenster mit `no-window`.
  - Prüfung: critical · Test mit abgelaufener Freigabe; Test im Zusammenbau ohne Fenster · manual

## Comments
