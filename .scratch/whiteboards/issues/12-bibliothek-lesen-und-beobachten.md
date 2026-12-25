# 12: Whiteboard-Bibliothek lesen und beobachten

**What to build:** Die Whiteboards eines Projekts mit Gruppen, Vorlagen und Ansichten, der Inhalt eines Boards und die Vorschauen sind über Fenster, CLI und MCP lesbar. Den persönlichen Bereich liest nur der Besitzer im Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, agenten-zugriff/38, agenten-zugriff/44, agenten-zugriff/48, app-rahmen/122, workflow-board/68, design-studio/38

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 80, 87, 97, 107, 121, 146, 217, 267, 278

**Anforderungen:** A2, A4, A5, A11, A23

Einträge (7): `library`, `read`, `previewFromTemplate`, `previewTemplate`, `transferPreview`, `show`, `watchFiles` aus `src/shared/contract/whiteboard-library.ts`; dazu die Ereignisse `update` und `files`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-whiteboards.md), Gruppe WH-3. Die Operationen trägt die Kern-Erweiterung `canvas` bei, ihre Kennungen beginnen mit `canvas.` (E146); die Namen in der Tabelle sind Vorschläge.

app-rahmen/122 steht als Blocker, weil dort zum ersten Mal das Tor nach dem Wert einer Eingabe entscheidet (`settings.set` nach der Geltung); dieses Ticket nutzt denselben Weg für `scope`. Das Merkmal „nur der Mensch“ aus agenten-zugriff/44 gilt je Operation, nicht je Eingabe. agenten-zugriff/48 steht als Blocker, weil es die Art `plugin`, den Weiterruf und den Aufrufer ohne Umgebung ans Tor bringt. Die Art `device` gibt es erst mit agenten-zugriff/49 (Schritt 11); dort weist das Tor jede Operation außerhalb seiner festen Liste ab, also auch jede der Canvas. Geteilte Dateien mit 13, design-studio/38 und erweiterungen/57: `src/shared/plugins/canvas/`, `src/main/ipc/plugins/canvas/`. Für das Kriterium zu `view.capture` ändert dieses Ticket auch `src/main/agent-api/view/capture.ts`, `src/shared/agent-api/glance.ts` und `src/shared/agent-api/operations/see-what-the-human-sees.ts`; heute kennt `partial` nur `studio`, und die Ansicht, die das Fenster meldet, nennt den Bereich der Whiteboards nicht.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert für `scope: project` gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Mit `scope: project` (Vorgabe) nimmt jede Operation die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und liest nur Daten dieses Ordners und aus dem Profil nur die Ansichten dieser Umgebung.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Welche Aufrufer eine Operation annimmt, entscheidet das Tor vor dem Handler nach `scope`; der Katalog nennt die Grenze am Eintrag. `scope: personal` nimmt es nur von `owner` an (E267); jeder andere bekommt einen geschlossenen Grund und keine Zugriffsanfrage, und die Antwort nennt weder Namen noch Pfad. Die Vorschau einer Übertragung trägt das Merkmal „nur der Mensch“, weil Quelle oder Ziel immer persönlich ist.
  - Prüfung: critical · Test am Tor: Für `external`, `minimap-agent` und `plugin` (und für `device`, sobald es die Art gibt) wird bei `scope: personal` kein Handler gerufen, auch nicht beim Abonnieren des Stroms und nicht über `context.call`; Test: Danach ist im Register keine Anfrage offen · manual
- [ ] Ohne Umgebung unterscheidet das Tor nach `scope`: Mit `personal` antworten die Operationen dem Besitzer, mit `project` mit einem geschlossenen Grund. Übertragungen antworten ohne Umgebung immer mit einem geschlossenen Grund; der Strom eines persönlichen Boards liefert dann den Inhalt ohne Dateiknoten.
  - Prüfung: critical · Test mit `owner` ohne Umgebung je Operation und Bereich · manual
- [ ] Ein Board beobachten ist der Strom der Canvas aus design-studio/38 mit der Eingabe `scope`: Er liefert Inhalt und Dateiknoten als Momentaufnahme und Änderungen. `show`, `watchFiles`, `update` und `files` der Bibliothek stehen nicht mehr im Fenstervertrag.
  - Prüfung: standard · Test mit einem Projektboard und einem persönlichen Board mit Dateiknoten der Umgebung · manual
- [ ] Ein Pfad außerhalb des Bereichs oder ohne die Endung `.canvas` antwortet mit `outside`; Lesen schreibt nichts, auch keinen Index.
  - Prüfung: critical · Test mit Pfaden nach außen; Vergleich des Ordners vor und nach dem Lesen · manual
- [ ] Mit `scope: project` geht jeder Weg zu einem Pfad durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278): das Argument, der Speicherort aus `ENVIRONMENT.md`, eine Vorlage aus dem Projektindex und ein Dateiknoten im Strom. Ein Pfad dorthin antwortet mit `outside`, und die Suche lässt ihn aus. Auch `owner` erreicht mit `scope: project` kein persönliches Whiteboard; dafür gibt es `scope: personal`. Die eigenen Whiteboards einer Sandbox bleiben lesbar.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe, je Weg eine Eingabe; Test als `owner` mit dem Ordner `whiteboards/` des Datenordners als Umgebung; Test mit einer Sandbox im Datenordner · manual
- [ ] `view.show` und `view.capture` geben keinem Aufrufer außer `owner` etwas aus dem persönlichen Bereich der Whiteboards, gleich mit welcher Stufe (E267). Das ist die eigene Regel aus agenten-zugriff/65, angewandt auf die Seite der Whiteboards: `subject`, `panes` und `text` nennen weder Namen noch Pfad. Zeigt das Fenster Namen, Vorschau oder Inhalt eines persönlichen Whiteboards, lehnt `view.capture` mit seinem geschlossenen Grund ab, oder die Fläche fehlt im Bild und steht in `partial`. Das gilt an jeder Stelle (Übersicht, Seitenleiste, Vorlagen, Editor, Dialog einer Übertragung, geteilte Ansicht) und auch, wenn der Bereich während der Aufnahme wechselt. Ein Fenster ohne persönlichen Bereich antwortet wie vorher.
  - Prüfung: critical · Test an den Handlern von `view.show` und `view.capture` je Stelle, mindestens Übersicht und Editor, mit `see` und mit `control`; Test: Der Wechsel zu „Persönlich“ zwischen Anfrage und Aufnahme ergibt kein Bild davon; Test mit einem Projektboard: Bild ohne `partial`; Sichtprüfung des Bildes in der laufenden App · manual

## Comments

25.12.2026 · Angelegt nach Pull Request #79. E267 beantwortet, wer persönliche Whiteboards liest. Offen: Enthält die offene Umgebung das Profil, erreichen die Dateioperationen des Katalogs die persönlichen Whiteboards weiter über ihren Pfad. dateien/93 und 94 weisen nur Pfade außerhalb des Ordners ab, und der Kern kennt heute keine Ausnahme für sein Profil. app-whiteboards/08 und 09 schließen dieselbe Lücke für `whiteboards.*`.

- 2026-12-25 (Prüfung der Einordnung, PLAN79-1): `view.capture` nimmt das ganze Fenster auf und gibt es jedem Agenten ab der Stufe „Sehen“, auch mit offenem persönlichem Board (`glanceOf` und `captureHandler` in `src/main/agent-api/view/capture.ts`). Dafür kam das letzte Kriterium dazu. Nicht betroffen ist der Blick, den der Nutzer im Composer selbst anhängt (`ownWindowGlance`): Er geht nicht durchs Tor.
- 2026-12-25 (PLAN79-2): Die offene Stelle aus dem ersten Kommentar schließen dateien/93, 94, 96 und 97 mit je einem Kriterium. Die Antwort des Kerns, ob ein Ziel im Profil liegt, baut dieses Ticket oder erweiterungen/57, je nachdem, welches zuerst drankommt; das andere nutzt sie.
- 2026-12-25 (offen, vor dem Bau zu klären): Das Kriterium zu Pfaden im Profil weist mit `scope: project` jeden Pfad im Profil ab, auch wenn die Umgebung selbst dort liegt. Eine Sandbox liegt unter macOS und mit eigenem `--user-data-dir` im Profil (`Sandboxes/`, `src/main/sandbox/place.ts`, `src/main/adapters/platform/darwin.ts`). Nach dem Wortlaut wären dort auch ihre eigenen Whiteboards nicht lesbar, und E267 verlangt das nicht. Das Kriterium bleibt bis zur Antwort unverändert; app-whiteboards/08 und 09 nehmen die Sandbox aus.
- 2026-12-25 (zweite Prüfung der Einordnung von #79): Das Kriterium zu `view.capture` nennt jetzt auch Explorer, Suche und Vorschau. Sonst ließe ein Agent ein persönliches Whiteboard mit `open.file` über seinen Pfad zeigen und nähme es danach auf. `view.show` ist nicht betroffen: Für die Seite der Whiteboards meldet das Fenster nur ihre Art, keinen Namen (`placeSubject` in `src/renderer/src/stores/page-context.ts`).
- 2026-12-25 (Art-Director): Die offene Stelle ist geklärt, ohne neue Entscheidung: E267 schützt die persönlichen Whiteboards, nicht jeden Ordner im Profil. Das Kriterium hier und in [13](13-bibliothek-schreiben.md) ist entsprechend eingegrenzt.
- 2026-12-25 (Art-Director, E278): Die zwei letzten Kriterien verweisen auf agenten-zugriff/65. Dateien und Diffs in `view.show` und `view.capture` regelt jetzt jenes Ticket, die Seite der Whiteboards weiter dieses (PLAN79-7, 10); die Kommentare dazu, dass `view.show` nicht betroffen sei und dass dieses Ticket oder erweiterungen/57 die Antwort baue, sind überholt. Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
