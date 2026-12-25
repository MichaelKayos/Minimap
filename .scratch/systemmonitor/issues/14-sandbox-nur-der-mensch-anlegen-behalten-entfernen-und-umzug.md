# 14: Sandbox, nur der Mensch: anlegen, behalten, entfernen und Umzug abbrechen

**What to build:** Eine Sandbox anlegen, eine verwaiste Sandbox an einen Ort verschieben, eine Sandbox löschen und den Umzug beim Beenden abbrechen sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 13

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 87, 130, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (5): `sandbox.create`, `sandbox.createBeside`, `sandbox.keepOrphan`, `sandbox.remove`, `sandbox.stopMoving`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-uebrige.md), Gruppe UE-2. Vier Operationen aus fünf Einträgen. E130 nennt „Sandboxes anlegen und entfernen“; `keepOrphan` und `stopMoving` wirken ebenso auf das ganze Profil und gehen darum nur vom Besitzer aus (Abschnitt „Ein Tor, ein Rechtemodell“, A11).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `sandbox.create` wird geteilt: Die Operation legt die Sandbox an und liefert den Pfad; das Öffnen im Fenster bleibt beim Fenster, und `sandbox.createBeside` ruft dieselbe Operation.
  - Prüfung: standard · Test: Anlegen ohne Öffnen liefert den Pfad; bestehende Tests beider Einträge laufen · manual
- [ ] `sandbox.keepOrphan` wird geteilt: Der Ordnerdialog bleibt beim Fenster, und die Operation verschiebt die verwaiste Sandbox an das Ziel, das sie als Argument bekommt.
  - Prüfung: critical · Test mit einem Ziel als Argument; Test mit einem Ziel, an dem schon etwas liegt · manual
- [ ] `sandbox.remove` fragt die Fenster der Sandbox nach Ungespeichertem; sagt eines Nein, antwortet die Operation mit `cancelled`, und nichts ist gelöscht.
  - Prüfung: critical · Test mit Ungespeichertem in einem Fenster der Sandbox · manual

## Comments
