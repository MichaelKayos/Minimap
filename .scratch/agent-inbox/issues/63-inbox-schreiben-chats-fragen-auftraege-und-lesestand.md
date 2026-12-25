# 63: Inbox schreiben: Chats, Fragen, Aufträge und Lesestand

**What to build:** Ein Aufrufer mit `control` legt Chats an, sendet Nachrichten, beantwortet Rückfragen, ändert Aufträge und setzt Lesestand, Anheftung und Labels; als Absender gilt der Aufrufer.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 62

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 99, 116, 122, 125, 97, 107, 172, 173, 267, 278

**Anforderungen:** A2, A4, A11

Einträge (12): `inbox.askReview`, `inbox.discardReview`, `inbox.defer`, `inbox.createChat`, `inbox.sendMessage`, `inbox.archiveInactive`, `inbox.changeChat`, `inbox.ignoreChats`, `inbox.answerQuestion`, `inboxArtifacts.copy`, `inboxJobs.change`, `inbox.updateView`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-inbox.md), Gruppe I2. `inboxJobs.change` mit `resolve` behält das Pflichtfeld `confirmed: true` (E116). Nach `askReview`, `createChat`, `sendMessage` und `answerQuestion` kann die Zustellung einen Agenten-Turn ausführen; das ist ein Lauf zum Modell mit eigener Session (A6), kein Teil dieses Tickets. Agenten schreiben heute über den MCP-Server der Inbox (`/mcp/inbox`) mit dessen Zugriffen, nicht über diese Einträge. `inbox.updateView` steht in der Tabelle in I4 als offen; E122 hat es entschieden. `inbox.viewMemory` bleibt fensterprivat; weil `inbox.list` weder Lesestand noch Anheftung, Labels oder gespeicherte Ansichten liefert, gehört das Lesen dieser vier Teile zu diesem Ticket. Die Dienste hinter `changeChat`, `archiveInactive`, `defer` und `inboxJobs.change` hat die Erhebung nicht gelesen.

**Wartet auf:** Pull Request #352 in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Absender und Autor kommen vom Aufrufer, nie aus einem Argument (E125): `owner` schreibt als `human:owner`, ein `minimap-agent` nur als der Agent aus der Bindung seiner Session. `external` schreibt als der Nutzer (`human:owner`) mit seiner Stufe (E172). Für einen `minimap-agent` gelten an diesen Operationen dieselben Zugriffe und Regeln wie am Inbox-Server (`InboxAccess`, `InboxRules`): ein Regelsatz für beide Wege (E173).
  - Prüfung: critical · Test je Art von Aufrufer: Absender der geschriebenen Nachricht; Test: Ein Agent, den der Inbox-Server abweist, wird an der Operation mit demselben Grund abgewiesen · manual
- [ ] `inbox.answerQuestion` hat die Grenze von `sessions.answer` (E99, E125): Wer `sessions.answer` rufen darf, darf auch diese Operation rufen; `external` braucht `control`, und ein `minimap-agent` wird immer abgewiesen, auch für eine Rückfrage der eigenen Session.
  - Prüfung: critical · Test je Art von Aufrufer, auch mit einer Freigabe (`approval`) als Rückfrage · manual
- [ ] `inbox.updateView` wird geteilt (E122): Lesestand, Anheftung, Labels und gespeicherte Ansichten (`read`, `pin`, `labels`, `saved`) sind Operationen: schreiben mit `control`, lesen ab `see`, wirksam für alle Fenster und Aufrufer. `preferences` und `position` bleiben beim Fenster; `archiveDays` und `notices` bleiben in diesem Ticket beim Eintrag des Fensters.
  - Prüfung: standard · Test je Art: Änderung über die CLI erscheint im Fenster und ist über die CLI lesbar; `preferences` ist keine Operation · manual
- [ ] Für jeden anderen Aufrufer als `owner` geht die Quelle von `inboxArtifacts.copy` durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): Die Operation antwortet mit `outside` und legt keine Datei an.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: Zeile mit Probe; Vergleich des Chat-Ordners vorher und nachher · manual

## Comments

- 2026-12-25 (zweite Prüfung der Einordnung von #79): Letztes Kriterium neu. `inboxArtifacts.copy` nimmt jede Datei der Umgebung über ihren Pfad (`src/main/agent-inbox/artifacts.ts`), und `inboxArtifacts.preview` (62) gibt ihren Text zurück. 62 braucht nichts Eigenes: Es liest nur Kopien im Chat-Ordner.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt (E278). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
