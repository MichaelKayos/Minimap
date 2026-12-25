# 55: Erweiterungen, nur der Mensch: Vertrauen, Neustart, Entwicklungsordner und Aufruf einer MCP-Erweiterung

**What to build:** Den Erweiterungen eines Ordners vertrauen, das Vertrauen zurücknehmen, mit oder ohne Nutzer-Erweiterungen neu starten, den Entwicklungsordner wählen und den Aufruf einer MCP-Erweiterung bestätigen sind Operationen, die das Tor nur vom Fenster annimmt.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 61

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 87, 128, 130, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (4): `userExtensions.trust`, `userExtensions.revokeTrust`, `userExtensions.restart`, `extensionDevelopment.chooseFolder`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-erweiterungen.md), Gruppe ER-3. Sechs Operationen: `review` und `call` aus `extensions.execute` kommen dazu; der Eintrag selbst steht bei 61. Der Bereich hat keine rein schreibende Gruppe; dieses Ticket trägt darum die Nummer des früheren Tickets „schreibend im Katalog“.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `review` und `call` aus `extensions.execute` sind zwei Operationen nur für den Menschen (E128): Die Bestätigung ist die Erteilung; Einmal-Token und `confirmed: true` bleiben Pflicht (E116).
  - Prüfung: critical · Test je Art von Aufrufer; Test ohne Token und ohne `confirmed: true` · manual
- [ ] `extensionDevelopment.chooseFolder` nimmt keinen Pfad als Argument: Die Operation öffnet den Ordnerdialog im rufenden Fenster und antwortet ohne Fenster mit `no-window` (E128).
  - Prüfung: critical · Test: Ein Pfad in der Eingabe lässt das Schema nicht zu; Test im Zusammenbau ohne Fenster · manual
- [ ] `userExtensions.restart` läuft über den Ablauf zum Beenden der App: Laufende Sessions und Ungespeichertes führen zur selben Rückfrage wie beim Beenden.
  - Prüfung: standard · Bestehende Tests des Neustarts laufen · manual

## Comments
