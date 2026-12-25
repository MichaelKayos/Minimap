# 32: Studio-Assistenten lesen: Interviews, Ideen, Personas und Forschungsnotizen

**What to build:** Interviews, Fassungen der Ideen, Personas mit ihren Belegen und Forschungsnotizen einer Umgebung sind über Fenster, CLI und MCP lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 30

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 127, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (5): `interviews.load`, `ideation.history`, `personas.list`, `personas.evidence`, `researchPool.list`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-5. Sechs Operationen: Der Lese-Teil von `personas.local` kommt dazu; der Eintrag selbst steht bei 37.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Der lesende Teil von `personas.local` ist eine eigene Operation ab `see` (E116); Setzen und Löschen des Entwurfs baut 37.
  - Prüfung: standard · Test: Entwurf lesen mit `see`, ohne `control` · manual

## Comments
