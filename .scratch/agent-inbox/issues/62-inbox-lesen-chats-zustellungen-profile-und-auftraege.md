# 62: Inbox lesen: Chats, Zustellungen, Profile und Aufträge

**What to build:** Fenster, CLI und Agenten lesen Chats, Prüfgespräche, Zustellungen, Wiedervorlagen, Agentenprofile, Zugriffe und Aufträge der Inbox eines Ordners, vier davon als Strom.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 122, 125, 97, 107, 173

**Anforderungen:** A2, A4, A5

Einträge (15): `inbox.reviewThread`, `inbox.reviewThreads`, `inbox.deferrals`, `inbox.questionFailures`, `inbox.search`, `inbox.openProfile`, `inbox.previewProfile`, `inbox.list`, `inbox.deliveries`, `inbox.transcript`, `inbox.ignoreOffered`, `inboxAccess.configuration`, `inboxAccess.list`, `inboxArtifacts.preview`, `inboxJobs.list`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-inbox.md), Gruppe I1. Die Bindung an ein Fenster reicht in diesem Bereich nicht tiefer als die Anmeldungen der vier Ströme (`WindowPart` je Fenster) und die Prüfung nach jedem Warten; ein eigenes Ticket davor gibt es darum nicht. In keiner Gruppe stehen `inbox.viewMemory`, `inbox.chatDraft` und `inbox.saveChatDraft` (fensterprivat, E122) und `inbox.background` (entfällt, wird eine Einstellung, E125). `inboxAccess.configuration` trägt im Vertrag kein `reads`, liest aber nur. Pull Request #352 ändert, was die Zustellung liefert (`stuckMinutes`, `bundle`, `stuck`).

**Wartet auf:** Pull Request #352 in `main` (E143)

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen. Für einen `minimap-agent` gelten dazu dieselben Zugriffe und Regeln wie am Inbox-Server (E173): Er liest über den Katalog nur, was er dort lesen dürfte; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe; Test: Derselbe Agent liest über beide Wege dieselben Chats · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `inbox.list`, `inbox.deliveries`, `inbox.deferrals` und `inbox.questionFailures` antworten als Strom mit Momentaufnahme. Kein lesender Aufruf meldet nebenbei ein Fenster für Änderungen an.
  - Prüfung: standard · Test je Strom; Test: `inbox.transcript` und `inbox.list` hinterlassen ohne Abonnement keinen Abonnenten · manual
- [ ] Der Handler leitet den Stamm der Inbox aus der Umgebung des Aufrufers ab (`coordinator.resolve`). Die Prüfung nach jedem Warten heißt „Umgebung noch offen“; wechselt ein Fenster inzwischen den Ordner, verwirft seine Route die Antwort wie heute.
  - Prüfung: critical · Test ohne Fenster; Test: Fenster wechselt den Ordner während des Wartens · manual
- [ ] `inbox.search` wertet den Filter `is:unread` gegen den gemeinsamen Lesestand aus (E122), gleich für jeden Aufrufer; `inbox.transcript` liefert nur den Verlauf einer Session, die der Zustellung gehört.
  - Prüfung: standard · Test gegen eine Inbox unter `fixtures/` · manual

## Comments
