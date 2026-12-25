# 09: Whiteboards schreiben: Zeichnung speichern

**What to build:** Eine Zeichnung lässt sich über Fenster, CLI und MCP als neues Whiteboard oder in eine vorhandene Datei speichern.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 08

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 97, 107, 267, 278

**Anforderungen:** A2, A4, A11

Einträge (1): `whiteboards.save`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-whiteboards.md), Gruppe WH-2. Dieselben `.canvas`-Dateien erreicht auch `canvas.save` im Bereich Studio; beide schreiben über den Port `environment-files` gegen den gelesenen Stand.

Seit Pull Request #79 nimmt das Ziel `file` auch `base`, die Zeichnung, die der Aufrufer zuletzt las oder schrieb. Kriterium 5 und 6 beschreiben das Speichern ohne `base`; was mit `base` gilt, sagt Kriterium 8. Auch dann schreibt der Kern nur gegen den Stand, den er zum Zusammenführen gelesen hat. Dass `control` für `version: null` genügt, folgt aus A11; E116 regelt wörtlich das Feld `confirmed: true` (W1 der Einordnung).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Eine vorhandene Datei überschreibt `whiteboards.save` nur gegen den gelesenen Stand (`version`), sonst antwortet es mit `changed`; eine neue Datei entsteht nur, wo nichts liegt (`exists`).
  - Prüfung: critical · Test je Ziel (`new`, `page`, `file`) und Grund · manual
- [ ] `version: null` bleibt die ausdrückliche Angabe zum Überschreiben ohne gelesenen Stand; `control` genügt dafür (E116).
  - Prüfung: critical · Test mit und ohne `version: null` · manual
- [ ] Neue Dateien legt der Kern am Speicherort aus `ENVIRONMENT.md` an (Feld `whiteboards`); der Aufrufer nennt dafür nie einen Pfad, und ein Ziel außerhalb der Umgebung antwortet mit `outside`.
  - Prüfung: critical · Test mit eigenem Speicherort und mit einem Pfad nach außen · manual
- [ ] Mit `base` führt `whiteboards.save` Grundlage, Zeichnung und Datei zusammen, statt einen anderen Stand abzuweisen, und antwortet mit dem gemeinsamen Stand (`merged`). `changed` heißt dann: Konflikt am selben Feld, Datei gelöscht oder unlesbar, oder sie ändert sich ununterbrochen; `newer-version`, `too-large` und ein Lesefehler (`failed`) bleiben eigene Gründe. Mit `version: null` entscheidet es Strittiges für die eigene Zeichnung; gelingt das Zusammenführen nicht (`changed`), schreibt es die ganze Zeichnung wie ohne `base` und legt eine gelöschte Datei samt Ordner wieder an.
  - Prüfung: critical · Test: Eine fremde Änderung an einem anderen Eintrag bleibt erhalten; Test je Grund; Test von `version: null` mit Konflikt und mit gelöschter, unlesbarer und ununterbrochen geänderter Datei · manual
- [ ] `whiteboards.save` geht durch die Regel zu Minimaps Datenordner (A11, E267, E278; agenten-zugriff/65): Für ein Ziel darin antwortet es mit `outside`, auch über den Speicherort oder einen Verweis, und schreibt nichts. Auch `owner` erreicht hier kein persönliches Whiteboard (`outside`): Das geht über die Bibliothek (whiteboards/12, 13). In einer Sandbox speichert es weiter ihre eigenen Whiteboards.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Ziel (`new`, `page`, `file`) eine Zeile mit Probe; Test als `owner` mit dem Ordner `whiteboards/` des Datenordners als Umgebung; Test mit einer Sandbox im Datenordner: Speichern gelingt, über einen Verweis zu einem persönlichen Whiteboard nicht · manual

## Comments

- 2026-12-25 (Prüfung der Einordnung, PLAN79-3): Der Fall „die Umgebung liegt selbst im Profil“ kam als letztes Kriterium dazu. Die Sandbox ist genannt, weil ihr Ordner unter macOS und mit eigenem `--user-data-dir` im Profil liegt (`src/main/sandbox/place.ts`). PLAN79-6: Der Verweis zu `base` nennt jetzt Kriterium 8 statt „das letzte Kriterium“.
- 2026-12-25 (Art-Director, E278): Die zwei letzten Kriterien sind eins und verweisen auf die eine Regel (PLAN79-11). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
