# 126: App lesen: Status der Anbieter, Fehler der Kern-Erweiterungen, Sprache und zuletzt geöffnete Umgebungen

**What to build:** Der Status der Anbieter, die fehlgeschlagenen Kern-Erweiterungen, die Sprache der App und die zuletzt geöffneten Umgebungen sind über Fenster, CLI und MCP lesbar.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 128, 122

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 130, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (5): `app.claudeStatus`, `app.providersStatus`, `app.pluginFailures`, `app.language`, `environments.recent`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-app-fenster-layout.md), Gruppe AP-1. Vier Operationen. `app.claudeStatus` und `app.providersStatus` gehören fachlich zum Bereich Anbieter, `app.pluginFailures` zum Bereich Erweiterungen; das Ticket bleibt hier, weil die Einträge im Vertrag `app` liegen. Alle 17 Einträge des Browsers und 34 dieses Vertragsbereichs bleiben beim Fenster (E122, E129); die Liste dazu baut 132.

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
- [ ] `app.language` fällt auf `settings.get` aus 122 (Schlüssel der Sprache), `app.language-changed` auf `settings.watch`; es entsteht keine eigene Operation.
  - Prüfung: standard · Test: Die Route des Fensters liefert denselben Wert wie `settings.get` · manual
- [ ] Die Operationen gelten für das ganze Profil: Sie antworten jedem Aufrufer, der die Stufe der Tabelle in mindestens einem Ordner hat, und `environments.recent` nennt einem anderen Aufrufer als dem Besitzer nur seine Ordner.
  - Prüfung: critical · Test mit einem Aufrufer, der zwei von drei Ordnern hält · manual

## Comments
