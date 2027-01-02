# Job 18: Vom Handy aus weiterarbeiten

> Wenn ich nicht am Rechner sitze, will ich meine Sessions vom Handy aus lesen und neue beginnen, damit die Arbeit weitergeht, ohne dass ich die Hoheit über den Rechner abgebe.

`describe` je Use Case: `Vom Handy aus weiterarbeiten › <Use Case>`. Anleitung der Funktion: [Remote Control](../../../../docs/remote-control.md), Entscheidung: [ADR 0053](../../../../docs/adr/0053-fernzugriff-vom-handy-im-lokalen-netz.md).

## Ausgangslage

Aus Nordlicht (`seedFixtures`): Umgebung Nordlicht mit der wartenden Session „Navigation abstimmen“. Das Beispielprojekt hat kein Git, darum steht auf dem Handy nur der Hauptordner zur Wahl.

`ausgangslage.mjs` bedient das Bedienfeld „Remote Control“ am Rechner und koppelt das Handy. `afterEach` startet die App neu (damit endet die Freigabe) und löscht die neuen Chats im Testprofil und `remote-control/` mit Zertifikat und Kopplungen.

Das Handy ist ein zweiter Electron-Prozess mit eigenem Profil, 390 × 844 (`tests/e2e/support/phone.mjs`, `tests/e2e/fixtures/phone.cjs`), denn die Suite kommt ohne Browser von Playwright aus. Er lässt das selbstsignierte Zertifikat genau dieses Rechners zu.

Ersatzteile: Chats beantwortet ein Ersatz (`MINIMAP_E2E_KONTEN=1`, `tests/e2e/build/account-chat.ts`). Echt sind HTTPS-Server, Zertifikat, Inhaltsrichtlinie, Kopplung, Rechte und die gebaute Handyseite.

Getrennt vom Rechner des Entwicklers: Die Testbuilds legen das Zertifikat in das Testprofil statt nach `~/.minimap-remote` (die Kopplungen liegen immer im Profil) und lauschen auf `127.0.0.1` mit freiem Port statt auf der Netzadresse mit Port 47831 (`tests/e2e/build/remote-host.ts`). So läuft der Fall auch ohne privates Netz und neben einer laufenden Freigabe. Nicht geprüft sind darum die Wahl der Netzadresse, der feste Port, die Firewall und die Erreichbarkeit von einem anderen Gerät; dafür gibt es den Verbindungstest (`--test-remote-control`).

## 1. Eine Session vom Handy starten

Datei: `session-vom-handy-starten.e2e.mjs`

- **Auslöser:** „Remote Control aktivieren“ in der Titelleiste, dann Adresse und Zugangscode auf dem Handy.
- **Ergebnis:** Eine Session, die auf dem Handy beginnt, antwortet dort und steht am Rechner. Rechte und Entzug wirken auf dem Handy ohne Neuladen.
- **Grenzen:** HTTPS mit Inhaltsrichtlinie zwischen zwei Prozessen, Ereignisstrom, IPC, Kopplung auf der Platte.

Was darunter liegt: jede Ablehnung des Servers (`tests/unit/main/adapters/remote-control/`), die Prüfungen vor dem Start (`tests/unit/main/remote-control/`), die Ansichten der Handyseite (`tests/unit/renderer/src/phone/`).

### Journey: Die Session vom Handy antwortet dort und steht am Rechner; ohne Kopplung zeigt das Handy nichts mehr

1. Umgebung Nordlicht öffnen, „Remote Control aktivieren“ → Adresse und Zugangscode.
2. Adresse auf dem Handy öffnen, Code eingeben → „Chats“ zeigt Agenten, erneut „Chats“ antippen zeigt die laufenden Sessions; am Rechner „Gekoppelte Geräte“.
3. Ohne Recht → unter den Chats kein Eingabefeld und kein „Senden“.
4. „Sessions starten erlauben“ am Rechner → das Eingabefeld auf dem Handy, ohne Neuladen.
5. Auftrag, „Senden“ → die Antwort auf dem Handy.
6. Dieselbe Session am Rechner öffnen → Auftrag und Antwort; auf der Konsole der Handyseite steht kein Fehler, auch keine Verletzung der Inhaltsrichtlinie.
7. „Entfernen“ am Rechner → das Handy fragt nach dem Code, die Antwort ist fort, keine Kopplung liegt mehr auf der Platte.

## 2. Eine fremde Session fortsetzen

Datei: `fremde-session-fortsetzen.e2e.mjs`

- **Auslöser:** „In neuem Chat fortsetzen“ neben „Nur lesen“ auf dem Handy.
- **Ergebnis:** Ein neuer Chat mit Auftrag und Zitat der Vorlage; an die Vorlage geht nichts.
- **Grenzen:** wie oben, dazu das Transkript der Vorlage auf der Platte, das nur der Rechner liest.

### Journey: Der neue Chat bekommt am Rechner Auftrag und Zitat, die Vorlage bleibt unberührt

1. Umgebung Nordlicht öffnen, freigeben, Handy koppeln, „Sessions starten erlauben“ → die laufenden Sessions auf dem Handy.
2. Wartende Session auf dem Handy öffnen → ihr Verlauf, „Nur lesen“ und „In neuem Chat fortsetzen“.
3. „In neuem Chat fortsetzen“, Auftrag, „Senden“ → die Antwort im neuen Chat auf dem Handy.
4. Den Chat am Rechner öffnen → Auftrag mit dem Zitat der Vorlage; `agents.json` ist unverändert.

## 3. Remote Control mit der App einschalten

Datei: `mit-der-app-einschalten.e2e.mjs`

- **Auslöser:** „Beim Start von Minimap aktivieren“ im Bedienfeld, dann ein Neustart der App.
- **Ergebnis:** Die Freigabe läuft ohne Klick, das gekoppelte Gerät gilt weiter, ein Zugangscode entsteht nicht.
- **Grenzen:** `settings.json` und Kopplung auf der Platte, Zusammenbau beim Start.

Was darunter liegt: erneute Versuche ohne Netzwerk, die Gründe und das Ausschalten dazwischen (`tests/unit/main/remote-control/launch.test.ts`).

### Journey: Nach dem Neustart läuft die Freigabe ohne Klick, mit dem gekoppelten Gerät und ohne neuen Code

1. Umgebung Nordlicht öffnen, freigeben, Handy koppeln → „Gekoppelte Geräte“.
2. „Beim Start von Minimap aktivieren“ ist aus; anhaken und die App neu starten.
3. Bedienfeld öffnen → Adresse und Gerät stehen da, kein Zugangscode.

## 4. Ein Projekt vom Handy öffnen

Datei: `projekt-vom-handy-oeffnen.e2e.mjs`

- **Auslöser:** „Remote Control aktivieren“ auf der Startseite, dann das Projekt unter „Projekte“ auf dem Handy.
- **Ergebnis:** Am Rechner geht das Fenster des Projekts auf, und eine Session vom Handy beginnt darin.
- **Grenzen:** HTTPS, IPC, ein echtes Fenster, das kein anderes Fenster verlangt.

Was darunter liegt: Rechte (`tests/unit/main/adapters/remote-control/projects.test.ts`), fehlende Ordner und Kennungen (`tests/unit/main/remote-control/projects.test.ts`), Merken und Anzeige (`tests/unit/renderer/src/phone/Projects.test.ts`).

### Journey: Von der Startseite aus freigegeben: Das Handy öffnet das Projekt und beginnt darin eine Session

1. App neu starten → nur die Startseite; dort freigeben → Adresse und Zugangscode.
2. Handy koppeln, „Sessions starten erlauben“ → „Projekte“ auf dem Handy nennt Nordlicht unter „Nicht geöffnet“.
3. Nordlicht wählen → sein Fenster geht am Rechner auf, die Startseite bleibt; das Handy zeigt seine Agenten. Erneut „Chats“ antippen öffnet die Sessions.
4. Auftrag auf dem Handy, „Senden“ → die Antwort; die Session steht im neuen Fenster.

## 5. Nach einem Update weiterarbeiten

Datei: `nach-einem-update-weiterarbeiten.e2e.mjs`

- **Auslöser:** Der Dienst beim Entwickeln merkt ein Update vor (`docs/howto/app-dienst.md`), hier eine Datei; dann ein Neustart.
- **Ergebnis:** Die App endet von selbst ohne Rückfrage; danach sind Projekt und Freigabe wieder da, und das Handy schreibt im selben Chat weiter.
- **Grenzen:** die Vormerkung auf der Platte, das Ende des Prozesses, gemerkte Projekte, Kennungen und Kopplung über den Neustart.

Was darunter liegt: jeder Grund, der gegen Ruhe spricht (`tests/unit/main/quit/calm.test.ts`), das stille Beenden (`tests/unit/main/app/`), der Dienst selbst (`tests/unit/scripts/app-dienst.test.ts`).

### Journey: Die App endet für das Update von selbst; danach schreibt das Handy im selben Chat weiter

1. Umgebung Nordlicht öffnen, freigeben, „Beim Start von Minimap aktivieren“, Handy koppeln → „Gekoppelte Geräte“.
2. „Sessions starten erlauben“, Auftrag vom Handy → die Antwort.
3. Update vormerken → die App nimmt es an und endet ohne Rückfrage.
4. App startet → das Fenster von Nordlicht geht ohne Klick auf.
5. Zweiter Auftrag auf dem Handy, ohne dort etwas anderes zu tun → beide Aufträge und die neue Antwort im selben Chat.

### Journey: Eine ältere Seite lädt auf Antippen die neue; Chat und angefangener Text bleiben

1. Umgebung Nordlicht öffnen, freigeben, Handy koppeln; seine Seite nennt eine ältere Fassung → „Neue Fassung der Seite“.
2. „Sessions starten erlauben“, Auftrag vom Handy → die Antwort; die Seite lud nicht von selbst neu.
3. Text eintippen, den Hinweis in der Titelleiste antippen, „Neu laden“ → derselbe Chat, der Text steht im Eingabefeld, der Auftrag ging einmal ab.

## 6. Einen Bericht lesen

Datei: `bericht-am-handy-lesen.e2e.mjs`

- **Auslöser:** Der Agent legt in seinem Chat einen Bericht an.
- **Ergebnis:** Seine Karte erscheint im Chat auf dem Handy und öffnet ihn; ein Ticket darin lässt sich lesen, „Zurück“ führt jedes Mal an dieselbe Stelle.
- **Grenzen:** Speicher der Seiten und Ticket auf der Platte, die Erweiterung hinter der Fähigkeit `agent-pages`, HTTPS mit Inhaltsrichtlinie.

Was darunter liegt: Liste, Stelle der Karte und Verweise (`tests/unit/main/remote-control/pages.test.ts`, `page-cards.test.ts`), Rechte (`tests/unit/main/adapters/remote-control/pages.test.ts`), die Bitte um Erlaubnis (`tests/unit/main/remote-control/agent-pages.test.ts`), Pull Request und neue Fassung (`tests/unit/renderer/src/phone/Pages.test.ts`).

### Journey: Die Karte erscheint im Chat, öffnet den Bericht und das Ticket darin, und „Zurück“ führt an dieselbe Stelle

1. Umgebung Nordlicht öffnen, freigeben, „Beim Start von Minimap aktivieren“, Handy koppeln, Auftrag vom Handy → die Antwort.
2. Der Agent legt einen Bericht an (Datei des Speichers, Neustart der App) → im selben Chat steht seine Karte; die Seite lud nicht neu.
3. Karte antippen → der Bericht; das Ticket des Projekts ist ein Knopf, `fremd/9` bleibt Text.
4. Ticket antippen → sein Text; „Zurück“ → der Bericht; „Zurück“ → der Chat mit der Karte.
5. „Projekte“, „Berichte“ → derselbe Bericht.

## 7. Einen Clickdummy bedienen

Datei: `entwurf-am-handy-bedienen.e2e.mjs`

- **Auslöser:** Der Agent veröffentlicht in seinem Chat eine eigene Seite ohne Frage.
- **Ergebnis:** Seine Karte öffnet sie; sie lässt sich mit Tippen und Tastatur bedienen und kommt an nichts außerhalb ihres Rahmens.
- **Grenzen:** eingefrorener Stand auf der Platte, HTTPS, Inhaltsrichtlinien der Seite und der Handyseite im echten Browser.

Was darunter liegt: Adressen, Richtlinie und Entzug (`tests/unit/main/adapters/remote-control/drafts.test.ts`), nur veröffentlichte Dateien (`tests/unit/main/ipc/plugins/interactions/agent-pages.test.ts`), Rahmen und neue Fassung (`tests/unit/renderer/src/phone/Pages.test.ts`).

### Journey: Der Clickdummy öffnet sich aus dem Chat und lässt sich bedienen, kommt aber an nichts außerhalb seines Rahmens

1. Umgebung Nordlicht öffnen, freigeben, Handy koppeln, Auftrag vom Handy → die Antwort.
2. Der Agent veröffentlicht einen Clickdummy (Datei des Speichers und Stand, Neustart der App) → Karte im selben Chat; antippen → die Seite unter dem Kopf mit ihrem Titel.
3. Tippen und schreiben → die Seite antwortet, mit Skript und Stil aus ihrem Paket.
4. Die Seite versucht Speicher, Zugang, Rechner, Internet, ein Fenster, die Ansicht und ihren Rahmen umzulenken → alles gesperrt, Titel und „Zurück“ bleiben.
5. „Zurück“ → der Chat mit der Karte.

## 8. Eine Verknüpfung öffnen und lösen

Datei: `verknuepfung-oeffnen-und-loesen.e2e.mjs`

- **Auslöser:** Der Agent hat seinen Chat mit einem Ticket verknüpft.
- **Ergebnis:** „Mehr zum Chat“ nennt es, öffnet es und löst die Verknüpfung; das Ticket am Rechner nennt den Chat danach nicht mehr.
- **Grenzen:** Ticket und App-Daten auf der Platte, HTTPS, echte Breiten von 390 und 320 px.

Was darunter liegt: wie der Agent verknüpft, Rückfragen und Rechte (`tests/unit/main/remote-control/chat-links.test.ts`), jede Ablage (`tests/unit/main/ipc/routes/link-places.test.ts`), alle Arten und Zustände am Handy (`tests/unit/renderer/src/phone/ChatLinks.test.ts`).

### Journey: „Mehr zum Chat“ zeigt, was der Agent verknüpfte, öffnet es und löst es am Rechner

1. Umgebung Nordlicht öffnen, freigeben, Handy koppeln, Auftrag vom Handy → die Antwort.
2. Der Agent verknüpft den Chat mit einem Ticket (Dateien, Neustart der App); „Mehr zum Chat“ → das Ticket mit „Vom Agenten“, bei 390 und 320 px ohne Querrollen.
3. Ticket antippen → solange der Rechner sich Zeit lässt, sagt die Ansicht, worauf sie wartet; dann sein Text, ohne dass etwas verrutscht; „Zurück“ → das Blatt.
4. Verknüpfung lösen → der Abschnitt ist fort, die Datei des Tickets nennt den Chat nicht mehr.

## 9. Eine Frage des Agenten beantworten

Datei: `frage-am-handy-beantworten.e2e.mjs`

- **Auslöser:** Der Agent stellt in seinem Chat Fragen als eigene Ansicht.
- **Ergebnis:** Das Handy zeigt sie im Chat und beantwortet sie mit dem Recht für Freigaben; die Antwort gilt auch am Rechner.
- **Grenzen:** Speicher der Fragen auf der Platte, die Erweiterung hinter der Fähigkeit `agent-questions`, Rechte je Gerät, HTTPS.

Was darunter liegt: Rechte, Fassung, erste Antwort und Kennung je Antwort (`tests/unit/main/ipc/plugins/interactions/phone-questions.test.ts`), jede Art von Frage (`tests/unit/main/ipc/plugins/interactions/agent-questions.test.ts`), angefangener Text bei einer Antwort von anderswo (`tests/unit/renderer/src/phone/AgentQuestions.test.ts`, `tests/unit/renderer/src/components/interactions/InteractionUnsent.test.ts`).

### Journey: Die Antwort vom Handy gilt, steht im Speicher und am Rechner

1. Umgebung Nordlicht öffnen, freigeben, Handy koppeln, Auftrag vom Handy → die Antwort.
2. Der Agent stellt zwei Fragen (Datei des Speichers, Neustart der App) → im selben Chat stehen beide, ohne das Recht nur zum Lesen.
3. „Freigaben und Terminaleingaben erlauben“ am Rechner, „Alle“, „Antworten“ → „Beantwortet“, im Speicher eine Antwort. Der Chat des Agenten geht von selbst weiter, genau einmal; dafür sind Interaktionen im Projekt an.
4. Eigene Seite → „Vollständig nur am Rechner“; eigene Worte → „Beantwortet“, ebenso im Speicher.
5. „Entscheidungen“ am Rechner → „Alle“ ist gewählt und fest.

## 10. Einen Check freigeben, um den ein Agent bittet

Datei: `check-vom-handy-freigeben.e2e.mjs`

- **Auslöser:** Ein Agent bittet über MCP um die Freigabe eines Checks, den er angelegt oder geändert hat.
- **Ergebnis:** Der Check läuft erst, wenn ein Mensch genau diesen Inhalt freigab, am Rechner oder mit zweiter Bestätigung am Handy.
- **Grenzen:** MCP-Endpunkt mit Client-Token, Fenster, Handyseite, Prozess des Skripts, Dateien unter `.minimap/checks/`. In Nordlicht sind dabei Sessions offen; der Check läuft daneben.

Was darunter liegt: Bitte, Verfall und Obergrenze (`tests/unit/main/checks/grant-requests.test.ts`), Anlegen und Ändern (`tests/unit/main/checks/writing.test.ts`), die Rechte des Handys (`tests/unit/main/remote-control/grants.test.ts`), wer einen Ordner teilt (`tests/unit/main/app/workflow-actors.test.ts`).

### Journey: Der Check läuft erst nach der Freigabe am Rechner und nach einer Änderung erst nach der am Handy

1. Nordlicht öffnen; der Agent legt „lint“ an und startet ihn → `denied`, und er bittet um die Freigabe.
2. Workflows am Rechner → die Bitte; „Prüfen“ → Grund, Rechte und Skript; „Freigeben“ → der Check besteht, obwohl in Nordlicht Sessions offen sind.
3. Das Skript ändert sich → wieder `denied`, der Agent bittet erneut.
4. Handy koppeln → keine Bitte. „Freigaben und Terminaleingaben erlauben“ → sie steht über den Sessions.
5. Bitte auf dem Handy öffnen → die Änderung am Skript. „Freigeben“ → „Wirklich freigeben?“, noch ist nichts erteilt.
6. „Ja, freigeben“ → „Freigegeben.“; der Agent startet den Check, er besteht.

## 11. Mit einem Agenten einen Check einrichten, ohne an den Rechner zu gehen

Datei: `check-am-handy-einrichten.e2e.mjs`

- **Auslöser:** Der Nutzer will vom Handy aus einen Check für seine Pull Requests; ein Agent soll ihn anlegen und bittet um Zugriff.
- **Ergebnis:** Der Check ist angelegt, freigegeben, startet bei Pull Requests von selbst und hat bestanden. Alles, was etwas erteilt, hat der Mensch am Handy zweimal bestätigt.
- **Grenzen:** MCP-Endpunkt mit Client-Token, Handyseite, Prozess des Skripts, Dateien unter `.minimap/checks/`. Git und Plattform sind in Nordlicht aufgezeichnet, darum gibt es hier keinen Pull Request.

Was darunter liegt: die Ansicht (`tests/unit/renderer/src/phone/Checks.test.ts`), Rechte und Bestätigungen (`tests/unit/main/remote-control/checks.test.ts`), Freigabe, Automatik und Start am Gerät (`tests/unit/main/ipc/plugins/checks/phone.test.ts`), der Start bei einem neuen Pull Request (`tests/unit/main/app/pull-request-autopilot/commit-checks.test.ts`), das Ergebnis an ihm (`tests/unit/main/ipc/plugins/checks/standing.real-git.test.ts`, `tests/unit/renderer/src/phone/Pulls.test.ts`).

### Journey: Zugriff, Freigabe, Automatik und Lauf gehen am Handy; der Agent legt den Check an

1. Nordlicht öffnen, Handy koppeln, „Freigaben und Terminaleingaben“ und „Sessions starten“ erlauben.
2. Einstellungen → „Checks“ → „Noch keine Checks“. Der Agent will „lint“ anlegen → `access-pending`.
3. „E2E-Agent möchte Checks bearbeiten“ → „Zugriff erteilen“ → „Ja, erteilen“ → der Agent legt ihn an.
4. „Lint · Freigabe fehlt“ → „Inhalt prüfen“ → das Skript; „Freigeben“, „Ja, freigeben“.
5. „Von selbst starten“ → Rückfrage; „Ja, einschalten“ → der Schalter steht auf an. „Neuer Commit“ → die Rückfrage nennt beide Ereignisse; „Ja, einschalten“ → an. „Neuer Pull Request“ aus → gilt ohne Rückfrage; die Datei des Checks bleibt gleich.
6. „Jetzt starten“ → „Bestanden“; der Agent liest dasselbe Ergebnis.
7. Zurück zur Liste → „Lint“ steht unter „Laufen bei Pull Requests“.
8. Der Agent legt eine Sichtprüfung an (`confirm`), der Mensch gibt sie frei, der Agent startet sie → am Handy „Zu prüfen“ mit dem Text. Sein Versuch zu antworten → `human-only`, sie wartet weiter.
9. Notiz schreiben, „Durchgefallen“ → Rückfrage; „Durchgefallen“ → der Agent liest genau ein Ergebnis: `failed`, von einem Menschen.

## 12. Sehen, wie weit ein Pull Request ist, ohne GitHub

Datei: `fortschritt-eines-pull-requests.e2e.mjs`

- **Auslöser:** Der Nutzer will unterwegs wissen, wie weit ein Pull Request ist, an dem am Rechner gerade gearbeitet wird.
- **Ergebnis:** Fortschritt und Tickets kommen aus den Dateien am Rechner, ohne Commit, Push oder GitHub. Von dort führt ein Tipp zu jedem Ticket, und der Nutzer löst oder verknüpft Tickets.
- **Grenzen:** Akte und Tickets auf der Platte, Handyseite, Rechte je Gerät, HTTPS. git antwortet aus einer Aufzeichnung, GitHub gar nicht.

Was darunter liegt: Verknüpfen über CLI und MCP mit jeder Ablehnung (`tests/unit/main/ipc/plugins/pull-requests/ticket-links.test.ts`), Arbeitskopie, Branch und Plattform mit echtem Git (`tests/unit/main/ipc/plugins/pull-requests/local-first.real-git.test.ts`), jede Form der Ansicht (`tests/unit/renderer/src/phone/PullTickets.test.ts`), dieselben Daten im Fenster (`tests/unit/renderer/src/components/pull-requests/PrTickets.test.ts`).

### Journey: Der Fortschritt kommt vom Rechner, führt zu jedem Ticket und folgt den Dateien

1. Nordlicht mit einem Pull Request öffnen, der 70 Tickets hat; GitHub antwortet nicht. Handy koppeln, beide Rechte erlauben.
2. Backlog → „CSV-Export“ → Details, „24 von 70 gebaut“ und Beschreibung in dieser Folge.
3. Aufklappen → 70 Tickets, offene zuerst; eines antippen → sein Text; „Zurück“ → dieselbe Stelle der offenen Liste.
4. Ein Agent erledigt ein Ticket in der Datei → „25 von 70 gebaut“, ohne Neuladen.
5. Ein Ticket lösen → „25 von 69 gebaut“, in der Akte fehlt es; das Fenster am Rechner nennt dieselbe Zahl.

## 13. Nach einer Pause weiterlesen, ohne die Stelle zu verlieren

Datei: `nach-einer-pause-weiterlesen.e2e.mjs`

- **Auslöser:** Der Nutzer öffnet einen Chat wieder oder entsperrt das Handy, und inzwischen hat der Agent geantwortet.
- **Ergebnis:** Das Gelesene bleibt stehen, das Neue beginnt unter „Neu“ mit seinem Anfang im Bild.
- **Grenzen:** Gebaute Handyseite, HTTPS, echter Server. Was dazukommt, setzt der Test in die Antwort des Servers ein.

Was darunter liegt: die Worte je Lage (`tests/unit/renderer/src/phone/ChatLoads.test.ts`, `StatusLine.test.ts`), die Quittung des Rechners (`tests/unit/main/adapters/remote-control/outcomes.test.ts`).

### Journey: Was dazukam, beginnt unter „Neu“, und das Gelesene springt nicht

1. Chat öffnen, bis zum Ende lesen, zur Liste zurück.
2. Wieder öffnen → der frühere Verlauf steht sofort da, darunter „Neue Nachrichten werden geladen …“.
3. Eine lange Antwort kam → „Neu“ steht oben im Bild, ohne dass das Frühere dabei sprang.
4. Ohne Neues → nichts bewegt sich, keine Marke. Eine kurze Antwort → das Ende steht da.
5. Weiter oben gelesen, Handy gesperrt und entsperrt → die Stelle bleibt, unten wartet „Neue Nachricht“.
6. Die letzte Antwort wuchs weiter → ihr Anfang bleibt, wo er war.
