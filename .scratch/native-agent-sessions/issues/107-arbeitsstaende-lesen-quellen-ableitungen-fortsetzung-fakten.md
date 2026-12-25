# 107: Arbeitsstände lesen: Quellen, Ableitungen, Fortsetzung, Fakten, MCP-Bindungen, Austausch und Löschumfang

**What to build:** Ein Aufrufer liest, was die sieben Nebenverträge der Arbeitsstände zeigen: Quellen einer Session, Ableitungen, Grundkontext und Bindungen, Fakten, MCP-Bindungen und die Vorschauen von Austausch und Löschung.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 104

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (12): `workContextSources.list`, `workContextSources.preview`, `workContextDerivations.list`, `workContextContinuations.material`, `workContextContinuations.list`, `workContextEvents.facts`, `workContextMcp.bindings`, `workContextMcp.available`, `workContextExchange.preview`, `workContextExchange.importPreview`, `workContextDeletion.scope`, `workContextDeletion.store`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe WL2. Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. `workContextSources.list` nennt wählbare Stände aller Projekte; ob das auch für `external` gilt, klärt die Bestätigung am Dienst. Gehen die Werkzeuge der Arbeitsstände im Server `minimap` auf, entfallen die Einträge von `workContextMcp` voraussichtlich (Hinweis H2 der Erhebung); das entscheidet nicht dieses Ticket.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Ein `minimap-agent` wird von jeder Operation der Gruppe mit einem geschlossenen Grund abgewiesen (106, E120); `external` handelt als Nutzer mit seiner Stufe.
  - Prüfung: critical · Test je Operation mit `minimap-agent` und mit `external` · manual
- [ ] `workContextMcp.bindings` gibt anderen Aufrufern als dem Besitzer kein Feld `config`: Der Pfad führt zur Datei für `--mcp-config`, in der das Token steht.
  - Prüfung: critical · Test: Antwort für `external` ohne `config` · manual
- [ ] `workContextExchange.preview`, `workContextExchange.importPreview` und `workContextDeletion.scope` liefern die Bindung an das Gesehene (`expect`, `scope`), die die schreibenden Operationen aus 110 als Pflichtargument verlangen.
  - Prüfung: standard · Test: Vorschau lesen, dann mit ihrer Bindung schreiben · manual

## Comments
