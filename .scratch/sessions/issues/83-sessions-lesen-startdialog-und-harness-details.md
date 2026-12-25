# 83: Sessions lesen: Startdialog und Harness-Details

**What to build:** Ein Aufrufer liest die Vorgaben für einen Start (gemerkte Wahl, Startordner, Worktrees, Vorgaben von Claude) und durchsucht die Turns der Sessions.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 82

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 114, 146, 97, 107

**Anforderungen:** A2, A4, A5

Einträge (6): `newSession.choices`, `newSession.worktreeForm`, `newSession.folders`, `newSession.claudeDefaults`, `harnessDetails.search`, `harnessDetails.turns`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SL4. Als Strom antwortet nur `newSession.choices` (heute das Ereignis `new-session.choices-changed`). `newSession.form` entfällt (E114): Die Route liefert dasselbe wie `newSession.choices`. `newSession.worktreeForm` gehört fachlich zu Worktrees (Hinweis H3). `harnessDetails` ist der Vertrag einer Kern-Erweiterung (`src/main/ipc/plugins/harness-details/`); die Operationen trägt diese Erweiterung bei (E146). Nur nach Name, Schema und Route eingeordnet: `harnessDetails.search`, `harnessDetails.turns`.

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
- [ ] `newSession.claudeDefaults` gibt nur Modell, Effort und Rechtemodus zurück, nie eine Variable der Login-Shell.
  - Prüfung: critical · Test mit einer Variable, die wie ein Schlüssel aussieht · manual
- [ ] `harnessDetails.turns` bleibt eine eigene Operation der Erweiterung und liest aus derselben Quelle wie `sessions.read`: Für denselben Turn nennen beide dieselben Daten.
  - Prüfung: standard · Test vergleicht beide Antworten · manual

## Comments
