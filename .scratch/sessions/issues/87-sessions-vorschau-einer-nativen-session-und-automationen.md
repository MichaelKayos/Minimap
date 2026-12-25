# 87: Sessions: Vorschau einer nativen Session und Automationen

**What to build:** Ein Aufrufer liest den Zustand der Vorschau einer Session, startet und stoppt ihren Dev-Server, startet einen Prüflauf und pausiert oder entfernt Automationen.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 86

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 114, 116, 146, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (3): `native.preview`, `native.verifyPreview`, `native.automation`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SS3. Abweichung von der Erhebung: zweiter Teil der geteilten Gruppe SS3. `native.automation` steht in der Erhebung als offen (Frage F4) und in keiner Gruppe; E116 hat es geteilt. Als Strom antwortet nur die Meldung einer Automation (heute das Ereignis `native.automation-notice`). Nur nach Name, Schema und Route eingeordnet: `native.verifyPreview`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Was heute nur als Ereignis antwortet, antwortet als Ergebnis oder als Strom mit Momentaufnahme; ein Paar aus Beobachten und Abbestellen wird ein Strom.
  - Prüfung: standard · Test je betroffener Operation · manual
- [ ] `native.preview` wird je Aufgabe eine Operation (E116): Zustand lesen (`status`, `poll`) ab `see`; Dev-Server starten (mit `confirmed: true`) und stoppen; Werkzeugschritt (`step`) und `release`. Die Freigaben (`grant`, `revoke`, `allow`) baut 91. `capture` bleibt am Tab eines Fensters und antwortet ohne Fenster mit `no-window`.
  - Prüfung: critical · Test je Operation und je Art von Aufrufer; Test ohne Fenster · manual
- [ ] `native.verifyPreview` braucht den Browser-Tab eines Fensters und dessen Freigabe (`grantId`): Ohne Fenster antwortet sie mit `no-window`, ohne gültige Freigabe mit einem geschlossenen Grund, und kein Lauf zum Modell startet.
  - Prüfung: critical · Test ohne Fenster und ohne Freigabe; Test zählt die Läufe am Fake-Anbieter · manual
- [ ] `native.automation` wird je Aktion eine Operation (E116): `pause` und `remove` mit `control`. `save` und `run` richten Läufe ohne Aufsicht ein und sind nur für den Menschen; sie baut 91, bis dahin bleiben sie eine Route des Fensters.
  - Prüfung: critical · Test je Aktion und je Art von Aufrufer · manual

## Comments
