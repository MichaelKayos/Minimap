# 64: Inbox betreiben: Zustellung, Profile, Einrichtung und Austausch

**What to build:** Ein Aufrufer steuert die Zustellung, speichert Agentenprofile, prüft und migriert die Inbox, richtet ihre Projektdateien ein und tauscht Chats und Vorlagen aus; jede Vorschau ist von ihrem Ausführen getrennt.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 63, agenten-zugriff/44

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 125, 97, 107

**Anforderungen:** A2, A4, A11, A23

Einträge (9): `inbox.diagnose`, `inbox.migrate`, `inbox.saveProfile`, `inbox.controlDelivery`, `inbox.configureDelivery`, `inbox.manageChain`, `inbox.pauseThread`, `inboxAccess.setup`, `inboxExchange.run`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-inbox.md), Gruppe I3. `inboxExchange.run` steht in der Tabelle in I4 als offen; E125 hat es entschieden. `inbox.saveProfile` schreibt nur Wünsche des Profils (`capabilityProfile`, `allowedTargets`, `activation`); wirksam wird eine geänderte Rolle erst nach der Freigabe in 65. `inbox.configureDelivery` bleibt hier eine Operation mit `control`. `run` und `retry` führen einen Agenten-Turn aus (Lauf zum Modell mit eigener Session, A6). Die Dienste hinter `pauseThread`, `manageChain` und `configureDelivery` hat die Erhebung nicht gelesen.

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
- [ ] Gemischte Einträge werden in Vorschau und Ausführen geteilt (E116): `inbox.diagnose` (`check`, `export` ab `see`; `rebuild`, `reconcile` mit `control`), `inbox.migrate` (`preview` liest; `confirm`, `abort` schreiben) und `inboxAccess.setup` (`preview` liest; `install`, `revoke` schreiben). Bei `migrate` und `setup` antwortet das Ausführen ohne gültiges Token der Vorschau mit einem geschlossenen Grund.
  - Prüfung: critical · Test je Aktion und Stufe; Test mit fehlendem und mit veraltetem Token · manual
- [ ] `inboxExchange.run` wird fünf Operationen (E125): `templates` liest ab `see`; Export (`markdown`, `folder`), `import` und `activate` schreiben mit `control`; `share` schreibt ins Profil und trägt das Merkmal „nur der Mensch“.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer; `share` mit `control` wird abgewiesen · manual
- [ ] `inbox.controlDelivery` (`run`, `retry`, `stop`, `cancel`) und `inbox.manageChain` werden je Aktion eine Operation (E116). `run` und `retry` antworten mit einem Ergebnis; den Fortgang meldet der Strom der Zustellungen aus 62.
  - Prüfung: standard · Test je Aktion mit dem Fake-Anbieter; Element im Strom · manual

## Comments
