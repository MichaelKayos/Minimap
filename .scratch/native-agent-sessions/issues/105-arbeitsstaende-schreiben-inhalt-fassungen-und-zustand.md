# 105: Arbeitsstände schreiben: Inhalt, Fassungen und Zustand

**What to build:** Ein Aufrufer mit `control` legt Arbeitsstände an, ändert ihren Inhalt, setzt ihren Zustand, benennt Meilensteine und stellt frühere Fassungen wieder her.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 107

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (7): `workContexts.create`, `workContexts.update`, `workContexts.saveDraft`, `workContexts.discardDraft`, `workContexts.setState`, `workContexts.mark`, `workContexts.restore`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe WS1. Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. `workContexts.saveDraft` und `workContexts.discardDraft` stehen nach der Erhebung hier (Hinweis H1); A2 nennt Entwürfe als fensterprivat, E122 dazu aber nur die Entwürfe von Vorschau und Inbox-Chat. Archiviert wird mit `workContexts.setState`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Ein `minimap-agent` wird von jeder Operation der Gruppe mit einem geschlossenen Grund abgewiesen (106, E120); `external` handelt als Nutzer mit seiner Stufe.
  - Prüfung: critical · Test je Operation mit `minimap-agent` und mit `external` · manual
- [ ] `workContexts.update` schreibt gegen die gelesene Revision: Ein Widerspruch bleibt als Konflikt erhalten und überschreibt nichts. `workContexts.restore` legt eine neue Revision an, seither Geändertes wird zum Konflikt. `workContexts.create` legt mit derselben Vorgangs-ID nur einmal an.
  - Prüfung: critical · Test mit zwei Schreibern auf derselben Revision; Test mit wiederholter Vorgangs-ID · manual
- [ ] Gespeicherte Arbeitsstände alter Form bleiben lesbar und schreibbar (A28).
  - Prüfung: critical · Test mit Daten alter Form unter `fixtures/` · manual

## Comments
