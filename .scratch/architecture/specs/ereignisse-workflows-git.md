# Ereignisse je Erweiterung, Workflows und Git

Plan vom 19. Dezember 2026, Fortsetzung der Erweiterungs-Architektur ([Erweiterungen](../../erweiterungen/spec.md) Q29–Q37, [ADR 0027](../../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md)). Grundsatz: [ADR 0033](../../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md). Tickets 123 bis 133.

Drei Ziele des Nutzers:

1. Jede Kern-Erweiterung bringt ihre eigenen Ereignisse mit. Das Ereignissystem ist für Entwickler und Agenten leicht zu benutzen und passt zum Plugin-System.
2. Workflows und Ereignisse greifen ineinander: Läufe melden nützliche Ereignisse, und Ereignisse lösen Workflows aus.
3. Git wird eine Kern-Erweiterung und meldet seine Ereignisse über dasselbe System.

## Ausgangslage (Stand `main`, b81bb1bce)

- Der Katalog ist eine geschlossene Liste in `src/shared/contract/events/` mit 11 Ereignissen aus sechs Bereichen des Kerns (`session`, `ticket`, `environment`, `terminal`, `files`, `extension`). `definePlugin` (`src/shared/plugins/define.ts`) kennt kein Feld `events`. Die vier Kern-Erweiterungen (`system-monitor`, `inbox`, `canvas`, `worktrees`) melden nichts. Nur Nutzer-Erweiterungen erklären eigene Ereignisse `ext.<id>.*` im Manifest (erweiterungen/16).
- Workflow-Auslöser (`src/main/workflows/triggers/`) fragen bei jedem `tick` den Zustand ab: `stat` für Dateien, Status des Tickets, `git head`. Sie hängen nicht am `EventSink`. Läufe melden nichts nach außen; ihr Zustand steht nur im Laufjournal (workflows/12).
- Git liegt in rund 50 Dateien unter `src/main/git/` und in den Vertragsbereichen `git`, `git-bar`, `git-actions` und `worktrees`. Nur die Verwaltung der Worktrees ist eine Kern-Erweiterung (erweiterungen/08). Es gibt kein Ereignis `git.*`. Die API v1 schließt rohes Git aus (Q21).
- Parallel läuft die Erweiterungs-Architektur auf `erweiterungen/19` bis `39` (API v1 für Kern-Teile, ein Beschreiber für Kern und Nutzer, Fähigkeiten, `pluginSwitches`). Dieser Plan baut auf 19, 25 und 37 auf; wo er sie berührt, steht es unter „Offen“.
- Auslöser fragen nur, solange ein Fenster der Umgebung offen ist (`poll` alle 5 s in `src/main/ipc/routes/workflow-runs.ts`). Eine Änderung bei geschlossener App finden sie beim nächsten Öffnen über den Stempel.

## Entscheidungen (Nutzer, 19. Dezember 2026)

- **E1 Ereignisse in `definePlugin`:** Eine Kern-Erweiterung erklärt ihre Ereignisse im Feld `events` ihrer Einheit, mit demselben Baustein `coreEvent()` wie der Kern. Der Katalog entsteht aus den Ereignissen des Kerns und denen aus `corePlugins`. Ereignisse von Kern-Erweiterungen behalten einfache Namen `<erweiterung>.<was-geschah>` (etwa `inbox.message-received`), ohne `ext.`; Nutzer-Erweiterungen bleiben bei `ext.<id>.*`. Ist eine Erweiterung abgeschaltet, fehlen ihre Ereignisse im Katalog zur Laufzeit, wie bei Nutzer-Erweiterungen. Der Typ-Katalog (Namen, Nutzlasten, Typenpaket) bleibt statisch und vollständig.
- **E2 Ereignisse ersetzen das Abfragen:** Ein Start- oder Warteereignis eines Workflows nennt ein Ereignis des Katalogs (Kern, Kern-Erweiterung oder `ext.<id>.*`) mit einem Filter auf Felder der Nutzlast. Die heutigen Arten `file`, `ticket`, `feature`, `git` und `completion` werden auf Ereignisse abgebildet. Der `tick` fragt keinen Zustand mehr ab, nur Zeitpläne und Zeitgeber bleiben an der Uhr. Verpasstes liest die Aktivierung über ihren Cursor (`events.since`). Das Journal kennt aber nur, was ein laufender Wächter sah. Was geschah, während die App zu war oder kein Fenster der Umgebung offen war, steht in keinem Ereignis. Darum behält jede Aktivierung ihren Stempel (Baseline) und vergleicht den Zustand einmal bei jedem Öffnen der Umgebung und bei `expired`; danach hört sie nur noch auf Ereignisse. (Nachtrag nach der Durchsicht vom 19. Dezember 2026: Ohne diesen Vergleich verlöre der Ereignisweg Änderungen, die das heutige Abfragen findet.) Lokale Aktivierung, Zuständigkeit, Duplikate und Zyklen (`cycles.ts`) gelten unverändert. Läufe melden `workflow.*`.
- **E3 Git als feste Kern-Erweiterung `git`:** Sie lässt sich nicht abschalten, weil Sessions, Autopilot und workflows/19 Git brauchen. Sie besitzt die Git-Ports, die Wächter für Branch und Checkout, den Eintrag in der Statusleiste und die Git-Leiste und meldet `git.*`. `worktrees` nutzt sie (`uses: ['git']`). Rohes Git bleibt außerhalb der API v1 (Q21). Erweiterungen bekommen die Ereignisse und benannte Lesefunktionen.
- **E4 Leicht für Entwickler und Agenten:** Dazu gehören alle vier Teile:
  - eine typisierte API mit Helfern (`defineEvents`, `events.on` mit Vervollständigung der Namen, `once`, Filter);
  - ein Testbaukasten (Fake-Sink, `expectEvent`, Rezept);
  - eine Doku je Erweiterung, erzeugt aus den Definitionen;
  - MCP-Werkzeuge für Agenten (`list_events` mit Beispiel und Herkunft, `events_since` nur zum Lesen).

### E5 Vorher und nachher (Nutzer, 19. Dezember 2026)

Läufe und Aufgaben melden sich vorher und nachher: `workflow.run-started`/`run-ended` und `workflow.task-started`/`task-ended` (128). Vor dem Lauf und vor jeder Aufgabe können Erweiterungen eingreifen, also ablehnen oder deklarierte Eingabefelder ändern (136). Ereignisse bleiben Tatsachen, die nichts aufhalten; der Eingriff ist ein eigener, abwartender Aufruf, fail-closed nach 5 Sekunden.

### E6 Eine Schnittstelle, kein Wildwuchs (Nutzer, 19. Dezember 2026)

Am Ende des Laufs nutzt jeder Verbraucher von Git eine Schnittstelle der Erweiterung `git` (134), und jede Meldung „etwas ist passiert“ läuft über den Ereigniskatalog (135). Beides prüft ein Lint-Test, damit es so bleibt.

## Leitplanken (gelten für jedes Ticket)

- Ereignisse bleiben nur zum Lesen (ADR 0027): Ein Ereignis hält nichts auf. Ein Workflow, der auf ein Ereignis startet, ist ein Abonnent, der einen Befehl ausführt. Ablehnen und Ändern vor Lauf und Aufgabe ist ein eigener Mechanismus, der Eingriff (E5, 136), kein Ereignis.
- Nutzlast nur aus Kennungen, Marken und Wörtern geschlossener Mengen (Q31). Neu als Kennungen zugelassen sind Branch-Namen (Schema nach `git check-ref-format`, höchstens 255 Zeichen), Commit-Hashes (40 oder 64 Hex-Zeichen), Lauf-IDs und Workflow-IDs. Zahlen stehen nicht in der Nutzlast; ein Zustand ist ein Wort (`ahead`, `behind`, `diverged`).
- Keine hochfrequenten Ereignisse (Q34): nur Übergänge, die ein Mensch oder eine Integration braucht. Ausnahme nach E5: Beginn und Ende einer Aufgabe (`task-started`, `task-ended`), keine Ereignisse für Gateways und Flüsse.
- Jede Kern-Erweiterung erklärt `events`, auch leer; ein Lint-Test hält das für jeden Eintrag von `corePlugins` fest, also auch für die kommenden aus erweiterungen/30 bis 32 und 36.
- Jedes Ereignis entsteht an genau einer Stelle (`ORIGINS` in `tests/lint/ereignisse-des-kerns.test.ts`). Jede Änderung steht in `docs/breaking-changes.md`, und das Typenpaket wird neu geschrieben.
- Ereignisse entstehen aus Zuständen, nicht aus den Schreibern der App, wo das geht (Muster von `ticket.*`, erweiterungen/20). So melden sie auch, was Agenten, Editoren oder ein Terminal tun.

## Tickets

| Nr. | Ticket | Blockiert von |
|---|---|---|
| 123 | [Ereignisse in `definePlugin`, Katalog aus Kern und Erweiterungen](../issues/123-ereignisse-in-defineplugin.md) | – |
| 124 | [Typisierte Ereignis-API mit Helfern](../issues/124-typisierte-ereignis-api-mit-helfern.md) | 123 |
| 125 | [Testbaukasten und Rezept für Ereignisse](../issues/125-testbaukasten-fuer-ereignisse.md) | 123 |
| 126 | [Doku je Erweiterung und Ereignis-Werkzeuge über MCP](../issues/126-ereignis-doku-und-mcp-werkzeuge.md) | 123 |
| 127 | [Ereignisse der vorhandenen Kern-Erweiterungen](../issues/127-ereignisse-der-kern-erweiterungen.md) | 123, 125 |
| 128 | [Ereignisse der Workflow-Läufe](../issues/128-ereignisse-der-workflow-laeufe.md) | 123, 125 |
| 129 | [Workflows starten und warten auf Ereignisse](../issues/129-workflows-starten-auf-ereignisse.md) | 124, 128, 131 |
| 130 | [Git als feste Kern-Erweiterung](../issues/130-git-als-feste-kern-erweiterung.md) | 123 |
| 131 | [Ereignisse von Git](../issues/131-ereignisse-von-git.md) | 125, 130 |
| 132 | [Benannte Git-Lesefunktionen in der API v1](../issues/132-git-lesen-in-der-api-v1.md) | 130 |
| 133 | [Journey: Git-Ereignis startet Workflow, Lauf meldet sich](../issues/133-journey-ereignis-workflow-git.md) | 127, 129, 131, 134, 135, 136, 137, 138 |
| 134 | [Eine Git-Schnittstelle für alle Verbraucher](../issues/134-eine-git-schnittstelle-fuer-alle.md) | 130, 131, 132 |
| 135 | [Ein Weg für „etwas ist passiert“](../issues/135-ein-weg-fuer-meldungen.md) | 124, 127, 128, 131 |
| 137 | [Ein Dateiwächter je Umgebung](../issues/137-ein-dateiwaechter-je-umgebung.md) | 131, 135 |
| 138 | [Rest von 135](../issues/138-rest-ein-weg-fuer-meldungen.md) | 134, 135 |
| 136 | [Eingriffe vor Lauf und Aufgabe](../issues/136-eingriffe-vor-lauf-und-aufgabe.md) | 124, 128 |

Am 19. Dezember 2026 hat der Nutzer die Blocker aus der Erweiterungs-Architektur (erweiterungen/19, 25, 37) gelockert: gebaut wird auf `main`, die parallele Sitzung zieht nach.

Reihenfolge: zuerst 123. Danach laufen 124 bis 128 und 130 parallel. 131 und 132 folgen auf 130, 129 auf 128 und 131. 133 kommt zuletzt.

## Offen

- **Workflows als Kern-Erweiterung?** Die Workflows sind nicht in `corePlugins`. Bis eine Klärung (wie erweiterungen/33 für den Autopilot) das ändert, erklärt das Modul `src/shared/workflows/` seine Ereignisse `workflow.*` mit demselben Baustein im Katalog des Kerns. Zieht es später in eine Erweiterung, wandert nur die Liste mit.
- **Ursache eines Ereignisses:** Löst ein Lauf selbst etwas aus (Commit durch workflows/19, Ticket durch einen Agenten), erkennt `cycles.ts` den Kreis heute nur über die Lauf-ID. Ein Feld `run` an `git.*` geht nicht, weil die Wächter nicht wissen, wer schrieb. Vorschlag: Der Abgleich nutzt, was das Laufjournal schon kennt (Commit-Hash einer Git-Aktion, Pfad eines geschriebenen Tickets); `workflow.*` trägt `source`. Zu entscheiden in 129.
- **Fest statt abschaltbar:** entschieden am 19. Dezember 2026: eigene Marke `switch: 'fixed'` in `definePlugin` (130).
- **Ablage der Tickets:** 127 bis 132 ändern die Bereiche `erweiterungen`, `workflows` und `git`. Sie stehen hier, weil der Plan ein Ganzes ist; ob sie in ihre Bereiche ziehen, entscheidet der Nutzer.
