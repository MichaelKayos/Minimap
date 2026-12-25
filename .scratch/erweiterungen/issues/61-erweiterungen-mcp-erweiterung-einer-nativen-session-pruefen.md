# 61: Erweiterungen: MCP-Erweiterung einer nativen Session prüfen, auflisten und abbrechen

**What to build:** Ein Aufrufer prüft die MCP-Erweiterung einer nativen Session, listet ihre Werkzeuge auf und bricht einen offenen Ablauf ab, über Fenster, CLI und MCP.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 60, sessions/72, sessions/82

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 128, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (1): `extensions.execute`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-erweiterungen.md), Gruppe ER-3 (Frage E1). Die Operationen gehören fachlich zu den nativen Sessions (E128); das Ticket bleibt hier, weil der Eintrag im Vertrag der Erweiterungen liegt.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Der Sammeleintrag wird je Aktion eine Operation (E116, E128): `inspect` und `list` lesend ab `see`, `cancel` schreibend mit `control`; `review` und `call` baut 55.
  - Prüfung: standard · Test je Aktion und Stufe · manual
- [ ] Heute muss die Session dem Fenster gehören; als Operation muss sie zum Ordner des Aufrufers gehören, sonst antwortet jede Aktion mit einem geschlossenen Grund.
  - Prüfung: critical · Test mit einer Session aus einem zweiten Ordner · manual

## Comments
