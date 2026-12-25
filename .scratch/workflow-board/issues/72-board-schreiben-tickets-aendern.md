# 72: Board schreiben: Tickets ändern

**What to build:** Ein Aufrufer mit `control` ändert ein Ticket ohne Fenster: Kriterien, Prüfpläne, Status, Referenzen, Archiv und die Verknüpfung mit Sessions, je Art der Änderung eine Operation.

**Type:** task

**Blocked by:** agenten-zugriff/54, 73, 67

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 67, 76, 116, 124, 146, 107

**Anforderungen:** A2, A4, A11

Einträge (1): `workflow.update`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-board-workflows.md), Gruppe B3. Präfix der Operationen: `board.*` (E146). Abweichung von der Erhebung: B3 ist geteilt, weil `workflow.update` nach E116 dreizehn Operationen wird; Features und Epics stehen in 80, `workflow.setFeatureAutopilot` in 86. `workflow.createTicket` steht in keiner Gruppe (67).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `workflow.update` wird je Art eine Operation (E116): `criterion`, `removeCriterion`, `criterionPlan`, `addCriterion`, `resolve`, `reopen`, `archive`, `restore`, `addReference`, `removeReference`, `status`, `linkSession` und `unlinkSession`. Die Art `stage` ist das Verschieben aus 67. Jede nimmt den gelesenen Stand `hash` und antwortet bei geändertem Stand mit einem geschlossenen Grund.
  - Prüfung: standard · Test je Art über Fenster und CLI; Test mit veraltetem `hash` · manual
- [ ] Zwei gleichzeitige Schreiber an derselben Ticketdatei verlieren keine Änderung: Jede Operation schreibt über denselben Weg wie das Board.
  - Prüfung: critical · Test mit zwei gleichzeitigen Schreibvorgängen · manual
- [ ] Das Anlegen eines Tickets aus 67 nimmt für einen Bug die Angaben `bug` und Bilder als Bytes wie `workflow.createTicket` heute; die Route des Fensters ruft dieselbe Operation.
  - Prüfung: standard · Test: Bug mit zwei Bildern über Fenster und CLI, gleiche Dateien · manual
- [ ] Das Anlegen eines Tickets nimmt `feature: null` wie `workflow.createTicket` (seit Pull Request #284): Das Ticket kommt ins Feature „Ohne Feature“, das bei Bedarf entsteht, und die Antwort nennt dessen Ordner. `board.show` nennt dieses Feature mit derselben Marke wie das Fenster (`withoutFeature`). Fehlt `feature` in der Eingabe, ist sie ungültig. `--feature <name>` bleibt in der CLI einfacher Text (Regel aus agenten-zugriff/54). Ist „Ohne Feature“ eingestellt, antwortet die Operation wie bei jedem eingestellten Feature.
  - Prüfung: critical · Test über Fenster und CLI: gleiche Dateien, mit und ohne vorhandenen Ordner; Test je Grund · manual
- [ ] Mehrere Aufrufe zugleich ohne Feature, auch neben einem Import, legen nur einen Ordner „Ohne Feature“ an und verlieren kein Ticket. Fenster, Operation und Import teilen sich dafür je Umgebung dieselbe Warteschlange (`serially` in `BoardState`).
  - Prüfung: critical · Test mit gleichzeitigen Aufrufen aus Fenster, CLI und Import in einem Ordner ohne „Ohne Feature“ · manual

## Comments

- 2026-12-25 (Einordnung von #284): Die zwei letzten Kriterien neu. Nimmt `feature` auch `null`, liest die CLI das Flag ohne die Regel aus agenten-zugriff/54 als JSON-Text, und `--feature checkout` wäre ungültig. 67 ist gebaut und nimmt nur ein vorhandenes Feature; hier ruft die Route des Fensters die Operation, und sie braucht `null` für „Neues Ticket …“ im Release (`NewReleaseTicketDialog.vue`).
