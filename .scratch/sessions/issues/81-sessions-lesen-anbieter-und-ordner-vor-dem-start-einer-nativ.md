# 81: Sessions lesen: Anbieter und Ordner vor dem Start einer nativen Session

**What to build:** Ein Aufrufer liest, was er vor dem Start einer nativen Session wissen muss: Zustand und Fähigkeiten des Anbieters, Arbeitsordner, Dateien und Skills.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 80

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 114, 146, 97, 107, 200, 267, 278

**Anforderungen:** A2, A4, A5

Einträge (7): `native.discover`, `native.connection`, `native.runtime`, `native.capabilities`, `native.folderFiles`, `native.folderSkills`, `native.folders`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/b-sessions.md), Gruppe SL2. `native.connection`, `native.runtime` und `native.capabilities` gehören fachlich zu den Anbietern (Hinweis H3 der Erhebung); die Kennung im Katalog folgt dem Fach (E146). Nur nach Name, Schema und Route eingeordnet, ohne Blick in den Dienst: `native.runtime`, `native.capabilities`, `native.folderFiles`, `native.folderSkills`, `native.folders`.

Ein gekoppeltes Gerät mit „Sessions starten“ ruft von den Operationen dieses Tickets nur die der Einträge `native.connection` und `native.capabilities` (E200, agenten-zugriff/49). Die übrigen fünf stehen nicht in seiner Liste.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] `native.discover` prüft die Richtlinie des Ordners und antwortet ohne Erlaubnis mit `permission-required`; Titel und Auszüge anderer Threads des Kontos gehen nur an einen Aufrufer mit der Stufe der Tabelle in diesem Ordner.
  - Prüfung: critical · Test mit und ohne Erlaubnis der Richtlinie · manual
- [ ] `native.capabilities` liefert nur die Optionen, die die Richtlinie des Ordners erlaubt (`permittedOptions`); `native.connection` nennt die Kontokennung und nie ein Token.
  - Prüfung: critical · Test mit eingeschränkter Richtlinie; Test sucht Tokens in den Antworten · manual
- [ ] `native.folderFiles` geht für jeden anderen Aufrufer als `owner` durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): Name und Pfad einer Datei daraus fehlen in der Liste.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: Zeile mit Probe · manual

## Comments

- 2026-12-25 (zweite Prüfung der Einordnung von #79): Letztes Kriterium neu. `native.folderFiles` listet jede Datei des Ordners bis auf `.git` und `node_modules` (`workspaceFiles` in `src/main/sessions/native-context.ts`).
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt (E278). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
