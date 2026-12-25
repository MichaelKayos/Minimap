# 104: Arbeitsstände lesen: Stände, Fassungen, Struktur und Verknüpfungen

**What to build:** Ein Aufrufer liest die Arbeitsstände seines Ordners mit Inhalt, Fassungen, Struktur, Rechten, Verknüpfungen, Zuordnungen und offenen Vorschlägen.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 106

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 120, 146, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (15): `workContexts.list`, `workContexts.read`, `workContexts.revision`, `workContexts.history`, `workContexts.drafts`, `workContexts.access`, `workContexts.structure`, `workContexts.archive`, `workContexts.links`, `workContexts.relinkChoices`, `workContexts.milestones`, `workContexts.compare`, `workContexts.assignments`, `workContexts.sessions`, `workContexts.contributions`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-arbeitsstaende.md), Gruppe WL1. Die Erhebung ordnet die Einträge nach Name, Kommentar und Route ein, nicht nach dem Dienst `src/main/work-contexts/`; das Kriterium „am Dienst bestätigt“ trägt hier die ganze Einordnung. `workContexts.drafts` steht nach der Erhebung hier (Hinweis H1); A2 nennt Entwürfe als fensterprivat, E122 dazu aber nur die Entwürfe von Vorschau und Inbox-Chat. `workContexts.relinkChoices` nennt Namen anderer Projekte des Profils, `workContexts.contributions` ist laut Kommentar nur für den Nutzer gedacht.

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
- [ ] Kein Eintrag wird ein Strom: Die Ereignisse des Bereichs nennen nur Kennung und Zeit. Jede Operation antwortet mit dem Ergebnis; das Beobachten läuft über den Ereigniskatalog (agenten-zugriff/42).
  - Prüfung: standard · Test: Änderung, Ereignis, erneutes Lesen liefert die neue Fassung · manual
- [ ] `workContexts.archive` liest nur die Liste der archivierten Stände, und die Kennung der Operation sagt das. `workContexts.links` nennt den Zustand in der Arbeitskopie, die das Argument nennt, nicht in der eines Fensters.
  - Prüfung: standard · Test ohne Fenster mit zwei Arbeitskopien · manual

## Comments
