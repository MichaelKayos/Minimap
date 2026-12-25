# 17: Azure DevOps lesen: Verbindung, Backlog und Teams im Katalog

**What to build:** Verbindung, Backlog und Teams eines Ordners aus Azure DevOps sind über Fenster, CLI und MCP lesbar, auch ohne Fenster; dafür startet nie `az`.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 107, 122, 126, 146, 278

**Anforderungen:** A2, A4, A5

Die Anforderungen sind die des Plans der Zielarchitektur, nicht die des Plans „Azure DevOps lesen“ (`../specs/azure-devops-lesen.md`).

Einträge (6): `azure-devops.state`, `azure-devops.backlog`, `azure-devops.items`, `azure-devops.teams`, `azure-devops.watch`, `azure-devops.unwatch` aus `src/shared/contract/azure-devops.ts`; dazu das Ereignis `azure-devops.backlog-changed`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-azure-devops.md), Gruppe AZ-1. Präfix der Operationen: `azure-devops.*` (E146); die Namen in der Tabelle sind Vorschläge.

Geteilte Dateien mit 18: `src/main/ipc/plugins/azure-devops/index.ts`, `src/main/azure-devops/`, `src/shared/contract/azure-devops.ts`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und liest nur Daten dieses Ordners. Sie schreibt nichts, startet nie `az` und braucht weder Netz noch eine bestätigte Verbindung.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern; Test zählt die Aufrufe am Port `AzureDevOps`: null; Vergleich des Ordners vorher und nachher · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis oder einen Pfad der App-Daten.
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Der Stand des Backlogs ist als Ergebnis lesbar und als Strom mit Momentaufnahme und Änderungen; der Strom ersetzt `azure-devops.backlog-changed`, sein Abmelden `azure-devops.unwatch` (E126). Er trägt auch den Fortschritt eines Abrufs, den ein anderer begann.
  - Prüfung: standard · Test: Momentaufnahme, Änderung einer Datei von außen, Fortschritt eines Abrufs, Abmelden; das Ergebnis über `/mcp` · manual
- [ ] Die Rückfrage zu von Hand geänderten Dateien (`question`) und das gewählte Team (`chosen`) bekommt nur das Fenster. Keine Antwort und kein Rahmen des Stroms nennt sie einem anderen Aufrufer.
  - Prüfung: critical · Test mit offener Rückfrage und gewähltem Team je Art von Aufrufer · manual
- [ ] `azure-devops.items` nimmt ein Team und antwortet mit denselben Work Items, die die Seite dazu zeigt. Die Regel liegt einmal in `src/shared/azure-devops/` (heute `inTeam` in `src/renderer/src/azure-devops/team-scope.ts`). Ein unbekanntes oder nicht lesbares Team antwortet mit einem geschlossenen Grund, nicht mit einer leeren Liste.
  - Prüfung: standard · Bestehende Tests der Regel am neuen Ort; Vergleich von CLI und Seite; Test je Grund · manual
- [ ] Passt die Liste nicht in eine Antwort, sagt die Operation das mit einem geschlossenen Grund, und ein Aufrufer bekommt einzelne Work Items über ihre Nummer. Nichts fehlt still.
  - Prüfung: critical · Test mit 2000 Work Items über der Grenze einer Antwort · manual
- [ ] Titel, Zuständige und Teamnamen stammen aus Azure DevOps; die Beschreibung der Operationen und die Antwort kennzeichnen sie als fremden Text, wie die Dateien es tun.
  - Prüfung: critical · Test der Antwort und von `catalog.describe` · manual
- [ ] Der Wächter gehört zur Umgebung, nicht zu einem Fenster.
  - Prüfung: standard · Test: zwei Abonnenten, einer meldet sich ab, der andere bekommt weiter Änderungen; nach dem Ende der Umgebung bleibt kein Wächter · manual
- [ ] Ist die Kern-Erweiterung `azure-devops` aus, fehlen ihre Operationen in `catalog.list`, und ein Aufruf antwortet mit `extension-off`.
  - Prüfung: standard · Test mit dem Schalter der Erweiterung · manual
- [ ] Liegt `.minimap/azure-devops/` oder das Ziel eines Verweises darin in Minimaps Datenordner, gilt die Regel aus agenten-zugriff/65 (E278): Kein Aufrufer außer `owner` bekommt daraus Name, Pfad oder Inhalt.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe · manual

## Comments

- 2026-12-25: Angelegt nach Pull Request #336 (Einordnung von Azure DevOps).
