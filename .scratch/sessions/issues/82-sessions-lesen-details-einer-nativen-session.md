# 82: Sessions lesen: Details einer nativen Session

**What to build:** Ein Aufrufer liest, was die Seitenleisten und Reiter einer nativen Session zeigen: Post, Dateien, Inventar, Änderungen, Unter-Sessions und Git-Stand.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 81

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 114, 146, 97, 107, 267, 278

**Anforderungen:** A2, A4, A5

Einträge (14): `native.mail`, `native.files`, `native.inventory`, `native.folderFacts`, `native.automations`, `native.skills`, `native.transferInfo`, `native.terminalSource`, `native.compactions`, `native.changes`, `native.team`, `native.teamEvidence`, `native.gitStatus`, `native.review`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SL3. Als Strom antwortet nur `native.mail` (heute das Ereignis `native.mail-changed`, nur an das bedienende Fenster). `native.gitStatus`, `native.changes` und `native.review` gehören fachlich zu Git. Nur nach Name, Schema und Route eingeordnet, ohne Blick in den Dienst: `native.files`, `native.inventory`, `native.folderFacts`, `native.automations`, `native.skills`, `native.transferInfo`, `native.terminalSource`, `native.changes`, `native.team`, `native.teamEvidence`, `native.gitStatus`, `native.review`.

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
- [ ] Kein Eintrag der Gruppe braucht die Schreibreservierung: `native.mail`, `native.inventory`, `native.automations`, `native.skills`, `native.team`, `native.teamEvidence` und `native.transferInfo` antworten auch einem Aufrufer, der die Session nicht bedient, statt mit `busy`.
  - Prüfung: standard · Test je Eintrag mit einem zweiten Leser · manual
- [ ] `native.compactions` wird kein eigener Eintrag: Das Protokoll der Verdichtungen steht im Verlauf von `sessions.read`.
  - Prüfung: standard · Test: `sessions.read` einer verdichteten Session nennt das Protokoll · manual
- [ ] `native.inventory` nennt nur Bezeichner und nie den Wert eines Schlüssels. `native.files`, `native.folderFacts`, `native.changes` und `native.review` lesen nur im Arbeitsordner der Session; ein Pfad außerhalb antwortet mit einem geschlossenen Grund.
  - Prüfung: critical · Test sucht Muster von Schlüsseln in den Antworten; Test mit einem Pfad nach außen · manual
- [ ] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278), die Dateien nennt oder liest. `native.files` nennt keine Datei daraus, `native.changes` (auch mit `scope: 'worktree'`), `native.review`, `native.gitStatus` und `native.folderFacts` geben weder Namen noch Inhalt. Für `owner` bleibt es wie vorher.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe, `native.changes` je `scope` · manual

## Comments

- 2026-12-25 (Art-Director, E278): Letztes Kriterium neu (PLAN79-8). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
