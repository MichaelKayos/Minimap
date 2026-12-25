# 13: Whiteboard-Bibliothek schreiben: Boards, Gruppen, Vorlagen, Ansichten

**What to build:** Boards, Gruppen, Vorlagen und Ansichten eines Projekts lassen sich über Fenster, CLI und MCP anlegen und ändern. Den persönlichen Bereich ändert nur der Besitzer im Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/44, workflow-board/68, 12

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 80, 87, 97, 107, 116, 122, 146, 186, 217, 267, 278

**Anforderungen:** A2, A4, A11, A23

Einträge (13): `save`, `create`, `createFromTemplate`, `setArchived`, `createGroup`, `updateGroup`, `dissolveGroup`, `setBoardGroup`, `transfer`, `saveTemplate`, `renameTemplate`, `removeTemplate`, `setView` aus `src/shared/contract/whiteboard-library.ts`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-whiteboards.md), Gruppe WH-4. `save` fällt auf `canvas.save` (design-studio/38), das `scope` dazubekommt. Die Regel am Tor nach `scope` baut 12. Geteilte Dateien mit 12, design-studio/38 und erweiterungen/57 (der Ordner der Bibliothek verliert dort `core`): `src/shared/plugins/canvas/`, `src/main/ipc/plugins/canvas/`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert für `scope: project` gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Mit `scope: project` (Vorgabe) verlangt jede Operation `control` im Ordner der Wirkung, läuft ohne Fenster und ändert nur Daten dieses Ordners. Ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern; Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] Einzige Ausnahme sind die Ansichten: Anheftungen und Reihenfolge stehen im Profil, geschrieben wird nur der Teil dieser Umgebung. Auch Gruppe zuordnen und Gruppe auflösen nehmen Boards aus den Ansichten dieser Umgebung (`forgetInViews`), und ein neues Board nimmt Reste unter seinem Pfad aus ihnen (`forgetEverywhere`). Die Ansichten anderer Umgebungen und des persönlichen Bereichs bleiben unverändert. Kopieren und Verschieben ändern nur die Ansichten ihrer zwei Bereiche: im Ziel die Reste unter dem neuen Pfad, beim Verschieben dazu die der Quelle.
  - Prüfung: critical · Test: `whiteboard-views.json` mit zwei Umgebungen und persönlichem Teil vorher und nachher vergleichen, je Operation · manual
- [ ] Mit `scope: personal` nimmt das Tor jede Operation nur von `owner` an (A11, E267); jeder andere Aufrufer bekommt einen geschlossenen Grund und keine Zugriffsanfrage, auch beim Weiterruf über `context.call`, und nichts wird geschrieben. Dem Besitzer antworten sie auch ohne offene Umgebung; Kopieren und Verschieben antworten ohne Umgebung mit einem geschlossenen Grund.
  - Prüfung: critical · Test je Art von Aufrufer und mit einem Weiterruf; Vergleich des Profils und des Registers der Zugriffe vor und nach dem Aufruf; Test mit `owner` ohne Umgebung · manual
- [ ] Kopieren und Verschieben zwischen den Bereichen sind zwei Operationen (E116) mit dem Merkmal „nur der Mensch“. Beide verlangen den Stand der Vorschau (`hash`), sonst `changed`, und überschreiben nichts (`exists`). Verschieben trägt „zerstörend“ (Lesart von E186, W5 der Einordnung) und entfernt die Quelle erst, wenn das Ziel geschrieben und zurückgelesen ist.
  - Prüfung: critical · Test in beide Richtungen; Test: Quelle geändert, Name vergeben, Löschen der Quelle scheitert · manual
- [ ] Eine Vorlage entfernen trägt das Merkmal „zerstörend“ (E186), weil ihre Datei endgültig gelöscht wird. Archivieren und das Auflösen einer Gruppe tragen es nicht und ändern keine Board-Datei.
  - Prüfung: standard · Test am Katalog; Test: Dateien vor und nach dem Auflösen gleich · manual
- [ ] `canvas.save` nimmt `scope`, schreibt nur eine `.canvas` innerhalb des Bereichs und nur gegen den gelesenen Stand. Ein geschriebenes Projektboard meldet `canvas.saved`, ein persönliches nicht.
  - Prüfung: critical · Test je Bereich; Test mit einem Pfad nach außen und einer anderen Endung · manual
- [ ] Mit `scope: project` geht jeder Weg zu einem Pfad durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278), wie in 12: Ein Pfad dorthin antwortet mit `outside`, auch über den Speicherort aus `ENVIRONMENT.md` und eine Vorlage aus dem Projektindex, und nichts wird geschrieben oder gelöscht. Auch `owner` ändert mit `scope: project` kein persönliches Whiteboard. In einer Sandbox lassen sich ihre eigenen Whiteboards ändern.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe, je Weg eine Eingabe; Test als `owner` mit dem Ordner `whiteboards/` des Datenordners als Umgebung; Test mit einer Sandbox im Datenordner; Vergleich des Datenordners vorher und nachher · manual
- [ ] Neue Boards liegen im Projekt am Speicherort aus `ENVIRONMENT.md`; der Aufrufer nennt nur einen Namen, nie einen Pfad.
  - Prüfung: critical · Test mit eigenem und mit nicht lesbarem Speicherort · manual

## Comments

25.12.2026 · Angelegt nach Pull Request #79. Dass Anheftungen und Reihenfolge eine Operation mit `control` sind, folgt aus A2, A11 und E122 (W4 der Einordnung).
- 2026-12-25 (Art-Director, E278): Das Kriterium zu Pfaden mit `scope: project` verweist auf die eine Regel (PLAN79-7). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
