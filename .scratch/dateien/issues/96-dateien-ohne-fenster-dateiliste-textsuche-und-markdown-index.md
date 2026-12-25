# 96: Dateien ohne Fenster: Dateiliste, Textsuche und Markdown-Index hängen an der Umgebung

**What to build:** Die Dateiliste, die Textsuche und der Markdown-Index hängen an der Umgebung und an einem Abonnenten statt an einem Fenster, damit die Gruppen des Bereichs sie ohne Fenster rufen können.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 126, 267, 278

**Anforderungen:** A2, A4

Bindung laut [Tabelle](../../architecture/research/einordnung/a-dateien.md), Abschnitt „Weitere Punkte“: je eine Dateiliste und eine Textsuche je Fenster, der Markdown-Index je Fenster; den ersten Teil (Ordnerwächter, Vorschau) löst 95. Betroffen sind `src/main/ipc/routes/search.ts` und die Dienste `file-search.ts`, `text-search.ts`, `markdown-index.ts` und `markdown-links.ts` unter `src/main/explorer/`; die Dienste selbst hat die Erhebung nicht gelesen. Dieses Ticket legt keine Operation an.

## Abnahmekriterien

- [ ] Der Markdown-Index gehört zur Umgebung, nicht zum Fenster (`scopeOf(sender)` in `src/main/ipc/routes/search.ts`): Zwei Fenster und ein Aufrufer ohne Fenster lesen denselben Index.
  - Prüfung: standard · Test: zwei Fenster einer Umgebung, der Index wird einmal gebaut · manual
- [ ] Dateiliste (`file-search.ts`) und Textsuche (`text-search.ts`) laufen je Abonnent: Eine neue Suche beendet nur die vorige desselben Abonnenten. Die Routen `search.start` und `search.textStart` halten für das Fenster weiter eine Liste und eine Suche; Vertrag und Oberfläche bleiben unverändert.
  - Prüfung: standard · Unit-Test mit zwei Abonnenten und je einer laufenden Suche; die bestehenden Tests der Route laufen · manual
- [ ] Schließt die Umgebung, enden ihre Suchen und ihr Index; ohne Fenster bleibt nichts davon zurück.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster: Umgebung öffnen, suchen, Umgebung schließen, keine Suche und kein Index bleibt · manual
- [ ] Im Fenster verhalten sich Suche, Linkvorschläge und die Liste der Links eines Dokuments wie vorher.
  - Prüfung: standard · Bestehende Unit-Tests laufen; die betroffenen E2E-Journeys · manual
- [ ] `search.markdownPaths` ist aus Vertrag und Route entfernt (E126); die Liste steckt in `search.markdownSuggestions`.
  - Prüfung: standard · Textsuche nach `markdownPaths` unter `src` und `tests` ohne Treffer · manual
- [ ] Dateiliste, Textsuche und Markdown-Index liefern einem Abonnenten, der nicht `owner` ist, aus Minimaps Datenordner keinen Namen, Pfad oder Treffer (Regel aus agenten-zugriff/65; E267, E278). Ein Index darf für alle derselbe sein; gefiltert wird je Abonnent. Für `owner` bleibt es wie vorher.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Dienst eine Zeile mit Probe; Test: `owner` und ein Aufrufer anderer Art am selben Index · manual

## Comments

- 2026-12-25 (Prüfung der Einordnung von #79, PLAN79-2): Das letzte Kriterium kam dazu. Bisher wies das Ticket nur Pfade außerhalb des Ordners ab; persönliche Whiteboards wären über ihren Pfad lesbar oder änderbar gewesen, sobald das Profil in der Umgebung liegt oder umgekehrt. Geschützt ist nur, was E267 nennt, nicht das übrige Profil. Die Prüfung baut 96, das vor 93, 97 und 94 kommt.
- 2026-12-25 (zweite Prüfung der Einordnung von #79): Dieselbe Frage stellen auch app-whiteboards/08, git/08, 09 und 12, sessions/81, agent-inbox/63 und agent-harness/11. Keines davon ist hier Blocker oder umgekehrt: Wer zuerst drankommt, baut die Funktion nach dem letzten Kriterium dieses Tickets, die übrigen rufen sie.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt. Die Funktion baut agenten-zugriff/65, nicht mehr dieses Ticket; die zwei Kommentare darüber sind insoweit überholt (PLAN79-12). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
