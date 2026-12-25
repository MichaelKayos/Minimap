# 34: Autopilot, nur der Mensch: Konfiguration, Fortsetzen und Stapel für Pull Requests

**What to build:** Nur der Mensch speichert die Konfiguration des Autopiloten, setzt nach „angehalten“ fort, startet den Stapel für einen Pull Request und speichert dessen Modus; das Fenster ruft dafür durch das Tor.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 33

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 118, 143, 146, 151, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (4): `autopilot.saveConfig`, `autopilot.resume`, `autopilot.prStart`, `autopilot.savePrOptions`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-autopilot.md), Gruppe „nur Mensch“ und AP-F1 bis AP-F3 (keine Gruppe der Erhebung). Nach E146 tragen die Operationen das Präfix `autopilots.*`, neben `autopilots.list`, `events`, `propose` und `withdraw` aus Pull Request #333; die Tabelle nennt noch `autopilot.*`. `resume`, `prStart` und `savePrOptions` stehen in der Tabelle als offen (AP-F1 bis AP-F3); E118 hat „nur der Mensch“ entschieden. Nach E132 tragen die Konfiguration und der Modus für Pull Requests Rechte; ihr Umzug in die Einstellungsschicht und der strengste Wert (E133) gehören zu Schritt 7, nicht hierher. `workflowRuns.activate` liegt im Bereich Board und bleibt nur für den Menschen (E151). `prStart` und `savePrOptions` sind nach Kommentar und Route eingeordnet, ohne Blick in den Dienst.

**Wartet auf:** Pull Request #333 in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] Die benannte Ausnahme bleibt der Befehl `minimap autopilot <Ordner>` am Terminal (A3, E98): Er schaltet den Autopiloten für den Ordner ein, obwohl kein Fenster ruft.
  - Prüfung: critical · Test: der Befehl schaltet ein; dieselbe Operation von `external` mit `control` wird abgewiesen · manual
- [ ] `autopilot.saveConfig` bleibt ein Eintrag und wird nicht geteilt: Schalter, Rechteprofil, Anbieter, Modell und `concurrency` schreibt nur der Mensch.
  - Prüfung: critical · Test: jedes Feld von `external` mit `control` abgewiesen · manual
- [ ] `autopilot.prStart` prüft weiter gegen die gespeicherten Optionen (`admission`) und startet nichts, was der gespeicherte Modus nicht zulässt; `autopilot.resume` hebt „angehalten“ und das Warten auf ein Limit ohne Zeitpunkt auf.
  - Prüfung: standard · Bestehende Tests des Autopiloten laufen; Test je Modus mit dem Fake-Anbieter · manual

## Comments
