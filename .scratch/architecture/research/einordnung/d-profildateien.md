# Einordnung der Profildateien und Schlüssel (Vorarbeit zu app-rahmen/116)

Stand: Worktree `feature/zielarchitektur-umbau-tickets`, nur aus dem Code gelesen (kein echtes Profil). Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md`, Abschnitt „Einstellungen“, A14, A15, A28, E82, E88, E101. Alle Einordnungen sind Vorschläge für die Entscheidung des Nutzers. Nachgeführt am 25.12.2026 nach dem Abgleich mit `main` (Pull Request #79): fünf Dateien aus `APP_FILES` (`whiteboards-personal.json`, `whiteboard-views.json`, `pull-request-watch.json`, `workflow-proposals.json`, `session-server-files.json`) und der Ordner `whiteboards/`. Keine davon ist eine Einstellung oder trägt Rechte; die 67 Einstellungen aus E131 bleiben.

## Zusammenfassung

### Zahlen je Art

Eine Zeile ist ein Schlüssel oder ein Teil einer Datei: Eine Datei, die Verschiedenes mischt (etwa `autopilot.json` mit `config` und `memory`), zählt je Teil. Ordner mit vielen gleichartigen Dateien zählen einmal.

| Tabelle | Einstellung | Zustand der Oberfläche | Bestand | Laufzeitdaten | Zeilen |
|---|---|---|---|---|---|
| A · Schlüssel in `settings.json` (59 Kern, 4 Kern-Erweiterungen) | 36 | 25 | 0 | 2 | 63 |
| B · Dateien aus `APP_FILES` (74 ohne `settings.json`, in Teilen) | 21 | 12 | 24 | 33 | 90 |
| C · weitere Dateien und Ordner im Profil | 5 | 0 | 10 | 22 | 37 |
| D · Projektordner | 5 | 0 | 6 | 2 | 13 |
| **Summe** | **67** | **37** | **40** | **59** | **203** |

Von den 67 Zeilen der Art Einstellung: Geltung `app` 39, `folder` 22, offen 6. Von den `folder`-Zeilen liegen 5 schon im Projekt (Tabelle D). Von den 17 im Profil tragen 14 Rechte und bleiben darum im Profil je Ordner; zwei ohne Rechte gehörten mit `folder` ins Projekt (`workflow.json`, `studio-rules.json`), bei einer sind die Rechte offen (Grenzen der Inbox, Empfehlung: Profil).

`CORE_SETTINGS` hat 59 Schlüssel, 13 davon mit `perFolder`; vier weitere tragen den Ordner ohne den Helfer (`markdownPositions`, `markdownFolds`, `setupHintDismissed`, `setupOffered`). Von den 59 sind nur 32 Einstellungen im Sinn des Plans, 25 Zustand der Oberfläche, 2 Laufzeitdaten.

### Trägt Rechte

**Aus E88, im Code gefunden (9):**

- `pluginSwitches`: E88; strengster Wert: offen (≠ Vorgabe: ohne Eintrag ist eine Erweiterung an): „alle aus“ nähme auch Git, Inbox und die Seiten des Kerns
- `mcpServerExtensions`: E88; strengster Wert: `false` (≠ Vorgabe `true`)
- `mcpServerInbox`: E88; strengster Wert: `false` (≠ Vorgabe `true`)
- `mcpServerMinimap`: E88; strengster Wert: `false` (≠ Vorgabe `true`)
- `agentApiAccess`: E88; strengster Wert: `{}`: kein Zugriff (= Vorgabe); ungültiger Halter oder Stufe fällt schon heute weg
- `ollamaMcpServers`: E88; strengster Wert: `[]`: kein fremder Server (= Vorgabe)
- `interaction-settings.json`: E88: Schalter eines MCP-Servers; strengster Wert: aus (≠ Vorgabe: ein ungültiger Eintrag gilt heute als „ohne Eintrag“ und fällt auf `interactionsDefault`, das an sein kann)
- `extension-development.json`: E88 „Entwicklungsmodus“: hebt die Vertrauensfrage für diesen Ordner auf; strengster Wert: kein Ordner (heute schon)
- `remote-control/<SHA-256>.json`: E88 „Fernzugriff“: Gerät darf lesen, mit `control` steuern; strengster Wert: kein Gerät; `control: false`

Zu den Namen aus E88: „Schalter der MCP-Server“ sind `mcpServerExtensions`, `mcpServerInbox`, `mcpServerMinimap` und je Ordner `interaction-settings.json`. „Entwicklungsmodus“ hat keinen eigenen Schalter mehr: Er ist `pluginSwitches["extension-development"]` plus der Ordner in `extension-development.json`. „Fernzugriff“ steht nicht in `CORE_SETTINGS`: Gespeichert sind nur die gekoppelten Geräte unter `remote-control/`.

**Zusätzlich vorgeschlagen, Einstellungen (17):**

- `markdownImageAccess`: Vorschlag, nicht in E88; strengster Wert: `{}`: kein Host freigegeben (= Vorgabe)
- `mcpEndpointAutoStart`: Schalter eines Servers; strengster Wert: `false` (= Vorgabe)
- `ollamaFolderMcpServers`: gleiche Art, in E88 nicht genannt; strengster Wert: `[]` je Ordner (= Vorgabe)
- `interactionsDefault` (`interactions`): Schalter eines MCP-Servers; strengster Wert: `false` (= Vorgabe)
- `independent-reviews.json` · Schalter: Vorschlag: startet Agentenläufe ohne Klick; strengster Wert: `false` (heute schon: unlesbar heißt aus)
- `worktree-setup.json`: Vorschlag: Freigabe, Shell-Befehle aus `.minimap/worktree.json` auszuführen; strengster Wert: keine Freigabe (heute: unlesbar ist `unavailable`)
- `provider-policy.json`: Vorschlag: bestimmt, welche Anbieter, Modelle und Arten im Ordner laufen, auch unbeaufsichtigt; strengster Wert: `{ trusted: false }`: kein Anbieter startet (≠ Vorgabe: ohne Regel ist alles erlaubt). Eine unlesbare Datei sperrt heute schon (`localRules`)
- `provider-settings.json` · `accounts:<Ordner>`: Vorschlag: lässt Konten in einem Projekt zu; strengster Wert: `[]`: kein Konto (≠ Vorgabe: ohne Eintrag gelten alle; heute schon: defekt heißt keins)
- `autopilot.json` · `config`: Vorschlag: `on` startet Sessions ohne Klick, `profile` ist ihr Rechteprofil; strengster Wert: `on: false` (= Vorgabe); `profile`: `read-only` (≠ Vorgabe: ein ungültiges Profil fällt heute auf `workspace`, das weiteste der drei: `read-only`, `approval`, `workspace`)
- `inbox-background.json`: Vorschlag: schaltet einen Modus ein, in dem Agenten ohne Fenster arbeiten; strengster Wert: `false`
- `extension-trust.json`: Vertrauen lässt Code aus `.minimap/extensions/` starten; strengster Wert: nicht vertraut (heute schon)
- `cli-calls.json` · `programs`: Vorschlag: bestimmt, welches Programm als Agent startet; strengster Wert: kein Pfad: automatische Suche (heute schon)
- `cli-calls.json` · `paths.<weg>.entries`, `extra`, `profiles`: Vorschlag: ändert, mit welchen Schaltern und Rechten ein Agent startet; strengster Wert: keine Abweichung: der eingebaute Aufruf
- `cli-calls.json` · `paths.<weg>.env`: Vorschlag, wie oben; strengster Wert: keine Variable
- `inbox-roles-<id>.json`: Vorschlag: bestätigte Rolle eines Agenten, entspricht der Aktivierung aus E107; strengster Wert: nicht bestätigt
- `inbox-access-<id>.json` · `trust`: Vorschlag: senkt, wofür gefragt wird; strengster Wert: `approval` (= Vorgabe; unlesbar ist heute `unavailable`)
- `extension-data/pull-requests/settings.json`: Vorschlag: erlaubt den automatischen Start je PR und Schritte auf GitHub ohne Klick; strengster Wert: `mode: manual`, kein Start (≠ Vorgabe `assisted` mit `parallel: 4`; unlesbar heißt heute schon 0 Starts)

**Register und Zugänge, die Rechte geben, aber keine Einstellungen sind (9, siehe offen 7):**

- `workflow-policy.json` · Freigaben: Freigabe von Rechten an einen Workflow; strengster Wert: keine Freigabe
- `workflow-policy.json` · Geheimnisse: gibt einem Workflow ein Geheimnis; strengster Wert: kein Geheimnis lesbar
- `native-automations.json`: eine eingeschaltete Prüfung startet Läufe nach Plan ohne Klick; `confirmed: true` ist die Bestätigung; strengster Wert: keine Prüfung läuft
- `workflow-triggers.json`: eine Aktivierung lässt einen Workflow mit ihren Rechten von selbst laufen; strengster Wert: keine Aktivierung
- `extension-tools.json`: gibt einer Session `reload` und `status` für eine Erweiterung; strengster Wert: kein Grant
- `inbox-access-<id>.json` · `entries`: Zugriff fremder Clients auf die Inbox; strengster Wert: keine Erteilung
- `agent-api/clients.json`: ein Token ist der Zugang eines fremden Clients; seine Stufe steht in `agentApiAccess`; strengster Wert: kein Token gilt (heute: `unreadable`)
- `mcp-endpoint/token`: wer es hat, erreicht den Endpunkt; strengster Wert: kein Token: kein Zugang
- `inbox-identities/`, `inbox-clients/`, `inbox-runs/`: Identität eines Clients der Inbox; strengster Wert: keine Identität

Elf Zeilen der rechte-tragenden Einstellungen gelten app-weit (`cli-calls.json` zählt in drei Teilen; siehe offen 16); app-rahmen/119 braucht die ersten beiden Listen.

**Vorgabe und strengster Wert weichen ab (9):** `pluginSwitches`, `mcpServerExtensions`, `mcpServerInbox`, `mcpServerMinimap`, `provider-policy.json`, `provider-settings.json` · `accounts:<Ordner>`, `autopilot.json` · `config`, `interaction-settings.json`, `extension-data/pull-requests/settings.json`. Für diese Schlüssel reicht „ungültig fällt auf die Vorgabe“ (`readSettings`) nicht; app-rahmen/119 braucht je Schlüssel einen eigenen strengsten Wert.

**Rechte offen (4):** `claudeSafeMode`, `review-history-off.json`, `provider-settings.json` · `account:<Ordner>`, `agent-inbox/<SHA-256>.jsonl` · Grenzen (siehe „Offen“).

### Geheimnisse im Klartext

- `ollamaMcpServers`: `env`-Werte im Klartext; auch `args` und `url` können Tokens tragen
- `ollamaFolderMcpServers`: wie `ollamaMcpServers`
- `cli-calls.json` · `paths.<weg>.env`: `value` im Klartext; `secret` kürzt nur Vorschau und Protokoll
- `agent-api/server/`, `studio-tool/`, `interactions-tool/`, `extension-tools/`, `work-context-mcp/`: kurzlebig: einmaliges Token (32 Zufallsbytes) für die Pipe; nur für `studio-tool` gelesen
- `mcp-endpoint/token`: Klartext
- `remote-control/local.pem`: privater TLS-Schlüssel im Klartext
- `remote-control/cert.pem`, `key.pem`: privater Schlüssel im Klartext
- `inbox-identities/`, `inbox-clients/`, `inbox-runs/`: privater Schlüssel im Klartext

Möglich, aber nicht vom Kern bestimmt: `cli-calls.json` · `paths.<weg>.entries`, `extra`, `profiles`; `extension-data/<id>/settings.json`; `extension-data/<id>/data.json`; `.minimap/extension-settings/<id>.json`.

Nicht im Klartext: `workflow-policy.json` (`secrets[].ciphertext`, `WorkflowCipher`) und `codex/registration.bin` (Tresor des Systems). Nur Hashes: `agent-api/clients.json`, `remote-control/<SHA-256>.json`, `accounts.json`. Einstellungen im engeren Sinn sind von den Klartext-Fällen nur drei: `ollamaMcpServers[].env`, `ollamaFolderMcpServers[].env` und `cli-calls.json` `paths.<weg>.env`; sie sind die Kandidaten für die Art `secret` mit Schlüsselbund. Der Plan nennt bisher nur den ersten.

### Offen: Die Regel entscheidet nicht

Der Plan sagt: „Eine persönliche Einstellung je Ordner ohne Rechte gibt es nicht.“ Im Code gibt es sie. Daraus kommen die Fragen 1a bis 1f; die übrigen betreffen das Merkmal „trägt Rechte“ und die Grenze der Schicht.

| Nr. | Schlüssel | Frage | Empfehlung |
|---|---|---|---|
| 1a | `ollamaFolderModels` | Soll das Standardmodell je Ordner ins Projekt wandern, obwohl jeder Rechner andere Modelle installiert hat? | Eigene Definition mit Geltung `folder` im Projekt; fehlt das Modell lokal, gilt `ollamaModel`. Teilen ist harmlos. |
| 1b | `provider-settings.json` `account:<Ordner>` | Das Standardkonto je Ordner nennt ein Konto dieses Rechners und lässt sich nicht teilen. Wohin? | Als „trägt Rechte“ führen, zusammen mit `accounts:<Ordner>`: Es bestimmt, mit wessen Abo im Ordner gearbeitet wird. Profil je Ordner. |
| 1c | `provider-settings.json` `folder:<Ordner>` | Soll das Team das Anbieterziel eines Ordners teilen? | Nein: Welcher Anbieter läuft, hängt am eigenen Abo. Zur Regel des Ordners legen (`provider-policy.json`), Profil je Ordner. |
| 1d | `review-history-off.json` (und der Eintrag in `review-history.json` als „an“) | Ist die Einwilligung in den lokalen Rückblick eine Einstellung mit Rechten? | Ja: Profil je Ordner, strengster Wert „aus“, wie heute. Im Projekt gäbe das Repo die Einwilligung für andere. |
| 1e | `worktreeLocation` in `WorkflowConfig` | Der Ort der Worktrees kann ein absoluter Pfad dieses Rechners sein. Darf er im Projekt stehen? | Im Projekt nur relative Orte; ein absoluter Ort wird eine Einstellung mit Geltung `app`. |
| 1f | `inbox-view.json` `archiveDays`, `notices` | Heute je Ordner im Profil. `app` oder `folder`? | `app`: eine Wahl für alle Ordner. Hinweise sind persönlich; die Archivfrist braucht keine Abweichung je Ordner. |
| 2 | `pluginSwitches` | Was ist der strengste Wert? „Alle aus“ nähme auch Git, Inbox und Seiten des Kerns. | Unlesbar: jede Nutzer-Erweiterung aus, jede Kern-Erweiterung nach ihrem `defaultSwitch`; `extension-development` aus. |
| 3 | `claudeSafeMode` | Trägt der Schalter Rechte? Aus (Vorgabe) gibt mehr; „an“ nimmt den Server `minimap` aus dem Lauf. | Nein. Mit Geltung `app` schreibt ohnehin nur der Besitzer; ein strengster Wert `true` nähme laufenden Sessions still die Ansicht. |
| 4 | `mcpServerExtensions`, `mcpServerInbox`, `mcpServerMinimap` | Gilt bei unlesbarer `settings.json` wirklich „alle drei aus“, auch für eigene Sessions über stdio? | Ja, so verlangt es A28; das Fenster zeigt es als Wort (app-rahmen/119). Die Vorgabe bleibt `true`. |
| 5 | `autopilot.json` `config` | Teilt das Team die Konfiguration des Autopiloten (Spalte, Vorlagen, Grenzen), oder bleibt alles lokal (Q4 der Spec)? | Ganz im Profil je Ordner, als ein Wert mit Rechten: Er steuert Läufe ohne Klick (ob, wie viele, wie lange, mit welchem Profil). Keine Aufteilung. |
| 6 | Grenzen der Inbox (im Journal `agent-inbox/<SHA-256>.jsonl`) | Sind Laufgrenzen für Agenten Einstellungen mit Rechten? Heute liegen sie im Journal. | Ja, Profil je Ordner; heraus aus dem Journal in die Schicht. Im Projekt könnte ein Repo `concurrent` und `activations` hochsetzen. |
| 7 | Register von Erteilungen: `workflow-policy.json` (Freigaben), `workflow-triggers.json`, `inbox-access-<id>.json` `entries`, `extension-tools.json`, `agent-api/clients.json`, `remote-control/<SHA-256>.json`, `native-automations.json` | Gehören Erteilungen mit Frist, Zustand oder Hash in die Einstellungsschicht? | Nein, eigene Bestände außerhalb der Schicht (`extension-tools.json` ist an eine Session gebunden und zählt als Laufzeitdaten). Für sie gelten dieselben drei Regeln als Kriterium: nur im Profil, nur der Besitzer schreibt, unlesbar heißt nichts erteilt. In die Schicht gehören die einfachen Schalter und Listen je Ordner (`agentApiAccess`, `interaction-settings`, `extension-trust`, `worktree-setup`, Schalter der unabhängigen Review, `inbox-background`, `trust` der Inbox). |
| 8 | `harnessRules` | Ein Wert hält Muster für alle Ordner und je Projekt. Zwei Definitionen? Projektteil teilen? | Zwei Definitionen: `global` mit `app`, die Regeln je Projekt mit `folder` im Projekt. Teilen ist unkritisch (Aufbewahrung von Protokollen). |
| 9 | `workflow.json` im Profil | Dieselbe Konfiguration hat zwei Ablagen (Profil und `.minimap/workflow.json`). Entfällt die lokale? | Ja: genau eine Ablage im Projekt. Der Umzug schreibt nur auf Klick ins Repo; bis dahin liest die Schicht den lokalen Wert als Altbestand. |
| 10 | Ansichtswahlen ohne Zeile auf der Einstellungsseite: `markdownMode`, `sessionsLayout`, `workflowLayout`, `workflowLibraryLayout`, `workflowOpenOnly`, `sessionTreeGrouping`, `preferredSessionKind` | Zustand der Oberfläche oder Einstellung? | Zustand, bis auf `preferredSessionKind` (Einstellung, `app`; siehe 15). |
| 11 | `markdownImageAccess` | Trägt die Liste freigegebener Bild-Hosts Rechte? | Ja: Profil je Ordner, strengster Wert „kein Host“. |
| 12 | `prices.json` | Einstellung der Schicht oder Bestand mit eigenem Dialog? Fürs Team teilen? | Bestand außerhalb der Schicht, im Profil; die Momentaufnahme fürs Team trägt die Kosten schon. |
| 13 | `studio-rules.json` | Teilt das Team die gewählte Regel je Projekt? | Vermutlich ja (`folder` im Projekt); der Zweck der Regel ist hier nicht gelesen, vor der Entscheidung prüfen. |
| 14 | `cli-calls.json` (`programs`, `paths`) | Tragen Programmpfad und Abweichungen der Aufrufe Rechte? | Ja: Sie bestimmen, welches Programm mit welchen Schaltern als Agent startet. Geltung `app`, nur der Besitzer schreibt, Werte nie über CLI oder MCP lesbar. |
| 15 | `defaultProvider`, `preferredSessionKind` neben `provider-settings.json` `defaults.primary` | Drei Schlüssel beschreiben das Standardziel; die zwei in `settings.json` wirken nur noch als Rückfall. Entfallen sie? | Ja: eine Definition (das Ziel). Die zwei alten Schlüssel wandern einmal vorwärts und verschwinden. |
| 16 | Rechte-tragende Schlüssel mit Geltung `app`: `pluginSwitches`, die drei `mcpServer*`, `mcpEndpointAutoStart`, `ollamaMcpServers`, `interactionsDefault`, `extension-development.json`, `cli-calls.json` | Der Plan sagt „was Rechte trägt, im Profil je Ordner“. E88 nennt aber selbst app-weite Schlüssel. Bleiben sie app-weit? | Ja. Den Satz im Plan trennen: „trägt Rechte“ heißt nur der Besitzer schreibt und unlesbar gilt der strengste Wert, bei jeder Geltung; „Profil je Ordner statt Projekt“ gilt nur für `folder`. |


### Welche Schlüssel den Ort wechseln würden

**Profil → Projekt (`.minimap/`), wenn die Empfehlungen gelten:**

- `workflow.json` (lokale Workflow-Konfiguration je Ordner) → `.minimap/workflow.json`. Teilen sinnvoll; ohne absoluten `worktreeLocation` (offen 9, 1e).
- `harnessRules.projects[]` → eigene Definition mit `folder`. Teilen unkritisch (offen 8).
- `ollamaFolderModels` → eigene Definition mit `folder`. Teilen harmlos (offen 1a).
- `studio-rules.json` → `folder`. Teilen vermutlich sinnvoll, ungeprüft (offen 13).

**Bewusst nicht ins Projekt, obwohl je Ordner (bleiben im Profil je Ordner, weil sie Rechte tragen):** `agentApiAccess`, `ollamaFolderMcpServers`, `markdownImageAccess`, `interaction-settings.json`, `extension-trust.json`, `worktree-setup.json`, `provider-policy.json`, `provider-settings.json` `accounts:<Ordner>`, `autopilot.json` `config`, `extension-data/pull-requests/settings.json`, Schalter in `independent-reviews.json`, `inbox-background.json`, `inbox-roles-<id>.json`, `inbox-access-<id>.json` `trust`; nach den Empfehlungen zu offen 1b, 1c, 1d und 6 auch `account:<Ordner>`, `folder:<Ordner>`, `review-history-off.json` und die Grenzen der Inbox. Teilen wäre hier riskant: Ein geklontes Repo gäbe sich selbst Zugriff oder startete Läufe.

**Je Ordner → `app` (verliert die Abweichung je Ordner):** `inbox-view.json` `archiveDays` und `notices` (offen 1f).

**Projekt → Profil:** kein bestehender Schlüssel. Festzuhalten ist die Regel für das, was im Projekt Rechte nur nennt: `.minimap/agents/<id>.md` (`activation`, `capabilityProfile`, `allowedTargets`), `.minimap/worktree.json`, `.minimap/workflows/`, `.minimap/extensions/`. Wirksam wird es jeweils erst durch den Eintrag im Profil.

**Wechsel der Datei innerhalb des Profils (kein Ortswechsel):**

- Die rechte-tragenden Einstellungen aus eigenen Dateien (`interaction-settings.json`, `extension-trust.json`, `worktree-setup.json`, `provider-policy.json`, `extension-development.json`, `cli-calls.json` und die übrigen aus der Liste oben) ziehen in die Ablage der Schicht; `interactionsDefault` und die Schalter in `settings.json` bekommen den Namensraum ihres Besitzers.
- Die 25 Zustands-Schlüssel und die zwei Merker (`setupOffered`, `closeHintShown`) aus `settings.json` verlassen die Einstellungsdatei in einen Speicher für den Zustand der Oberfläche.
- Geheimnisse (`ollamaMcpServers[].env`, `ollamaFolderMcpServers[].env`, `cli-calls.json` `paths.<weg>.env`) wandern in den Schlüsselbund; die Datei hält nur den Verweis.
- `defaultProvider` und `preferredSessionKind` gehen in `provider-settings.json` `defaults.primary` auf, wenn offen 15 so entschieden wird.

## Tabelle A: `settings.json` im Profil

Schreiber: nur `createSettings` (`src/main/settings/`) über `src/main/adapters/app-data/settings.ts`, ein Schlüssel je Aufruf (`AppData.setKey`). Schema: `CORE_SETTINGS` in `src/shared/settings.ts`. Spalte „je Ordner heute“: ob der Wert im Profil schon nach Ordner getrennt liegt.

| Schlüssel | Typ | Vorgabe | Zweck | Art | Geltung | je Ordner heute | trägt Rechte | strengster Wert | Geheimnis | Anmerkung |
|---|---|---|---|---|---|---|---|---|---|---|
| markdownImageAccess | je Ordner: Hostname → `allow`/`block` (≤ 1000) | `{}` | Externe Bild-Hosts der Markdown-Vorschau freigeben oder sperren | Einstellung | folder | ja (`perFolder`) | ja (Vorschlag, nicht in E88) | `{}`: kein Host freigegeben (= Vorgabe) | nein | Bleibt im Profil je Ordner. Im Projekt könnte ein fremdes Repo Hosts vorab freigeben (Nachladen von Bildern = Netzzugriff). Siehe offen 11. |
| markdownSelection | boolean | `true` | Werkzeugleiste an markiertem Text der Vorschau (`ReaderFields.vue`) | Einstellung | app | nein | nein | – | nein |  |
| markdownLinkPreview | boolean | `true` | Dokumentverweise in der Vorschau (Zeile „reader-fields“) | Einstellung | app | nein | nein | – | nein |  |
| markdownShortCode | boolean | `true` | Lange Codeblöcke kürzen | Einstellung | app | nein | nein | – | nein |  |
| markdownShare | ganze Zahl 20–80 | `50` | Gezogene Teilung der geteilten Ansicht in Prozent | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| markdownMode | `read` / `split` / `source` | `read` | Zuletzt gewählter Modus der Markdown-Ansicht | Zustand der Oberfläche | – | nein | nein | – | nein | Ansichtswahl, siehe offen 10. |
| markdownDoubleClick | boolean | `true` | Doppelklick in der Vorschau wechselt zur Quelle | Einstellung | app | nein | nein | – | nein |  |
| markdownPositions | Schlüssel (Umgebung + Datei) → Zahl, ≤ 100 | `{}` | Leseposition je Dokument | Zustand der Oberfläche | – | ja (im Schlüssel, ohne `perFolder`) | nein | – | nein |  |
| markdownHistory | `{ enabled, days, perFile, mib }` | `{ true, 30, 50, 250 }` | Lokale Versionen von Markdown-Dateien: an, Tage, Versionen je Datei, Größe | Einstellung | app | nein | nein | – | nein |  |
| markdownFolds | Schlüssel (Umgebung + Datei) → Liste, ≤ 100 | `{}` | Zugeklappte Abschnitte je Dokument | Zustand der Oberfläche | – | ja (im Schlüssel) | nein | – | nein |  |
| markdownReader | `{ font, size, width, leading, metadata, theme }` | `font: sans`, `size: 15`, `leading: workspace`, `width: full`, `metadata: false`, `theme: minimap` | Darstellung der Dateivorschau, Ziel von „Zurücksetzen“ | Einstellung | app | nein | nein | – | nein |  |
| autoSave | boolean | `false` | „Automatisch speichern“ (Menü Datei) | Einstellung | app | nein | nein | – | nein |  |
| language | `system` / `de` / `en` | `system` | Sprache der Oberfläche | Einstellung | app | nein | nein | – | nein |  |
| sidebarWidth | ganze Zahl oder `null` | `null` | Gezogene Breite der Seitenleiste | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| rightSidebarWidth | ganze Zahl oder `null` | `null` | Gezogene Breite der rechten Seitenleiste | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| sidebarCollapsed | boolean | `false` | Seitenleiste eingeklappt | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| ribbonExpanded | boolean | `false` | Ribbon mit Beschriftung (Zeile „Ribbon“) | Einstellung | app | nein | nein | – | nein |  |
| ribbonOrder | Liste von Bereichen | `[]` | Reihenfolge der Ribbon-Bereiche | Einstellung | app | nein | nein | – | nein |  |
| ribbonHidden | Liste von Bereichen | `[]` | Ausgeblendete Ribbon-Bereiche | Einstellung | app | nein | nein | – | nein |  |
| projectMapView | je Ordner: `{ list, overview, days }` | `{}` | Ansicht der Projektkarte je Ordner (`project-map-navigation.ts`); der Kommentar darüber im Code beschreibt `sidebarTabs` | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| sidebarTabs | je Ordner: Ribbon-Bereich | `{}` | Zuletzt gewählter Ribbon-Bereich je Ordner | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| gitBar | je Ordner: `{ open, width, firstParent, collapsed }` | `{}` | Git-Leiste je Umgebung: offen, Breite, „Nur Branch-Linie“, zugeklappte Abschnitte | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| nativeCompanions | je Ordner: `preview` / `team` / `changes` / `environment` / `plan` | `{}` | Zuletzt gewählter Begleiter neben dem nativen Chat | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| defaultProvider | Anbieter-ID | `DEFAULT_PROVIDER_ID` | Standard-Anbieter neuer Sessions | Einstellung | app | nein | nein | – | nein | Altschlüssel: wirkt nur noch als Rückfall, solange `provider-settings.json` kein `defaults` hat (`fallback` in `provider-registry.ts`, `defaults` in `provider-profile.ts`); danach gilt `defaults.primary`. Siehe offen 15. |
| preferredSessionKind | `terminal` / `native` | `terminal` | Bevorzugte Art neuer Sessions | Einstellung | app | nein | nein | – | nein | Altschlüssel wie `defaultProvider`: nur Rückfall für `defaults.primary`. Siehe offen 15. |
| providerActions | `provider-first` / `-second` / `-third` → Ziel, `settings` oder `dialog` | `{}` | Kurzbefehle der Anbieter (Zeile „shortcuts“) | Einstellung | app | nein | nein | – | nein |  |
| claudeSafeMode | boolean | `false` | Claude nativ startet Turns mit `--safe-mode`; nimmt auch den Server `minimap` aus `--mcp-config` | Einstellung | app | nein | offen | wäre `true` (≠ Vorgabe) | nein | Siehe offen 3. |
| recentSessionTemplates | Liste, ≤ 3 | `[]` | Zuletzt benutzte Session-Vorlagen | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| sessionsLayout | `cards` / `table` | `cards` | Darstellung von „Alle Sessions“ | Zustand der Oberfläche | – | nein | nein | – | nein | Ansichtswahl, siehe offen 10. |
| requirementsImport | je Ordner: Zuordnung des Imports | `{}` | Zuletzt gewählte Zuordnung von „Anforderungen importieren“ | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| backlogCollapsed | je Ordner: Liste von Abschnitten | `{}` | Eingeklappte Abschnitte des Feature Backlogs | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| sessionTreeCollapsed | je Ordner: Liste von Zeilen, ≤ 300 | `{}` | Zugeklappte Zeilen des Session-Baums | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| sessionTreeGrouping | je Ordner: `grouped` / `flat` | `{}` | Session-Baum gruppiert oder flach | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein | Ansichtswahl, siehe offen 10. |
| studioDesignSystemsCollapsed | je Ordner: boolean | `{}` | Abschnitt „Designsysteme“ im Studio eingeklappt | Zustand der Oberfläche | – | ja (`perFolder`) | nein | – | nein |  |
| worktreeSections | `{ commits, files, uncommitted, ended }` | `{}` | Offene Abschnitte der Worktree-Ansicht | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| workflowOpenOnly | boolean | `false` | Board: „Nur offene“ | Zustand der Oberfläche | – | nein | nein | – | nein | Ansichtswahl, siehe offen 10. |
| workflowLibraryLayout | `gallery` / `list` | `gallery` | Darstellung der Workflow-Bibliothek | Zustand der Oberfläche | – | nein | nein | – | nein | Ansichtswahl, siehe offen 10. |
| workflowLayout | `board` / `list` | `board` | Board: Spalten oder Liste | Zustand der Oberfläche | – | nein | nein | – | nein | Ansichtswahl, siehe offen 10. |
| workflowTicketSession | boolean, optional | ohne | Letzte Wahl „Danach gleich eine Session starten“ in „Neues Ticket“ | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| workflowBugSession | boolean, optional | ohne | Dasselbe in „Neuer Bug“ | Zustand der Oberfläche | – | nein | nein | – | nein |  |
| setupHintDismissed | Liste von Ordnern | `[]` | Ordner, in denen der Hinweis „Projekt einrichten“ ausgeblendet ist | Zustand der Oberfläche | – | ja (Liste von Ordnern) | nein | – | nein |  |
| setupOffered | Liste von Ordnern | `[]` | Ordner, denen der Dialog „Projekt einrichten“ schon angeboten wurde | Laufzeitdaten | – | ja (Liste von Ordnern) | nein | – | nein | Merker der App, keine Wahl des Nutzers. |
| setupAutoOffer | boolean | `true` | `false`: Der Dialog geht nie von selbst auf (Testprofile). Kein Menü | Einstellung | app | nein | nein | – | nein | Ohne Zeile; nur in der Datei oder über die CLI setzbar. |
| contextThresholds | Schwellen in Prozent | `defaultContextThresholds` | Hinweise zur Kontextbelegung im nativen Chat | Einstellung | app | nein | nein | – | nein |  |
| closeHintShown | boolean | `false` | Der Hinweis beim ersten Verbergen eines Fensters kam schon | Laufzeitdaten | – | nein | nein | – | nein | Merker der App. |
| closeButton | `tray` / `quit` | `tray` | Was der Knopf zum Schließen tut | Einstellung | app | nein | nein | – | nein |  |
| pluginSwitches | Kennung → `on` / `off`, ≤ 200 | `{}` | Schalter je Erweiterung, Kern wie Nutzer; ohne Eintrag gilt `defaultSwitch`, sonst an | Einstellung | app | nein | ja (E88) | offen (≠ Vorgabe: ohne Eintrag ist eine Erweiterung an): „alle aus“ nähme auch Git, Inbox und die Seiten des Kerns | nein | Schaltet auch den Entwicklermodus (`extension-development`). Dazu der alte Schlüssel `disabledPlugins` (Liste), der beim Lesen eingeht und in der Datei bleibt; er trägt dasselbe Merkmal. Siehe offen 2. |
| mcpEndpointAutoStart | boolean | `false` | MCP-Endpunkt mit der App starten | Einstellung | app | nein | ja (Schalter eines Servers) | `false` (= Vorgabe) | nein |  |
| mcpEndpointPort | ganze Zahl, Portbereich | `MCP_ENDPOINT_DEFAULT_PORT` | Fester Port des MCP-Endpunkts | Einstellung | app | nein | nein | – | nein | Gibt keinen Zugriff; nur änderbar im gestoppten Zustand. |
| mcpServerExtensions | boolean | `true` | Server „extensions“ am MCP-Endpunkt | Einstellung | app | nein | ja (E88) | `false` (≠ Vorgabe `true`) | nein | Heute fällt ein ungültiger Wert auf `true`. |
| mcpServerInbox | boolean | `true` | Inbox am MCP-Endpunkt | Einstellung | app | nein | ja (E88) | `false` (≠ Vorgabe `true`) | nein | Heute fällt ein ungültiger Wert auf `true`. |
| mcpServerMinimap | boolean | `true` | Server `minimap` (Agenten-API) am Endpunkt und an der lokalen Tür | Einstellung | app | nein | ja (E88) | `false` (≠ Vorgabe `true`) | nein | Heute fällt ein ungültiger Wert auf `true`. Aus trifft auch laufende eigene Sessions über stdio. |
| agentApiAccess | je Ordner: Halter (`agent:<id>` / `client:<id>`) → `off` / `view` / `see` / `control` | `{}` | Vorab erteilte Zugriffe der Agenten-API, ohne Frist | Einstellung | folder | ja (`perFolder`) | ja (E88) | `{}`: kein Zugriff (= Vorgabe); ungültiger Halter oder Stufe fällt schon heute weg | nein | Bleibt im Profil je Ordner. |
| ollamaPort | ganze Zahl | `OLLAMA_DEFAULT_PORT` | Port des lokalen Ollama-Servers auf `127.0.0.1` | Einstellung | app | nein | nein | – | nein |  |
| ollamaModel | Modellname oder `null` | `null` | Standardmodell neuer Ollama-Sessions, alle Ordner | Einstellung | app | nein | nein | – | nein |  |
| ollamaFolderModels | je Ordner: Modellname | `{}` | Standardmodell je Ordner, vor `ollamaModel` | Einstellung | offen | ja (`perFolder`) | nein | – | nein | Zweite Geltung derselben Einstellung; mit `folder` wanderte sie ins Projekt. Siehe offen 1a. |
| ollamaContexts | Modellname → `num_ctx` | `{}` | Kontextgröße je Modell, alle Ordner | Einstellung | app | nein | nein | – | nein |  |
| ollamaMcpServers | Liste (≤ 50): Name, Transport stdio (`command`, `args`, `env`) oder HTTP (`url`) | `[]` | Eigene MCP-Server für die Schleife von Ollama, alle Ordner | Einstellung | app | nein | ja (E88) | `[]`: kein fremder Server (= Vorgabe) | ja: `env`-Werte im Klartext; auch `args` und `url` können Tokens tragen | Ein Eintrag startet einen Prozess mit beliebigem Befehl. |
| ollamaFolderMcpServers | je Ordner: dieselbe Liste | `{}` | Server je Ordner, vor denen für alle Ordner | Einstellung | folder | ja (`perFolder`) | ja (gleiche Art, in E88 nicht genannt) | `[]` je Ordner (= Vorgabe) | ja: wie `ollamaMcpServers` | Bleibt im Profil je Ordner. |

### Einstellungen der Kern-Erweiterungen (`definePlugin({ settings })`)

Von 14 Kern-Erweiterungen (`src/shared/plugins/index.ts`) deklarieren zwei Einstellungen; die anderen zwölf haben `settings: {}`. Die Schlüssel stehen ohne Namensraum neben denen des Kerns in `settings.json` (`withPlugins`, `settingsOf`).

| Schlüssel | Erweiterung | Typ | Vorgabe | Zweck | Art | Geltung | je Ordner heute | trägt Rechte | strengster Wert | Geheimnis | Anmerkung |
|---|---|---|---|---|---|---|---|---|---|---|---|
| alwaysSaveLogs | `harness-details` | boolean | `false` | Laufprotokolle nativer Sessions immer behalten | Einstellung | app | nein | nein | – | nein |  |
| harnessRules | `harness-details` | `{ global: Muster[], projects: [{ root, patterns, days, bytes }] }` | leer | Welche Laufprotokolle wie lange bleiben: Muster für alle Ordner und je Projekt | Einstellung | offen (ein Wert mit beiden Geltungen) | ja (`projects[].root`) | nein | – | nein | Ohne Beschriftung in `settingLabels`. Siehe offen 8. |
| interactionsDefault | `interactions` | boolean | `false` | Globale Vorgabe: Läufe bekommen den MCP-Server `minimap-interactions` | Einstellung | app | nein | ja (Schalter eines MCP-Servers) | `false` (= Vorgabe) | nein | Je Ordner überschreibt `interaction-settings.json` (Tabelle B). |
| interactionsSkill | `interactions` | boolean | `false` | Skill `minimap-interactions` für Läufe einschalten | Einstellung | app | nein | nein | – | nein | Fügt einem Lauf Text hinzu, keinen Zugriff. |

## Tabelle B: Dateien aus `APP_FILES` im Profil

Alle 75 Einträge von `APP_FILES` (`src/main/ports/app-data.ts`); geschrieben über den Port `AppData` (`src/main/adapters/app-data/index.ts`, je Datei ein JSON-Objekt mit `version`). „Schreiber“ nennt den Adapter und, wo er nur durchreicht, das Modul dahinter.

| Datei · Teil | Schlüssel in `APP_FILES` | Schreiber | Inhalt | Art | Geltung | je Ordner heute | trägt Rechte | strengster Wert | Geheimnis | Anmerkung |
|---|---|---|---|---|---|---|---|---|---|---|
| `settings.json` | settings | src/main/adapters/app-data/settings.ts` über `src/main/settings/` | Alle Schlüssel aus Tabelle A | siehe Tabelle A | – | teils | teils | – | ja (Tabelle A) | Zählt nicht als eigene Zeile; ihre Schlüssel stehen in Tabelle A. |
| `window-state.json` | windowState | src/main/adapters/app-data/window-profile.ts` | Je Umgebung Größe, Lage, „maximiert“ | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `environments.json` | environments | src/main/adapters/app-data/recents.ts` | `entries`: zuletzt geöffnete Ordner (Pfad, Zeit, Angaben einer Sandbox), ≤ 50 | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `new-session.json` | newSession | src/main/adapters/app-data/session-choices.ts` | Je Ordner die letzte Wahl im Dialog „Neue Session“: Ordner, Anbieter, Modell, Effort, Profil | Zustand der Oberfläche | – | ja | nein | – | nein | Das gemerkte Profil ist nur eine Vorbelegung; der Start braucht den Klick. |
| `workflow.json` | workflow | src/main/adapters/app-data/board-config.ts` | Je Ordner die lokale Workflow-Konfiguration (`WorkflowConfig`: `root`, `columns`, `mapping`, `fallback`, `sessionTarget`, `prompt`, `ticketSession`, `featureSession`, `featurePrompt`, `boardPrompt`, `epics`, `looseFeatures`, `worktreeDefault`, `worktreeLocation`); gilt, wenn `.minimap/workflow.json` fehlt oder nicht taugt | Einstellung | folder | ja | nein | – | nein | **Profil → Projekt.** Der Weg besteht schon (`ConfigSource` `repo` / `local`). Teilen ist sinnvoll und der heutige Weg fürs Team; `worktreeLocation` kann ein absoluter Pfad dieses Rechners sein. Siehe offen 9 und 1e. |
| `review-history.json` | reviewHistory | src/main/adapters/app-data/review-history.ts` | Je Umgebung (SHA-256 des Pfads) ein Zufallssalz und die Ereignisse der letzten vier Wochen, Ticket als HMAC | Laufzeitdaten | – | ja | nein | – | nein (Salz für HMAC, kein Zugang) | Der Eintrag selbst ist die Einwilligung „an“ (siehe nächste Zeile). |
| `review-history-off.json` | reviewHistoryOff | src/main/adapters/app-data/review-history.ts` | Je Umgebung (SHA-256) `true`: Rückblick ausgeschaltet | Einstellung | offen | ja | offen (Einwilligung) | aus (heute schon: unlesbar heißt aus) | nein | Persönliche Einwilligung je Ordner; im Projekt könnte das Repo sie für andere geben. Siehe offen 1d. |
| `review-times.json` | reviewTimes | src/main/adapters/app-data/review-profile.ts` | `[Umgebung, Board]` → Zeiten der Prüfung | Laufzeitdaten | – | ja | nein | – | nein |  |
| `workflow-assignments.json` | assignments | src/main/adapters/app-data/assignments-review.ts` | Aufträge der Prüfung; über einer Größe fallen die ältesten weg | Laufzeitdaten | – | ja | nein | – | nein | Nur nach Kopfkommentar eingeordnet. |
| `independent-reviews.json` · Schalter | independentReviews | src/main/adapters/app-data/independent-store.ts` | Je Umgebung `true` / `false`: automatische unabhängige Review | Einstellung | folder | ja | ja (Vorschlag: startet Agentenläufe ohne Klick) | `false` (heute schon: unlesbar heißt aus) | nein | Bleibt im Profil je Ordner; im Projekt startete ein geklontes Repo Läufe von selbst. |
| `independent-reviews.json` · Läufe | independentReviews | src/main/adapters/app-data/independent-store.ts` | `[Umgebung, Ticket]` → letzter Lauf mit Bericht, 90 Tage | Laufzeitdaten | – | ja | nein | – | nein |  |
| `review-chat-links.json` | reviewChatLinks | src/main/adapters/app-data/review-profile.ts` | `[Umgebung, Ticket]` → Verknüpfung von Review und Chat | Laufzeitdaten | – | ja | nein | – | nein |  |
| `point-evidence.json` | pointEvidence | src/main/adapters/app-data/review-profile.ts` | `[Umgebung, Ticket]` → Belege je Prüfpunkt, Texte des Nutzers | Bestand | – | ja | nein | – | nein |  |
| `workflow-review-notes.json` | reviewNotes | src/main/adapters/app-data/review-documents.ts` | Prüfnotizen des Nutzers | Bestand | – | ja | nein | – | nein | Nur nach `folder-rules.ts` eingeordnet. |
| `workflow-workspaces.json` | workflowWorkspaces | src/main/adapters/app-data/workflow-profile.ts` | `slots`: Name → Checkout (Pfad, Branch) | Laufzeitdaten | – | ja | nein | – | nein |  |
| `workflow-policy.json` · Freigaben | workflowPolicy | src/main/adapters/app-data/workflow-profile.ts` für `src/main/workflows/policy/` | `projects[].grants`: je Workflow-Datei die bestätigten Rechte (`keys`), Testlauf, Frist | Bestand | – | ja | ja (Freigabe von Rechten an einen Workflow) | keine Freigabe | nein | Register mit Frist, siehe offen 7. |
| `workflow-policy.json` · Geheimnisse | workflowPolicy | wie oben | `projects[].secrets`: Name und `ciphertext` | Bestand | – | ja | ja (gibt einem Workflow ein Geheimnis) | kein Geheimnis lesbar | nein: verschlüsselt (`WorkflowCipher`), kein Klartext | Kandidat für den Schlüsselbund-Port der Schicht. |
| `workflow-policy.json` · Buchungen | workflowPolicy | wie oben | `projects[].entries`: Schätzung und Messung je Schritt | Laufzeitdaten | – | ja | nein | – | nein |  |
| `workflow-runs.json` | workflowRuns | src/main/adapters/app-data/workflow-profile.ts` | `runs`: Journal der Workflow-Läufe je Umgebung | Laufzeitdaten | – | ja | nein | – | nein |  |
| `started-from.json` | startedFrom | src/main/adapters/app-data/started-from.ts` | Welche Session welche gestartet hat | Laufzeitdaten | – | nein | nein | – | nein |  |
| `native-sessions.json` | nativeSessions | src/main/adapters/app-data/native-history.ts` | `entries`: native Chats mit Stand und Verlauf | Laufzeitdaten | – | ja (im Eintrag) | nein | – | nein | Enthält Gesprächstext. Quelle des Umzugs nach `sessions.sqlite`. |
| `native-automations.json` | nativeAutomations | src/main/adapters/app-data/automation-store.ts` | `jobs` (≤ 100): wiederkehrende Prüfungen nativer Sessions (`kind`: `agent`, `ci`, `tickets`) mit `confirmed: true`, Ordner, Anbieter, Konto, `config`, `enabled`, nächstem Lauf und letztem Ergebnis | Bestand | – | ja (im Eintrag) | ja (eine eingeschaltete Prüfung startet Läufe nach Plan ohne Klick; `confirmed: true` ist die Bestätigung) | keine Prüfung läuft | nein | Register, siehe offen 7. |
| `automatic-sessions.json` | automaticSessions | src/main/adapters/app-data/automatic-sessions.ts` | IDs der Sessions, die der Autopilot gestartet hat | Laufzeitdaten | – | nein | nein | – | nein |  |
| `epic-sessions.json` | epicSessions | src/main/adapters/app-data/epic-sessions.ts` | Je Umgebung und Epic die Session-IDs | Laufzeitdaten | – | ja | nein | – | nein |  |
| `prices.json` | prices | src/main/adapters/app-data/cost-profile.ts` | `models`: Modell-ID → eigene Preise | Bestand | – | nein | nein | – | nein | Tabelle mit eigenem Dialog und eigener Prüfung. Siehe offen 12. |
| `machine-label.json` · Bezeichnung | machineLabel | src/main/adapters/app-data/cost-profile.ts` | `label`: Bezeichnung dieses Rechners für die Momentaufnahme fürs Team | Einstellung | app | nein | nein | – | nein |  |
| `machine-label.json` · Kennung | machineLabel | wie oben | `machineId` | Laufzeitdaten | – | nein | nein | – | nein |  |
| `layouts.json` | layouts | src/main/adapters/app-data/window-profile.ts` | Je Umgebung Tabs und Anordnung | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `right-sidebar.json` | rightSidebar | src/main/adapters/app-data/right-sidebar-store.ts` | Je Umgebung der Inhalt der rechten Seitenleiste | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `workspace-library.json` · Vorlagen und Ansichten | workspaceLibrary | src/main/adapters/app-data/workspace-library.ts` | `presets` (benannte Layout-Vorlagen, alle Ordner) und je `folder:<Pfad>` benannte Ansichten | Bestand | – | teils | nein | – | nein |  |
| `workspace-library.json` · aktiver Stand | workspaceLibrary | wie oben | Je `folder:<Pfad>` der aktive Workspace und sein Entwurf | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `pull-request-watch.json` | pullRequestWatch | `src/main/adapters/app-data/pull-request-watch.ts` | Je Umgebung der letzte Stand der Pull Requests, solange ein Autopilot auf sie hört | Laufzeitdaten | – | ja | nein | – | nein | Ersetzbar: Ein beschädigter Stand kostet nur einen Vergleich. |
| `worktrees.json` | worktrees | src/main/adapters/app-data/worktree-profile.ts` | Je Ordner und Worktree: Besitzer, Basis, Portbasis, „entfernt“, „vorbereitet“ | Laufzeitdaten | – | ja | nein | – | nein |  |
| `worktree-setup.json` | worktreeSetup | src/main/adapters/app-data/worktree-profile.ts` | Je Ordner die freigegebenen Befehle der Vorbereitung (`commands`) | Einstellung | folder | ja | ja (Vorschlag: Freigabe, Shell-Befehle aus `.minimap/worktree.json` auszuführen) | keine Freigabe (heute: unlesbar ist `unavailable`) | nein | Bleibt im Profil je Ordner. Muster „Projekt nennt, Profil erlaubt“. |
| `extra-choices.json` | extraChoices | src/main/adapters/app-data/extra-choices.ts` | `[Umgebung, Ticket, Worktree, Auftrag, Stand]` → Entscheidungen zu Zusatzänderungen | Laufzeitdaten | – | ja | nein | – | nein | Zustimmung des Prüfers zu einem Stand, kein Zugriff. |
| `file-reviews.json` | fileReviews | src/main/adapters/app-data/file-review.ts` | Lokale Lesestände und Kennzeichen der Dateiprüfung | Laufzeitdaten | – | ja | nein | – | nein |  |
| `review-completions.json` | reviewCompletions | src/main/adapters/app-data/editor-profile.ts` | `[Umgebung, ID]` → bestätigte Fassung einer Prüfung | Laufzeitdaten | – | ja | nein | – | nein |  |
| `markdown-drafts.json` | markdownDrafts | src/main/adapters/app-data/markdown-drafts.ts` | Ungespeicherte Entwürfe von Markdown-Dateien | Bestand | – | ja | nein | – | nein |  |
| `direct-aliases.json` | directAliases | src/main/adapters/app-data/direct-bindings.ts` | Session → Instanz und Gespräch | Laufzeitdaten | – | nein | nein | – | nein |  |
| `provider-policy.json` | providerPolicy | src/main/adapters/app-data/provider-profile.ts` | Je Ordner eine Regel: `trusted`, `instances`, `kinds`, `models`, `readOnly`, `autonomous`, `handoffs` | Einstellung | folder | ja | ja (Vorschlag: bestimmt, welche Anbieter, Modelle und Arten im Ordner laufen, auch unbeaufsichtigt) | `{ trusted: false }`: kein Anbieter startet (≠ Vorgabe: ohne Regel ist alles erlaubt). Eine unlesbare Datei sperrt heute schon (`localRules`) | nein | Bleibt im Profil je Ordner. |
| `provider-settings.json` · `defaults` | providerSettings | src/main/adapters/app-data/provider-profile.ts` | `primary` (Standardziel), `remember` (letztes Ziel je Ordner merken), `disabled` (abgeschaltete Anbieter) | Einstellung | app | nein | nein | – | nein | Abschalten schränkt ein. `primary` überschneidet sich mit `defaultProvider`. |
| `provider-settings.json` · `account` | providerSettings | wie oben | Standardkonto für alle Ordner | Einstellung | app | nein | nein | – | nein |  |
| `provider-settings.json` · `account:<Ordner>` | providerSettings | wie oben | Standardkonto je Ordner (Kennung eines lokal eingetragenen Kontos) | Einstellung | offen | ja | offen | – | nein | Nicht teilbar: Die Kennung gilt nur auf diesem Rechner. Siehe offen 1b. |
| `provider-settings.json` · `accounts:<Ordner>` | providerSettings | wie oben | Die Konten, die in diesem Projekt gelten; ohne Eintrag alle, leer keins | Einstellung | folder | ja | ja (Vorschlag: lässt Konten in einem Projekt zu) | `[]`: kein Konto (≠ Vorgabe: ohne Eintrag gelten alle; heute schon: defekt heißt keins) | nein | Bleibt im Profil je Ordner. |
| `provider-settings.json` · `folder:<Ordner>` | providerSettings | wie oben | Anbieterziel je Ordner | Einstellung | offen | ja | nein | – | nein | Mit `folder` wanderte es ins Projekt. Siehe offen 1c. |
| `provider-settings.json` · `last:<Ordner>` | providerSettings | wie oben | Zuletzt benutztes Ziel je Ordner | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `provider-settings.json` · `file` | providerSettings | src/main/adapters/app-data/call-files.ts` (`legacyCodex`) | Alter Pfad des Codex-Programms | Laufzeitdaten | – | nein | nein | – | nein | Altlast; der Wert steht heute in `cli-calls.json`. |
| `workflow-triggers.json` | workflowTriggers | src/main/adapters/app-data/workflow-profile.ts` | `actor` (`human:<uuid>`) und `entries`: Aktivierungen von Workflow-Auslösern mit `keys`, Auslöser, Stand, Cursor | Bestand | – | ja (im Eintrag) | ja (eine Aktivierung lässt einen Workflow mit ihren Rechten von selbst laufen) | keine Aktivierung | nein | Register, siehe offen 7. |
| `workflow-proposals.json` | workflowProposals | `src/main/adapters/app-data/workflow-profile.ts` | `entries`: Vorschläge der Agenten für Autopiloten, bis ein Mensch sie einschaltet oder verwirft | Bestand | – | ja (im Eintrag) | nein (ein Vorschlag läuft erst, wenn der Mensch ihn einschaltet) | – | nein | Von Agenten geschrieben; beim Mitnehmen eines Ordners verworfen (`folder-rules.ts`). |
| `autopilot.json` · `config` | autopilot | src/main/adapters/app-data/autopilot-store.ts` | Je Ordner: `on`, `trigger`, `scope`, `concurrency`, `timeLimit`, `reviewLimit`, `cleanupMerged`, `fetchMinutes`, `templates`, `provider`, `model`, `effort`, `profile` | Einstellung | folder | ja | ja (Vorschlag: `on` startet Sessions ohne Klick, `profile` ist ihr Rechteprofil) | `on: false` (= Vorgabe); `profile`: `read-only` (≠ Vorgabe: ein ungültiges Profil fällt heute auf `workspace`, das weiteste der drei: `read-only`, `approval`, `workspace`) | nein | Bleibt im Profil je Ordner; der Code nennt das ausdrücklich („nie in `workflow.json`“, Q4). Siehe offen 5. |
| `autopilot.json` · `memory` | autopilot | wie oben | Je Ordner Fehlstarts, Anhalten, gescheiterte Starts je Ticket | Laufzeitdaten | – | ja | nein | – | nein |  |
| `autopilot-runs.json` | autopilotRuns | src/main/adapters/app-data/runs-store.ts` | Verlauf der Läufe je Ordner | Laufzeitdaten | – | ja | nein | – | nein |  |
| `autopilot-run-counts.json` | autopilotRunCounts | src/main/adapters/app-data/run-counts.ts` | Summen der Läufe je Ordner und Woche | Laufzeitdaten | – | ja | nein | – | nein |  |
| `autopilot-decisions.json` | autopilotDecisions | src/main/adapters/app-data/decision-store.ts` | Läufe, die auf eine Entscheidung warten | Laufzeitdaten | – | ja | nein | – | nein |  |
| `autopilot-questions.json` | autopilotQuestions | src/main/adapters/app-data/question-store.ts` | Rückfragen des Autopiloten aus den Tickets | Laufzeitdaten | – | ja | nein | – | nein |  |
| `inbox-deferrals.json` | inboxDeferrals | src/main/adapters/app-data/inbox-profile.ts` | Je Ordner zurückgestellte Nachrichten | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `inbox-background.json` | inboxBackground | src/main/adapters/app-data/inbox-profile.ts` für `src/main/agent-inbox/background.ts` | Je Kennung einer Inbox `true`: läuft im Hintergrund weiter | Einstellung | folder | ja (je Inbox) | ja (Vorschlag: schaltet einen Modus ein, in dem Agenten ohne Fenster arbeiten) | `false` | nein | Bleibt im Profil. `background.ts` nur an zwei Stellen gelesen. |
| `inbox-view.json` · Ansicht | inboxView | src/main/adapters/app-data/inbox-profile.ts` | Je Ordner `preferences` (Reiter, Filter, Suche, Auswahl, Breiten, Reihenfolge, Dichte), `seen`, `pinned`, `positions` | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `inbox-view.json` · Etiketten und Ansichten | inboxView | wie oben | Je Ordner `labels` und `saved` (benannte Ansichten) | Bestand | – | ja | nein | – | nein |  |
| `inbox-view.json` · `archiveDays`, `notices` | inboxView | wie oben | Je Ordner: nach wie vielen Tagen Ruhendes ins Archiv geht; Hinweise an und für welche Arten | Einstellung | offen | ja | nein | – | nein | Stehen auf der Einstellungsseite (Zeilen „archive“, „alerts“). Siehe offen 1f. |
| `inbox-templates.json` | inboxTemplates | src/main/adapters/app-data/inbox-profile.ts` | `items`: globale Nachrichtenvorlagen | Bestand | – | nein | nein | – | nein |  |
| `inbox-drafts.json` | inboxDrafts | src/main/adapters/app-data/inbox-profile.ts` | `[Umgebung, ID]` → Entwurf einer Nachricht | Bestand | – | ja | nein | – | nein |  |
| `browser-tabs.json` | browserTabs | src/main/adapters/app-data/window-profile.ts`, `src/main/chat-preview/preview-guests.ts` | Je Umgebung die Tabs der Vorschau und ein Entwurf | Zustand der Oberfläche | – | ja | nein | – | nein | Enthält einen Kommentarentwurf des Nutzers. |
| `studio.json` | studio | src/main/adapters/app-data/assignments.ts` | Umgebung → Prototyp → Session | Laufzeitdaten | – | ja | nein | – | nein |  |
| `persona-evidence.json` | personaEvidence | src/main/adapters/app-data/research-profile.ts` | `entries`: Bewertungen und Belege zu Personas | Bestand | – | ja | nein | – | nein | Nur nach `folder-rules.ts` eingeordnet. |
| `persona-drafts.json` | personaDrafts | src/main/adapters/app-data/research-profile.ts` | `entries`: Entwürfe von Personas | Bestand | – | ja | nein | – | nein | Nur nach `folder-rules.ts` eingeordnet. |
| `studio-interviews.json` | interviews | src/main/adapters/app-data/research-profile.ts` | `folders`: Interviews | Bestand | – | ja | nein | – | nein | Nur nach `folder-rules.ts` eingeordnet. |
| `research-pool.json` | researchPool | src/main/adapters/app-data/research-profile.ts` | `environments`: Notizen und Erkenntnisse | Bestand | – | ja | nein | – | nein | Nur nach `folder-rules.ts` eingeordnet. |
| `studio-handoffs.json` | studioHandoffs | src/main/adapters/app-data/handoff-journal.ts` | Zustelljournal der Aufträge des Studios | Laufzeitdaten | – | ja | nein | – | nein |  |
| `studio-tool.json` | studioTool | src/main/adapters/app-data/studio-profile.ts` | Session → Schlüssel ihrer Datei für `--mcp-config`, Umgebung, Wurzel | Laufzeitdaten | – | ja (im Eintrag) | nein | – | nein |  |
| `studio-rules.json` | studioRules | src/main/adapters/app-data/studio-profile.ts` | Je Umgebung die gewählte Regel (`revision`, `gap`, Hash der Definition) | Einstellung | folder | ja | nein | – | nein | **Profil → Projekt**, wenn `folder`. Zweck der Regel nicht gelesen; siehe offen 13. |
| `interaction-settings.json` | interactionSettings | src/main/adapters/app-data/interaction-profile.ts` für `src/main/interaction-mcp/settings.ts` | Je Umgebung `{ enabled }`: bekommt sie den MCP-Server `minimap-interactions` | Einstellung | folder | ja | ja (E88: Schalter eines MCP-Servers) | aus (≠ Vorgabe: ein ungültiger Eintrag gilt heute als „ohne Eintrag“ und fällt auf `interactionsDefault`, das an sein kann) | nein | Bleibt im Profil je Ordner. |
| `session-server-files.json` | sessionServerFiles | `src/main/adapters/app-data/profile.ts` für `src/main/agent-api/session-server-files.ts` | Session aus `claude --bg` → Schlüssel ihrer Datei für `--mcp-config` mit dem Server `minimap`, Ordner | Laufzeitdaten | – | ja (im Eintrag) | nein | – | nein (die Tokens stehen in den Dateien selbst) | Nachfolger von `interaction-sessions.json`, dessen Einträge weiter zählen. |
| `interaction-sessions.json` | interactionSessions | src/main/adapters/app-data/interaction-profile.ts` | Session aus `claude --bg` → ihre Datei für `--mcp-config` | Laufzeitdaten | – | ja (im Eintrag) | nein | – | nein |  |
| `recent-items.json` | recentItems | src/main/adapters/app-data/recents.ts` | Zuletzt geöffnete Elemente je Umgebung | Zustand der Oberfläche | – | ja | nein | – | nein |  |
| `interactions.json` | interactions | src/main/adapters/app-data/interaction-store.ts` | Je Umgebung Interaktionsseiten: Stände, Fassungen, Antworten, Zustellaufträge | Laufzeitdaten | – | ja | nein | – | nein | Enthält Antworttexte des Nutzers. |
| `interaction-links.json` | interactionLinks | src/main/adapters/app-data/interaction-profile.ts` | Verknüpfungen von Hand mit Feature und Ticket | Bestand | – | nein | nein | – | nein |  |
| `interaction-pins.json` | interactionPins | src/main/adapters/app-data/interaction-profile.ts` | Angeheftete Favoriten und gespeicherte Werkzeuge | Bestand | – | nein | nein | – | nein |  |
| `interaction-templates.json` | interactionTemplates | src/main/adapters/app-data/interaction-profile.ts` | Persönliche und Projektvorlagen | Bestand | – | teils | nein | – | nein |  |
| `interaction-components.json` | interactionComponents | src/main/adapters/app-data/interaction-profile.ts` | Definitionen eigener Komponenten je Umgebung, von Agenten gespeichert | Bestand | – | ja | nein | – | nein |  |
| `extension-trust.json` | extensionTrust | src/main/adapters/app-data/extension-profile.ts` | Je Umgebung Kennung → SHA-256 des vertrauten Inhalts | Einstellung | folder | ja | ja (Vertrauen lässt Code aus `.minimap/extensions/` starten) | nicht vertraut (heute schon) | nein | Bleibt im Profil je Ordner. Vorbild für die Aktivierung aus E107 (Kennung, Hash). |
| `extension-tools.json` | extensionTools | src/main/adapters/app-data/extension-profile.ts` | `grants`: welche Session welche Erweiterung welcher Umgebung baut | Laufzeitdaten | – | ja (im Eintrag) | ja (gibt einer Session `reload` und `status` für eine Erweiterung) | kein Grant | nein | An eine Session gebunden, darum Laufzeitdaten; sonst wie die Register in offen 7. |
| `extension-development.json` | extensionDevelopment | src/main/adapters/app-data/extension-profile.ts` für `src/main/ipc/plugins/extension-development/development.ts` | `folder`: der Entwicklungsordner; ein altes `on` gilt nicht mehr | Einstellung | app | nein | ja (E88 „Entwicklungsmodus“: hebt die Vertrauensfrage für diesen Ordner auf) | kein Ordner (heute schon) | nein | Der Modus selbst ist seit erweiterungen/32 der Schalter `pluginSwitches["extension-development"]`. |
| `prompts.json` | prompts | src/main/adapters/app-data/call-files.ts` für `src/main/prompts/` | `texts`: Kennung → Sprache → `{ text, base }` | Bestand | – | nein | nein | – | nein |  |
| `cli-calls.json` · `programs` | cliCalls | src/main/adapters/app-data/call-files.ts` für `src/main/cli-calls/store.ts` | Gewählter Programmpfad je Anbieter (`claude`, `codex`, `antigravity`) | Einstellung | app | nein | ja (Vorschlag: bestimmt, welches Programm als Agent startet) | kein Pfad: automatische Suche (heute schon) | nein | Siehe offen 14. |
| `cli-calls.json` · `paths.<weg>.entries`, `extra`, `profiles` | cliCalls | wie oben | Je Weg geänderte oder entfernte Einträge des Aufrufs, Zusatzargumente, Abweichungen der Profilabbildung | Einstellung | app | nein | ja (Vorschlag: ändert, mit welchen Schaltern und Rechten ein Agent startet) | keine Abweichung: der eingebaute Aufruf | möglich: ein Zusatzargument kann ein Token tragen | Siehe offen 14. |
| `cli-calls.json` · `paths.<weg>.env` | cliCalls | wie oben | Zusatzvariablen je Weg: `name`, `value`, optional `secret` | Einstellung | app | nein | ja (Vorschlag, wie oben) | keine Variable | ja: `value` im Klartext; `secret` kürzt nur Vorschau und Protokoll | Zweites Klartext-Geheimnis neben `ollamaMcpServers[].env`. |
| `accounts.json` | accounts | `storedFile` in src/main/adapters/app-data/call-files.ts`, Form in `src/shared/accounts/register.ts` | `accounts`: Name, Anbieter, Konfigurationsordner, gehashte Kontokennung; `removed` | Bestand | – | nein | nein | – | nein (nur Hash und Ordnerpfad) |  |
| `session-accounts.json` | sessionAccounts | src/main/adapters/app-data/account-bindings.ts` | Session → Instanz ihres Kontos | Laufzeitdaten | – | nein | nein | – | nein |  |
| `whiteboards-personal.json` | whiteboardsPersonal | `src/main/adapters/app-data/whiteboard-profile.ts` für `src/main/ipc/plugins/canvas/library/` | Index der persönlichen Whiteboards: Gruppen, Archiv, Vorlagen, Herkunft | Bestand | – | nein | nein | – | nein | Nennt Namen und Pfade; nur der Besitzer liest ihn (E267). Geht an den Dienst `profile` (erweiterungen/57). |
| `whiteboard-views.json` | whiteboardViews | `src/main/adapters/app-data/whiteboard-profile.ts` für `src/main/ipc/plugins/canvas/library/` | Anheftungen und Reihenfolge der Whiteboards: `project` je Umgebung, `personal` | Zustand der Oberfläche | – | teils | nein | – | nein | Der Teil `personal` gehört nur dem Besitzer (E267). Geht an den Dienst `profile` (erweiterungen/57). |

## Tabelle C: weitere Dateien und Ordner im Profil

### Über `AppData`, mit Namen zur Laufzeit

| Datei · Teil | Schreiber | Inhalt | Art | Geltung | je Ordner heute | trägt Rechte | strengster Wert | Geheimnis | Anmerkung |
|---|---|---|---|---|---|---|---|---|---|
| `inbox-roles-<id>.json` | src/main/adapters/app-data/inbox-profile.ts` | Je Agent (`agent:<id>`) der bestätigte Stand seines Profils: Profil, Vorlage, Fingerabdruck | Einstellung | folder | ja (je Inbox) | ja (Vorschlag: bestätigte Rolle eines Agenten, entspricht der Aktivierung aus E107) | nicht bestätigt | nein | Gegenstück im Projekt: `.minimap/agents/<id>.md`. |
| `inbox-access-<id>.json` · `trust` | src/main/adapters/app-data/inbox-profile.ts` | Vertrauensstufe der Inbox: `approval`, `verified`, `trusted` | Einstellung | folder | ja (je Inbox) | ja (Vorschlag: senkt, wofür gefragt wird) | `approval` (= Vorgabe; unlesbar ist heute `unavailable`) | nein | Zeile „trust“ der Einstellungsseite. |
| `inbox-access-<id>.json` · `entries` | src/main/adapters/app-data/inbox-profile.ts` | Erteilungen an Clients der Inbox: Rechte (`read`, `send`, `execute` …), Ziele, Zustand, Frist | Bestand | – | ja (je Inbox) | ja (Zugriff fremder Clients auf die Inbox) | keine Erteilung | nein | Register, siehe offen 7. |
| `inbox-setup-<id>.json` | src/main/adapters/app-data/inbox-profile.ts` | Was die Einrichtung der Inbox angelegt hat: Datei → Hash | Laufzeitdaten | – | ja | nein | – | nein |  |
| `inbox-history-<token>.json` | src/main/adapters/app-data/inbox-profile.ts` | Sicherung eines ersetzten Stands | Laufzeitdaten | – | nein | nein | – | nein |  |
| `cost-book-<Schlüssel>.json` | src/main/adapters/app-data/cost-book-file.ts` | Kostenbuch einer Umgebung: Lesestand, Summen, Verknüpfungen | Laufzeitdaten | – | ja | nein | – | nein |  |
| `markdown-history/<SHA-256>/index.json`, `v-<id>.json` | src/main/adapters/app-data/markdown-history.ts` | Lokale Versionen von Markdown-Dateien je Umgebung | Laufzeitdaten | – | ja | nein | – | nein | Enthält Dateiinhalte. |
| `extension-data/<id>/settings.json` | src/main/adapters/app-data/extension-profile.ts` (`setSetting`) | `settings`: Werte der Einstellungen einer Nutzer-Erweiterung mit `scope: app` | Einstellung | app | nein | nein (das Format kennt kein Merkmal) | – | möglich: eine Einstellung der Art `string` kann ein Token aufnehmen | Der Hauptprozess prüft den Wert heute nicht gegen das Manifest. |
| `extension-data/<id>/data.json` | src/main/adapters/app-data/extension-profile.ts` (`saveData`) | `data`: freie Daten der Erweiterung | Bestand | – | bestimmt die Erweiterung | nein | – | möglich: Inhalt bestimmt die Erweiterung |  |
| `extension-data/pull-requests/data.json` | src/main/adapters/app-data/pull-request-profile.ts` | Kern-Erweiterung `pull-requests`: Stände, Reihenfolge, Abgleich je Projekt | Laufzeitdaten | – | ja (Kennung des Projekts) | nein | – | nein |  |
| `extension-data/pull-requests/settings.json` | src/main/adapters/app-data/pull-request-profile.ts` | Kern-Erweiterung `pull-requests`, geschrieben von `src/main/autopilot/pr-options.ts`: je Projekt `project`, `contexts`, `requests` mit `mode` (`manual`, `assisted`, `automatic`, `review`), `parallel` (1 bis 4), `startMinutes`, `draft`, `description`, `request`, `agentReview` | Einstellung | folder | ja (Kennung des Projekts) | ja (Vorschlag: erlaubt den automatischen Start je PR und Schritte auf GitHub ohne Klick) | `mode: manual`, kein Start (≠ Vorgabe `assisted` mit `parallel: 4`; unlesbar heißt heute schon 0 Starts) | nein | Bleibt im Profil je Ordner. Nicht über `definePlugin({ settings })` deklariert; drei Ebenen (Projekt, Arbeitsstand, PR) in einem Wert. |

### Am Port `AppData` vorbei (`appFiles.file(…)`)

| Datei oder Ordner | Schreiber | Inhalt | Art | Geltung | je Ordner heute | trägt Rechte | strengster Wert | Geheimnis | Anmerkung |
|---|---|---|---|---|---|---|---|---|---|
| `agent-api/door.json` | `src/main/adapters/agent-api-door/host.ts` | Adresse der lokalen Tür (Pipe oder Socket), Datei 0600 | Laufzeitdaten | – | nein | nein | – | nein (Adresse; Zugang geben die Tokens) |  |
| `agent-api/clients.json` | src/main/adapters/app-data/client-token-file.ts` | Client-Tokens: Kennung, Name, Umgebung, Hash, Hinweis, Zeit; Datei 0600 | Bestand | – | ja (im Eintrag) | ja (ein Token ist der Zugang eines fremden Clients; seine Stufe steht in `agentApiAccess`) | kein Token gilt (heute: `unreadable`) | nein (nur Hash) | Register, siehe offen 7. |
| `agent-api/server/`, `studio-tool/`, `interactions-tool/`, `extension-tools/`, `work-context-mcp/` | `src/main/adapters/studio-tool/host.ts` und Geschwister | Je Session eine Datei für `--mcp-config` mit Befehl und Umgebung des MCP-Prozesses | Laufzeitdaten | – | nein | nein | – | ja, kurzlebig: einmaliges Token (32 Zufallsbytes) für die Pipe; nur für `studio-tool` gelesen | Die vier anderen Ordner nur über ihren Zusammenbau gelesen. |
| `mcp-endpoint/token` | `src/main/adapters/mcp-http/token-file.ts` | Token des MCP-Endpunkts, Datei 0600 | Laufzeitdaten | – | nein | ja (wer es hat, erreicht den Endpunkt) | kein Token: kein Zugang | ja: Klartext |  |
| `remote-control/<SHA-256>.json` | `src/main/adapters/remote-control/identity.ts` | Gekoppelte Geräte: Kennung, Name, Hash des Tokens, Frist (90 Tage), `control` | Bestand | – | nein | ja (E88 „Fernzugriff“: Gerät darf lesen, mit `control` steuern) | kein Gerät; `control: false` | nein (nur Hash) | Einen gespeicherten Schalter „Fernzugriff an“ gibt es nicht: Die Freigabe startet je Chat. Register, siehe offen 7. |
| `remote-control/local.pem` | wie oben | Selbst erzeugtes Zertifikat mit privatem Schlüssel, Datei 0600 | Laufzeitdaten | – | nein | nein | – | ja: privater TLS-Schlüssel im Klartext |  |
| `remote-control/cert.pem`, `key.pem` | der Nutzer | Eigenes Zertifikat mit Schlüssel, nur gelesen | Bestand | – | nein | nein | – | ja: privater Schlüssel im Klartext |  |
| `inbox-identities/`, `inbox-clients/`, `inbox-runs/` | src/main/adapters/app-data/inbox-identity.ts`, `inbox-host.ts` | Identitäten der Inbox: je Client oder Lauf Kennung, privater Ed25519-Schlüssel (base64), Frist; Ordner 0700 | Laufzeitdaten | – | ja (je Inbox) | ja (Identität eines Clients der Inbox) | keine Identität | ja: privater Schlüssel im Klartext | Nur den Anfang von `inbox-identity.ts` gelesen. |
| `inbox-roots/` | src/main/adapters/app-data/inbox-host.ts` | Besitz und Sperre je Wurzel einer Inbox (`owner-<n>`, `released-<nonce>`) | Laufzeitdaten | – | ja | nein | – | nein |  |
| `agent-inbox/<SHA-256>.jsonl` · Journal | src/main/adapters/app-data/inbox-journal.ts`, `src/main/agent-inbox/delivery-journal.ts` | Zustelljournal je Ordner | Laufzeitdaten | – | ja | nein | – | nein |  |
| `agent-inbox/<SHA-256>.jsonl` · Grenzen | wie oben | Im Journal als Eintrag `settings`: `paused`, `activations`, `delegations`, `chainMinutes`, `concurrent`, `turnMinutes`, `hourly`, `perAgent`, `queue`, `activeChains` | Einstellung | folder | ja | offen (Laufgrenzen für Agenten) | `paused: true` oder die Vorgaben (8, 4, 30 min, 2, 10 min) | nein | Eine Einstellung im Journal; steht auf der Einstellungsseite („limits“). Siehe offen 6. |
| `events/` | `src/main/adapters/event-journal/` | Journal der Ereignisse, JSON-Zeilen je Tag, höchstens 7 Tage und 50 MB | Laufzeitdaten | – | nein | nein | – | nein |  |
| `extensions/<id>/` | der Nutzer, die Werkzeuge „extensions“ | Nutzer-Erweiterungen für alle Ordner: `extension.json` und Bündel | Bestand | – | nein | nein | – | nein | Ihr Schalter steht in `pluginSwitches`. |
| `whiteboards/` | `src/main/ipc/plugins/canvas/library/library.ts` | Die persönlichen Whiteboards und ihre Vorlagen (`.canvas`) | Bestand | – | nein | nein | – | nein | Liest und ändert nur der Besitzer (A11, E267). Erreichbar über den Port `whiteboardStore` (erweiterungen/57). |
| `templates/` | `src/main/workflow/follow.ts` | Lokale Session-Vorlagen | Bestand | – | nein | nein | – | nein |  |
| `setup-templates/` | `src/main/setup/context.ts` | Benutzervorlagen der Einrichtung | Bestand | – | nein | nein | – | nein |  |
| `sessions.sqlite`, `session-backup-*`, `session-migration.lock`, `claude-evidence.json` | `src/main/adapters/sqlite/profile.ts` | Session-Speicher, Sicherung vor dem Umzug, Sperre, Nachweis | Laufzeitdaten | – | nein | nein | – | nein |  |
| `work-contexts.sqlite` | `src/main/adapters/sqlite/work-contexts.ts` | Privater Bestand der Arbeitsstände | Bestand | – | nein | nein | – | nein | Schema nicht gelesen. |
| `outside-file-sync/imports.sqlite`, `backups/` | `src/main/adapters/sqlite/import-store.ts` | Journal und Sicherungen der Importe | Laufzeitdaten | – | ja | nein | – | nein |  |
| `interaction-packages/` (mit `.drafts`, `.copies`) | `src/main/adapters/node-files/interaction-packages.ts` | Pakete, eingefrorene Stände und Dateikopien der Interaktionsseiten | Laufzeitdaten | – | nein | nein | – | nein |  |
| `studio-captures/<SHA-256>/` | src/main/adapters/app-data/studio-captures.ts` | Aufnahmen des Design-Studios je Umgebung | Laufzeitdaten | – | ja | nein | – | nein |  |
| `codex/registration.bin` | `src/main/adapters/codex/credentials.ts` | Registrierung und Zugang von Codex | Laufzeitdaten | – | nein | nein | – | nein: verschlüsselt über den Tresor des Systems | Zweites Beispiel für Verschlüsselung ohne allgemeinen Port. |
| `codex/threads/<Konto>/`, `ollama/<Thread>.json` | `src/main/adapters/codex/process.ts`, `adapters/ollama/context-store.ts` | Arbeitsordner der Anbieter: Gespräche und Kontext | Laufzeitdaten | – | nein | nein | – | nein |  |
| `checkout-writers/`, `autopilot-locks`, `autopilot-cache/`, `sandboxes.lock` | `adapters/checkout-owners.ts`, `app-data/autopilot-locks.ts`, `app/autopilot-cache.ts`, `app/sandbox-wiring.ts` | Sperren und Caches | Laufzeitdaten | – | nein | nein | – | nein |  |
| `Sandboxes/` | `src/main/sandbox/place.ts` | Die Ordner der Sandboxes | Laufzeitdaten | – | nein | nein | – | nein |  |
| `diagnostics/` (`operations.jsonl`), `Crashpad/`, `extension-api.log`, Protokolle `main.log` | `adapters/electron/diagnostics.ts`, `diagnostics/logger.ts` | Aufzeichnungen, Absturzberichte, Protokolle (`main.log` im Ordner `logs`) | Laufzeitdaten | – | nein | nein | – | nein |  |

## Tabelle D: Dateien im Projektordner

Minimap nimmt unter `.minimap/` von sich aus nichts von Git aus. Zwei Ausnahmen: die Zeile `/.minimap/chats/` für `.gitignore`, die es auf Klick anbietet, und `.minimap/sandbox.json` über `.git/info/exclude` einer Sandbox. Alles andere ist versioniert, sobald das Projekt es einträgt.

| Pfad | Schreiber | Inhalt | Art | Geltung | von Git ausgenommen | trägt Rechte | Geheimnis | Anmerkung |
|---|---|---|---|---|---|---|---|---|
| `.minimap/extension-settings/<id>.json` | `src/main/ipc/routes/extension-api-store.ts` (`setFolderSetting`) | Werte der Einstellungen einer Nutzer-Erweiterung mit `scope: folder`, ein flaches Objekt | Einstellung | folder | nein, Sache der `.gitignore` des Projekts | nein (das Format kennt kein Merkmal) | möglich: Art `string` | Gelesen ohne Prüfung gegen das Manifest; E88 verlangt sie. |
| `.minimap/workflow.json` | `src/main/workflow/save-config.ts`, `repo-config.ts` | Workflow-Konfiguration fürs Team (`WorkflowConfig`, `version: 1`) | Einstellung | folder | nein, Sache der `.gitignore` des Projekts | nein | nein | Lokales Gegenstück im Profil: `workflow.json` (Tabelle B). |
| `.minimap/worktree.json` | der Nutzer oder ein Agent; gelesen in `src/shared/git/worktree-setup.ts` | `setup.windows` / `setup.posix`: Befehle, die einen neuen Worktree vorbereiten | Einstellung | folder | nein, Sache der `.gitignore` des Projekts | nein im Projekt; die Freigabe trägt sie (`worktree-setup.json` im Profil) | nein | Befehle laufen erst nach Freigabe. |
| `.minimap/studio/design-systems.json` | `src/main/studio/design-systems-default.ts` | `default`: das Standard-Designsystem des Projekts | Einstellung | folder | nein, Sache der `.gitignore` des Projekts | nein | nein |  |
| `.minimap/agents/<id>.md` | die Inbox (`src/main/agent-profiles/`) | Agentenprofile: `provider`, `model`, `effort`, `activation`, `allowedTargets`, `capabilityProfile`, `maxConcurrentRuns`, Text | Bestand | – | nein, Sache der `.gitignore` des Projekts | die Felder `activation`, `capabilityProfile`, `allowedTargets` nennen Rechte; wirksam erst mit dem bestätigten Stand im Profil (`inbox-roles-<id>.json`) | nein | Regel aus E88 und E107 festhalten: Das Projekt nennt, das Profil erlaubt. |
| `.minimap/setup.json` | `src/main/setup/setup.ts` | Kennzeichen der Einrichtung: Fassung, App-Version, Sprache, angelegte Dateien mit Hash | Laufzeitdaten | – | nein, Sache der `.gitignore` des Projekts | nein | nein |  |
| `.minimap/sandbox.json` | `src/main/sandbox/` | Markierung einer Sandbox: Kennung, Zeit, Profil, erster Commit | Laufzeitdaten | – | ja, über `.git/info/exclude` der Sandbox | nein | nein |  |
| `.minimap/chats/` | `src/main/agent-inbox/` | Threads und Artefakte der Inbox | Bestand | – | auf Klick: Minimap bietet die Zeile `/.minimap/chats/` für `.gitignore` an (`inbox-ignore.ts`, Einrichtung der Inbox) | nein | nein | In diesem Repo steht die Zeile in `.gitignore`. |
| `.minimap/templates/` | `src/main/workflow/templates.ts` | Session-Vorlagen des Projekts (`*.md`, `<name>.json`) | Bestand | – | nein, Sache der `.gitignore` des Projekts | nein | nein |  |
| `.minimap/workflows/` | `src/main/workflows/files.ts` | Workflow-Entwürfe und Fassungen | Bestand | – | nein, Sache der `.gitignore` des Projekts | nennen verlangte Rechte; die Freigabe steht im Profil (`workflow-policy.json`) | nein |  |
| `.minimap/extensions/<id>/` | der Nutzer, die Werkzeuge „extensions“ | Nutzer-Erweiterungen des Projekts: `extension.json` und Bündel | Bestand | – | nein, Sache der `.gitignore` des Projekts | starten erst mit Vertrauen im Profil (`extension-trust.json`) | nein |  |
| `.minimap/pull-requests/`, `contexts/`, `reviews/notes/`, `usage/<Bezeichnung>.json`, `inbox/`, `studio/` (ohne `design-systems.json`) | ihre Bereiche | PR-Stände, Arbeitsstände, Prüfnotizen, Momentaufnahmen der Kosten, Protokoll der Inbox, Inhalte des Studios | Bestand | – | nein, Sache der `.gitignore` des Projekts | nein | nein | Keine Schalter gefunden; nur über die Pfadsuche erfasst, nicht einzeln gelesen. |
| `ENVIRONMENT.md` (Wurzel, nicht `.minimap/`) | `src/main/environment/environment-file.ts` | Felder `name`, `docs`, `backlog`, `whiteboards`, `setup` (ADR 0038) | Einstellung | folder | nein, Sache der `.gitignore` des Projekts | nein | nein | Steht auf der Einstellungsseite (Gruppe „Ordner“); E101 löst E82 Punkt 2 ab, der Geteiltes nur hier sah. |

## Das Format `settingSpec` der Nutzer-Erweiterungen

Quelle: `src/shared/extension-api/manifest.ts`, Feld `settings` in `extension.json` (höchstens 100 Schlüssel, Muster `^[A-Za-z][\w.-]{0,63}$`).

| Feld | Bedeutung |
|---|---|
| `type` | `boolean`, `number` (mit `min`, `max`), `string` (mit `maxLength`, höchstens 1000), `choice` (mit `options`, 1 bis 50) |
| `default` | Pflicht; `readManifest` prüft sie gegen die Art (`settings.<name>.default`) |
| `title` | Schlüssel im eigenen Textkatalog, Pflicht |
| `scope` | `app` (Vorgabe) oder `folder`, genau eine |

- **Ablage:** `app` in `extension-data/<id>/settings.json` im Profil (`ExtensionProfile.setSetting`), `folder` in `.minimap/extension-settings/<id>.json` im Projekt (`extensionStore.setFolderSetting`, legt den Ordner an). Das ist schon die Regel aus E101.
- **Gelesen** wird nachsichtig: Ein fehlender oder falscher Wert gilt als Vorgabe (`settingSchemaOf`).
- **Lücken gegenüber dem Plan:** kein Merkmal „trägt Rechte“, keine Art `secret`, keine Gruppen, Listen oder Bedingungen; der Hauptprozess prüft einen geschriebenen Wert nicht gegen das Manifest, und eine Änderung meldet kein Ereignis. Eine Erweiterung kann heute also keinen rechte-tragenden Wert erklären; ein Wert mit `scope: folder` liegt immer im Projekt.
- **Kern-Erweiterungen** nutzen ein anderes Format (Valibot-Schema in `definePlugin({ settings })`, Beschriftung in `settingLabels`), ohne `scope`; ihre Werte liegen in `settings.json`. `manifest-to-plugin.ts` übersetzt `settingSpec` in dasselbe Schema.

## Was nicht vollständig gelesen wurde

- **Nur nach Kopfkommentar, `APP_FILES`-Kommentar oder `folder-rules.ts` eingeordnet,** ohne das Schema des Inhalts zu lesen: `workflow-assignments.json`, `workflow-review-notes.json`, `review-times.json`, `review-chat-links.json`, `file-reviews.json`, `persona-evidence.json`, `persona-drafts.json`, `studio-interviews.json`, `research-pool.json`, `studio-handoffs.json`, `started-from.json`, `automatic-sessions.json`, `epic-sessions.json`, die vier `autopilot-*`-Verlaufsdateien, `interaction-links.json`, `interaction-pins.json`, `interaction-templates.json`, `interaction-components.json`, `interaction-sessions.json`, `recent-items.json`, `markdown-drafts.json`, `cost-book-*.json`, `inbox-drafts.json`, `inbox-templates.json`, `inbox-deferrals.json`. Alle sind Bestand, Zustand oder Laufzeitdaten; das Risiko einer falschen Art ist klein, ein versteckter Schalter darin ist nicht ausgeschlossen.
- **Nicht gelesen:** das Feld `config` der nativen Prüfungen (`native-automations.json`), das Schema von `work-contexts.sqlite` und `sessions.sqlite`, `src/main/agent-inbox/background.ts` (nur zwei Stellen), der Rest von `inbox-identity.ts` und `inbox-host.ts`, die Hosts von `interactions-tool`, `extension-tools`, `work-context-mcp` und `agent-api/server` (das Token in der Datei für `--mcp-config` ist nur für `studio-tool` belegt), ob die Zeile „default-provider“ der Einstellungsseite `defaultProvider` oder `defaults.primary` schreibt.
- **Zweck aus dem Namen geschlossen,** weil das Schema keinen Kommentar trägt: `markdownShare`, `markdownMode`, `nativeCompanions`, `preferredSessionKind`, `projectMapView` (dessen Kommentar im Code zu `sidebarTabs` gehört).
- **Nicht erfasst:** was Chromium selbst im Profil ablegt (Cache, `Preferences`, Sitzungsdaten unter `autopilot-cache/<n>/`), und was Minimap auf Klick in fremde Konfiguration schreibt (`.mcp.json`, `.gemini/settings.json`; ADR 0028). `localStorage` nutzt die Oberfläche nicht (Suche ohne Treffer).
- **Abgleich mit Tickets** (app-rahmen/50, 75 bis 90, architecture/147) ist nicht gemacht; die Tabelle kommt nur aus dem Code.
