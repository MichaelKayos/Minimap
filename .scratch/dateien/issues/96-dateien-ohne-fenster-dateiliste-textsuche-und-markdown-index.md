---
stage: verify
---

# 96: Dateien ohne Fenster: Dateiliste, Textsuche und Markdown-Index hängen an der Umgebung

**What to build:** Die Dateiliste, die Textsuche und der Markdown-Index hängen an der Umgebung und an einem Abonnenten statt an einem Fenster, damit die Gruppen des Bereichs sie ohne Fenster rufen können.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 97, 126, 267, 278

**Anforderungen:** A2, A4

Bindung laut [Tabelle](../../architecture/research/einordnung/a-dateien.md), Abschnitt „Weitere Punkte“: je eine Dateiliste und eine Textsuche je Fenster, der Markdown-Index je Fenster; den ersten Teil (Ordnerwächter, Vorschau) löst 95. Betroffen sind `src/main/ipc/routes/search.ts` und die Dienste `file-search.ts`, `text-search.ts`, `markdown-index.ts` und `markdown-links.ts` unter `src/main/explorer/`; die Dienste selbst hat die Erhebung nicht gelesen. Dieses Ticket legt keine Operation an.

## Abnahmekriterien

- [x] Der Markdown-Index gehört zur Umgebung, nicht zum Fenster (`scopeOf(sender)` in `src/main/ipc/routes/search.ts`): Zwei Fenster und ein Aufrufer ohne Fenster lesen denselben Index.
  - Prüfung: standard · Test: zwei Fenster einer Umgebung, der Index wird einmal gebaut · manual
  - Beleg: test · `tests/unit/main/explorer/markdown-index.test.ts` teilt einen Durchlauf zwischen zwei Fenstern und einem Gast. · 9482c3999a
- [x] Dateiliste (`file-search.ts`) und Textsuche (`text-search.ts`) laufen je Abonnent: Eine neue Suche beendet nur die vorige desselben Abonnenten. Die Routen `search.start` und `search.textStart` halten für das Fenster weiter eine Liste und eine Suche; Vertrag und Oberfläche bleiben unverändert.
  - Prüfung: standard · Unit-Test mit zwei Abonnenten und je einer laufenden Suche; die bestehenden Tests der Route laufen · manual
  - Beleg: test · `tests/unit/main/explorer/file-search.test.ts` und `text-search.test.ts` prüfen parallele und ersetzte Abonnements. `tests/unit/main/app/compose-routen.test.ts` prüft zwei getrennte App-Instanzen. · 9482c3999a
- [x] Schließt die Umgebung, enden ihre Suchen und ihr Index; ohne Fenster bleibt nichts davon zurück.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster: Umgebung öffnen, suchen, Umgebung schließen, keine Suche und kein Index bleibt · manual
  - Beleg: test · `tests/unit/main/app/serve-core.file-watching.test.ts` prüft ohne Fenster das Schließen, den Abbruch und den Zugriff über alte Dienste. `tests/unit/main/explorer/searches.platform.test.ts` prüft den Abbruch zwischen Dateigruppen. · 9482c3999a
- [x] Im Fenster verhalten sich Suche, Linkvorschläge und die Liste der Links eines Dokuments wie vorher.
  - Prüfung: standard · Bestehende Unit-Tests laufen; die betroffenen E2E-Journeys · manual
  - Beleg: test · `tests/unit/main/ipc/routes/` mit `search.test.ts`, `markdown-links.test.ts` und `markdown-suggestions.test.ts` sowie [335 von 335 Electron-Fällen unter Linux](https://github.com/Luis85/Minimap-Fork/actions/runs/53204013607). · 9482c3999a
- [x] `search.markdownPaths` ist aus Vertrag und Route entfernt (E126); die Liste steckt in `search.markdownSuggestions`.
  - Prüfung: standard · Textsuche nach `markdownPaths` unter `src` und `tests` ohne Treffer · manual
  - Beleg: test · `rg "markdownPaths|markdown-paths" src tests` findet keine Treffer. · 9482c3999a
- [x] Dateiliste, Textsuche und Markdown-Index liefern einem Abonnenten, der nicht `owner` ist, aus Minimaps Datenordner keinen Namen, Pfad oder Treffer (Regel aus agenten-zugriff/65; E267, E278). Ein Index darf für alle derselbe sein; gefiltert wird je Abonnent. Für `owner` bleibt es wie vorher.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Dienst eine Zeile mit Probe; Test: `owner` und ein Aufrufer anderer Art am selben Index · manual
  - Beleg: test · `tests/unit/main/app/data-folder/services.platform.test.ts` prüft alle drei Dienste mit Besitzer und drei weiteren Aufruferarten in beiden Reihenfolgen. Die Plattformprobe der Suche prüft zusätzlich Verweise. · 9482c3999a

## Comments

- 2026-12-25 (Prüfung der Einordnung von #79, PLAN79-2): Das letzte Kriterium kam dazu. Bisher wies das Ticket nur Pfade außerhalb des Ordners ab; persönliche Whiteboards wären über ihren Pfad lesbar oder änderbar gewesen, sobald das Profil in der Umgebung liegt oder umgekehrt. Geschützt ist nur, was E267 nennt, nicht das übrige Profil. Die Prüfung baut 96, das vor 93, 97 und 94 kommt.
- 2026-12-25 (zweite Prüfung der Einordnung von #79): Dieselbe Frage stellen auch app-whiteboards/08, git/08, 09 und 12, sessions/81, agent-inbox/63 und agent-harness/11. Keines davon ist hier Blocker oder umgekehrt: Wer zuerst drankommt, baut die Funktion nach dem letzten Kriterium dieses Tickets, die übrigen rufen sie.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt. Die Funktion baut agenten-zugriff/65, nicht mehr dieses Ticket; die zwei Kommentare darüber sind insoweit überholt (PLAN79-12). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.

01.01.2027 · [EnvironmentService, PR #34](../../architecture/specs/environment-service.md) als gemeinsame Gegenprobe. Index und Suche dürfen eine Umgebung nicht allein durch Beobachtung offen halten. Die bestehenden Voraussetzungen und die Abnahme dieses Tickets bleiben erhalten.

- 01.01.2027 · [PR #47](https://github.com/Luis85/Minimap-Fork/pull/47) integriert die Dienste aus [dateien/95](95-dateien-ohne-fenster-ordnerwaechter-und-vorschau-haengen-an.md) mit dem EnvironmentService aus #34. Der Auflöser beendet die Dienste, das Fenster hält seine Abonnements. Kein zusätzlicher Öffnungsgrund und keine neue öffentliche Operation.
- Die unabhängigen Prüfungen führten zum Abbruch weiterer Dateiprüfungen nach dem Schließen und zur geordneten Fehlerbehandlung der Treffer. Die gemeinsame Trefferprüfung gehört zum Datenordner-Port. Der lokale Electron-Lauf bestand 333 Fälle sofort und den Shell-Wechsel einzeln. Der lokale Test mit 20 Kacheln überschritt die Grenze von 500 ms, in der CI bestand er unverändert.
