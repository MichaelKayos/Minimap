# 94: Dateien schreiben: Speichern, Löschen, Fassungen und Prüfnotizen

**What to build:** Ein Aufrufer mit `control` speichert und löscht Dateien eines Ordners, exportiert Diagramme, verwaltet lokale Fassungen eines Dokuments und speichert Prüfnotizen.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 97

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 126, 97, 107, 172, 267, 278

**Anforderungen:** A2, A4, A11

Einträge (6): `explorer.delete`, `preview.exportDiagram`, `preview.markdownHistory`, `preview.saveDocumentImage`, `preview.saveReviewNote`, `preview.save`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-dateien.md), Gruppe D3. `explorer.delete` fragt nicht nach und kennt kein Feld `confirmed`; ohne `permanent` löscht es in den Papierkorb des Systems. Umbenennen, Verschieben und das Anlegen von Ordnern hat der Vertrag nicht; eine neue Datei entsteht über `preview.save` mit `expectedHash: null`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Schreiben und Löschen gehen über den Port `environment-files` und nur innerhalb des Ordners; ein Pfad nach außen oder über einen Link antwortet mit einem geschlossenen Grund. `preview.save` schreibt nur über den geladenen Stand (`expectedHash`) oder mit `overwrite`.
  - Prüfung: critical · Test mit Pfaden nach außen, mit einem Link und mit veraltetem `expectedHash` · manual
- [ ] `preview.markdownHistory` wird je Aktion eine Operation (E116): `list` und `open` lesen ab `see`; `checkpoint`, `name`, `restore` und `remove` schreiben mit `control`.
  - Prüfung: standard · Test je Aktion und Stufe · manual
- [ ] `preview.saveReviewNote` nimmt die Rolle (`user` oder `agent`) vom Aufrufer, nie aus einem Argument: `owner` schreibt als `user`, ein `minimap-agent` als `agent` und darf damit nur den Status `review` setzen. `external` schreibt als `user` mit seiner Stufe (E172).
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278) und schreibt oder löscht dort nichts, auch nicht über einen Ordner darüber (A11). Die lesenden Aktionen von `preview.markdownHistory` geben nichts daraus.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe; Test: Löschen des Ordners über dem Datenordner wird abgewiesen, er bleibt unverändert · manual

## Comments

- 2026-12-25 (Prüfung der Einordnung von #79, PLAN79-2): Das letzte Kriterium kam dazu. Bisher wies das Ticket nur Pfade außerhalb des Ordners ab; persönliche Whiteboards wären über ihren Pfad lesbar oder änderbar gewesen, sobald das Profil in der Umgebung liegt oder umgekehrt. Geschützt ist nur, was E267 nennt, nicht das übrige Profil. Die Prüfung baut 96, das vor 93, 97 und 94 kommt.
- 2026-12-25 (zweite Prüfung der Einordnung von #79): Die Art `plugin` bringt erst agenten-zugriff/48, das hier kein Blocker ist. Die Regel fragt darum nur, ob der Aufrufer `owner` ist: Jede spätere Art ist ohne weitere Änderung ausgeschlossen, und der Test umfasst die Arten, die es beim Bau gibt.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt (E278). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
