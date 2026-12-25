# 97: Dateien beobachten und suchen: Ordner, Dateiinhalt, Suche und Vorschau

**What to build:** Ein Aufrufer beobachtet einen Ordner, liest und beobachtet den Inhalt einer Datei nach Pfad und sucht nach Dateien und Text als Strom; die Vorschau eines Feldes im Fenster ist eine Operation zum Zeigen.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, workflow-board/68, 93, 95, 96

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 121, 126, 97, 107, 267, 278

**Anforderungen:** A2, A4, A5

Einträge (4): `explorer.showFolders`, `search.start`, `search.textStart`, `preview.show`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-dateien.md), Gruppe D2. Abweichend von der Tabelle: `preview.show` steht dort in D4 mit dem Vorschlag `control`; nach E121 gilt `view`, und D4 entfällt als Gruppe, weil seine übrigen Einträge fensterprivat sind (E116, E122). `search.stop` und `search.textStop` fallen auf die Ströme dieses Tickets.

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
- [ ] Eine neue lesende Operation liefert den Inhalt einer Datei nach Pfad als Ergebnis und als Strom für Änderungen (E126), ab `see`, ohne Fenster und ohne Feld. Ein Pfad außerhalb des Ordners antwortet mit einem geschlossenen Grund.
  - Prüfung: critical · Test gegen einen Ordner unter `fixtures/`: Ergebnis, Änderung im Strom, Pfad nach außen · manual
- [ ] `preview.show` wird eine Operation mit der Wirkung `navigate` und der Stufe `view` (E121): Sie zeigt eine Datei im Feld eines Fensters, liest den Inhalt über die neue lesende Operation und antwortet ohne Fenster mit `no-window`.
  - Prüfung: standard · Test mit und ohne Fenster; Test je Stufe · manual
- [ ] `explorer.showFolders` nimmt als Operation einen Ordner je Strom. `search.stop` und `search.textStop` sind kein eigener Eintrag mehr: Das Abmelden vom Strom beendet Liste und Suche (E126).
  - Prüfung: standard · Test: Abmelden beendet die Suche; kein Eintrag `search.stop` im Katalog · manual
- [ ] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): als Ergebnis, in der Momentaufnahme und in jeder Änderung, ebenso für den Dateiinhalt nach Pfad und `preview.show`. Wird eine beobachtete Datei zu einem Verweis dorthin, liefert der Strom nichts daraus.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe, als Ergebnis und als Strom; Test mit einem Verweis, der während des Stroms entsteht · manual

## Comments

- 2026-12-25 (Prüfung der Einordnung von #79, PLAN79-2): Das letzte Kriterium kam dazu. Bisher wies das Ticket nur Pfade außerhalb des Ordners ab; persönliche Whiteboards wären über ihren Pfad lesbar oder änderbar gewesen, sobald das Profil in der Umgebung liegt oder umgekehrt. Geschützt ist nur, was E267 nennt, nicht das übrige Profil. Die Prüfung baut 96, das vor 93, 97 und 94 kommt.
- 2026-12-25 (zweite Prüfung der Einordnung von #79): Die Art `plugin` bringt erst agenten-zugriff/48, das hier kein Blocker ist. Die Regel fragt darum nur, ob der Aufrufer `owner` ist: Jede spätere Art ist ohne weitere Änderung ausgeschlossen, und der Test umfasst die Arten, die es beim Bau gibt.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt (E278). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
