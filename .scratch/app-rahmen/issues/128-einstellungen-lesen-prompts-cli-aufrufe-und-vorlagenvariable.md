# 128: Einstellungen lesen: Prompts, CLI-Aufrufe und Vorlagenvariablen

**What to build:** Prompttexte mit Vorgabe und Zustand, die CLI-Aufrufe mit ihren Abweichungen, der abgesicherte Modus und die Beispielwerte der Vorlagenvariablen sind über Fenster, CLI und MCP lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 123

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 130, 134, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (4): `prompts.texts`, `cliCalls.preview`, `cliCalls.safeMode`, `templateVariables.example`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-einstellungen.md), Gruppe EI-2. Die Art `secret` baut 123. Fünf Operationen: Der Lese-Teil von `cliCalls.program` kommt dazu; der Eintrag selbst steht bei 130. Prompts und CLI-Aufrufe sind eigene Bestände und keine `settings.*`-Operationen (E131).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] Der lesende Teil von `cliCalls.program` ist eine eigene Operation ab `see` (E116); Wählen und Zurücksetzen baut 130.
  - Prüfung: standard · Test: Programm eines Anbieters lesen mit `see`, ohne `control` · manual
- [ ] Die Umgebungsvariablen eines CLI-Aufrufs sind Geheimnisse (E134): `cliCalls.preview` nennt einem anderen Aufrufer als dem Besitzer nur ihre Namen, nie ihre Werte.
  - Prüfung: critical · Test sucht den Wert einer Variablen in der Antwort, je Art von Aufrufer · manual
- [ ] `cliCalls.preview` füllt die Vorlagenvariablen aus der Umgebung des Aufrufers und setzt ohne Umgebung Platzhalter; `templateVariables.example` antwortet ohne Umgebung mit einem geschlossenen Grund statt mit einem Wurf.
  - Prüfung: standard · Test mit und ohne Umgebung · manual

## Comments
