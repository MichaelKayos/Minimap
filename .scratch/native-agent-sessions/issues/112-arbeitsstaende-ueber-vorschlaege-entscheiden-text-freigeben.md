# 112: Arbeitsstände: über Vorschläge entscheiden, Text freigeben, Ordner an ein Projekt binden (nur der Mensch)

**What to build:** Über Vorschläge von Agenten entscheiden, abgeleiteten Text freigeben und den Ordner an ein Projekt binden stehen mit dem Merkmal im Katalog, und das Fenster ruft sie durch das Tor.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 111

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A23

Einträge (5): `workContexts.acceptSuggestion`, `workContexts.rejectSuggestion`, `workContexts.reopenSuggestion`, `workContextDerivations.release`, `workContexts.relink`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe keine (dort offen, Fragen W2 bis W4). Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. Die Erhebung führt die fünf Einträge als offen; E120 hat entschieden: Nur der Mensch entscheidet über Vorschläge von Agenten, gibt abgeleiteten Text frei und bindet den Ordner an ein Projekt.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation trägt das Merkmal „nur der Mensch“: Das Tor nimmt sie nur von `owner` an und weist jeden anderen Aufrufer ab, auch mit `control`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer · manual
- [ ] `workContextDerivations.release` gibt genau den gesehenen Text frei: Die Prüfsumme des Gesehenen ist Pflichtargument. Weicht der Text ab, antwortet sie mit einem geschlossenen Grund und gibt nichts frei.
  - Prüfung: critical · Test mit geändertem Text · manual
- [ ] `workContexts.acceptSuggestion` übernimmt den Vorschlag als neue Revision; `workContexts.rejectSuggestion` und `workContexts.reopenSuggestion` ändern den Inhalt des Stands nicht.
  - Prüfung: standard · Test je Operation · manual
- [ ] `workContexts.relink` bindet den Ordner an ein bekanntes oder neues Projekt; danach sieht der Ordner nur Bestand und Freigaben dieses Projekts.
  - Prüfung: critical · Test mit zwei Projekten · manual

## Comments
