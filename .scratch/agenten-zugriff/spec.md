---
title: "Agenten sehen und steuern Minimap"
description: "Agenten in und außerhalb von Minimap lesen die Ansicht des Nutzers, nehmen sie als Bild auf und steuern die App, nur mit Freigabe."
epic: "integrations"
---

# Agenten sehen und steuern Minimap

Stand: 2026-12-20 · gegrillt (Q1–Q17), nichts gebaut · Umsetzungsplan für Anwendungsfall 1: [specs/anwendungsfall-1-plan.md](specs/anwendungsfall-1-plan.md)

**Leitbild seit 2026-12-20:** Der Composer ist die Oberfläche des Menschen zu Minimap-Agenten. Ein Minimap-Agent ist eine Abstraktion über Sessions. Agenten arbeiten mit Minimap über eine nach Anwendungsfällen gegliederte API, mit zwei Gesichtern: CLI und MCP. Fremde Agenten nutzen dieselbe API. Zuerst kommen diese API und ihr Anbindungssystem, und der erste Anwendungsfall ist „Sehen, was der Mensch sieht“. Entwurf: [specs/agenten-api.md](specs/agenten-api.md). Die Agenten selbst (Mini-Brain, Big-Brain, Laufzeit): [agents-actors-and-personas/specs/minimap-agenten.md](../agents-actors-and-personas/specs/minimap-agenten.md). Er geht dem Entwurf unten vor. Wo beide sich widersprechen, gilt die API: Werkzeuge heißen `view_show`, `view_capture` und so weiter, und eigene Sessions erkennt Minimap am Token je Session (`MINIMAP_AGENT_TOKEN`).

Minimap soll ein gemeinsames Werkzeug für drei Arten von Beteiligten sein: den Menschen, Agenten in Minimap (native Sessions und von Minimap gestartete Terminal-Sessions) und Agenten außerhalb (Claude Code im eigenen Terminal, Codex, andere Clients am MCP-Endpunkt). Dieser Bereich beschreibt, wie Agenten sehen, was der Nutzer sieht, ein Bild davon aufnehmen und die App bedienen. Ohne Freigabe dürfen sie nichts davon.

- Recherche zu OpenAI Skydive: [research/skydive/README.md](research/skydive/README.md)
- Tickets: [issues/](issues/), zuerst 01 (Grilling, mit D1–D7 der API), 02 (ADR), 03 (Spike) und 04 (Clickdummy). Danach kommt die Grundlage der API: 14 (Katalog und MCP), 15 (Aufrufer) und 16 (CLI). Anwendungsfall 1 sind 05–09 und 11. „Zeigen“ (10), die Einrichtung (12) und Skydive (13) warten auf die API. Ein Server `minimap` für Agenten-API und Interaktionsseiten ([ADR 0047](../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md), Vorgeschlagen): 23–29; 20 ist darin aufgegangen.

## Entscheidungen (Grilling 2026-12-20)

Festgehalten in [ADR 0034](../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md). Ticket [01](issues/01-grilling-zugriff.md).

- **Q1 Wörter (D1):** Ein Minimap-Agent ist eine stabile Identität. Der Chat ist das Gespräch zwischen Mensch und Agent in der Oberfläche. Eine Session ist die technische Ausführung beim Anbieter, und ein Chat kann mehrere haben. Der Faden der Inbox geht im Chat auf.
- **Q2 Ansicht ohne Rückfrage (D2, E3):** Eigene Agenten lesen die Ansicht ohne Frage. Ist „Seite mitsenden“ in einem Fenster aus, liest kein eigener Agent dessen Ansicht. Der Schalter gilt je Fenster, wie heute (Nachfrage). Fremde Agenten fragen immer.
- **Q3 Fremde Agenten (D3):** Ein benanntes Client-Token, das der Nutzer einmal erteilt und einzeln widerruft (`minimap token`, im Grilling noch `minimap auth`; ADR `0059-kern-ohne-fenster-mit-lokaler-tuer`). Es gilt für CLI und MCP.
- **Q4 Lokale Tür (D4):** eine eigene versionierte Tür (Socket oder Named Pipe nur für den Nutzer). Sie spricht nur den Katalog mit `AGENT_API_VERSION` und läuft unabhängig vom Endpunkt. Das beantwortet architecture/116 für die CLI.
- **Q5 Programm der CLI (D5):** ein eigenes schlankes Programm (Node SEA).
- **Q6 Ein Server (D6):** `minimap`. `extensions` und `inbox` gehen später mit Übergangszeit darin auf, nicht in Anwendungsfall 1.
- **Q7 Namen (D7):** Bereich_Verb, also `view_show`, `minimap view show` und `view.show`.
- **Q8 Steuern (E1, E5):** nur Navigation, Zeigen und Markieren. Hat der Nutzer den Fokus mit Eingabe, kommt ein leiser Vorschlag „Öffnen“, sonst wechselt die Ansicht. Aktionen mit Folgen kommen später, je Aktion mit eigener Stufe.
- **Q9 Freigabe (E2):** Ein Aufruf über der Stufe antwortet sofort `access-pending`, und die Anfrage erscheint leise im Fenster. Dazu kann der Nutzer vorab in den Einstellungen freigeben.
- **Q10 Frist (E4):** wählbar zwischen 15 Minuten, 1 Stunde und bis zum Ende der App. Vorgabe 15 Minuten.
- **Q11 Fenster (E6):** das zuletzt fokussierte Fenster der Umgebung des Aufrufers. `view.windows` nennt alle. Ohne Umgebung `no-window`.
- **Q12 Studio im Blick (E7):** nach Spike 03. Fehlt der Inhalt des Studios, kommt der Blick erst ohne ihn und mit einem Vermerk im Ergebnis. `check_capture` bleibt.
- **Q13 Name (E8):** `minimap` (Q6).
- **Q14 Native Sessions (E9, Nachfrage):** bekommen die API über MCP und CLI mit dem Token je Session. Claude bekommt den Server `minimap` über `--mcp-config`, wobei `--strict-mcp-config` bleibt; Codex über die Konfiguration seines App Servers. Dazu `MINIMAP_AGENT_TOKEN` in der Umgebung.
- **Q15 Schutz vor Aufnahmen (E10):** keiner.
- **Q16 Agenten aus Projektdateien:** untätig, bis der Nutzer sie auf diesem Rechner für eine Revision aktiviert (Minimap-Agenten M10).
- **Q17 Studio-Server:** abgeleitet, nicht gefragt: mcp-server Q2 bleibt unverändert, der Server „studio“ bleibt intern.

### Abnahme des Clickdummys (2026-12-20)

Clickdummy [04](issues/04-clickdummy-zugriff.md) wie gebaut abgenommen. Dazu gilt:

- Die Karte der Anfrage wählt die erbetene Stufe vor. Der Nutzer kann eine niedrigere erteilen.
- „fragt an“ steht in der Statusleiste als Wort ohne Farbe.
- Eine Vorab-Freigabe aus den Einstellungen gilt, bis der Nutzer sie widerruft. Die Frist gilt nur für Freigaben aus einer Anfrage.
- Der Rahmen von 1 px, während ein Agent steuert, bleibt (Anwendungsfall 2).
- Die Frist gilt nur für Sehen und Steuern.
- Fremde mit „Ansicht“ stehen in der Statusleiste („liest mit“), die automatische Ansicht eigener Agenten nicht.
- Anfragen und Vorschläge teilen den Stapel unten rechts mit den Hinweisen des Fensters.

## Anforderungen (vom Nutzer, verdichtet)

1. Native Sessions bekommen schon die Seite, die der Nutzer sieht. Zusätzlich soll der Agent ein Bild davon aufnehmen können.
2. Agenten außerhalb (über den MCP-Endpunkt) sollen ebenso die Ansicht lesen und ein Bild aufnehmen können.
3. Agenten sollen Minimap steuern können: navigieren, Ansichten öffnen, in der Oberfläche handeln, von innen und von außen.
4. Recherche zu OpenAI Skydive und was Minimap dafür ändern muss.

## Ausgangslage im Code (main @ 5ff8708a3)

### Was „die Ansicht“ heute ist

- **Nur in der Oberfläche, je Fenster.** Der Store `usePageContextStore` (`src/renderer/src/stores/page-context.ts`) leitet aus `view.view` (Union `View` in `src/renderer/src/frame/view-history.ts`: `grid`, `board`, `features`, `workflows`, `review`, `worktree`, `costs`, `open`, `detail`, einfache Seiten) und dem aktiven Feld einen `PageContext` ab: `kind` (12 Arten), `subject` (Datei, Session, Feature), `file` (Eintrag relativ zur Umgebung), `facts` (heute immer leer, die Seiten liefern noch nichts).
- **Nur als Text, nur beim Senden.** `attachPage` (`src/renderer/src/composables/use-page-context.ts`) hängt kurz vor dem Senden im Composer der rechten Seitenleiste ein Zitat an („Was ich gerade sehe:“, höchstens 4096 Zeichen) und, wenn die Session im Ordner der Umgebung arbeitet und Verweise kann, die Datei. Der Nutzer kann es je Fenster abschalten (`included`, Chip „Seite mitsenden“).
- **Der Hauptprozess kennt die Ansicht nicht.** Er kann sie heute nicht abfragen. Ein Agent kann sie nicht anfordern, sie kommt nur mit einer Nachricht des Nutzers.
- **Kein Bild.** Die Verweise der nativen Sessions (`src/renderer/src/sessions/native-references.ts`) kennen keine Bildart.

### MCP-Endpunkt

- **Transport:** Streamable HTTP aus `@modelcontextprotocol/sdk` 1.32.2 auf `127.0.0.1`, Port 47615 (`src/shared/mcp/endpoint.ts`, `src/main/adapters/mcp-http/http-host.ts`). Ein Pfad je Server: `/mcp/extensions`, `/mcp/inbox` (`MCP_SERVER_NAMES`). Der Server „studio“ geht nicht nach außen (mcp-server Q2).
- **Schutz:** Bearer-Token `MINIMAP_MCP_TOKEN` (`mm_` + 32 Bytes), einer je Rechner, unter den Nutzerdaten. Minimap setzt ihn mit `MINIMAP_MCP_PORT` in jedes eigene Terminal (Q9). Dazu prüft der Endpunkt `Host` gegen DNS-Rebinding, außerdem `Origin` und den Pfad (`hostAllowed`, `MCP_REQUEST_STATUS`).
- **Ordner:** Der Client nennt seine Umgebung mit `X-Minimap-Folder` (Q18). Der Endpunkt prüft nur, ob der Ordner offen ist (sonst `folder-not-open`), nicht, ob der Client wirklich dort arbeitet.
- **Kein Client des Vertrags:** Der Endpunkt geht nicht durch den Router (Nachtrag zu ADR 0024). Seine Server bieten eigene Werkzeuge an und rufen Dienste des Hauptprozesses direkt. Vertrauensgrenze ist das Betriebssystemkonto: Jedes Programm des Kontos kann die Tokendatei lesen.
- **Überwachung:** verbundene Clients (`clientInfo`) und die letzten Aufrufe in der Gruppe „MCP-Server“ der Einstellungen (`src/shared/mcp/monitor.ts`).
- **Antwortformat:** `McpToolReply` ist `{ isError, structured, text }` (`src/main/ports/mcp-endpoint.ts`). Der Host schickt immer genau einen Textblock. **Bildinhalte gibt es nicht.** `McpToolDescriptor` hat keine `annotations` (`readOnlyHint` usw.).
- **Einrichtung:** `.mcp.json`, `.codex/config.toml`, `.gemini/settings.json` nur mit eigenen Namen, nur auf Klick, mit Diff (ADR 0028). Die erlaubten Namen sind eine geschlossene Liste (`minimap-extensions`, `minimap-inbox`).

### Agenten in Minimap

- **Claude nativ** startet mit `--strict-mcp-config --mcp-config '{"mcpServers":{}}'` (`src/main/adapters/claude-native/request.ts:85`). Er bekommt also keinen Minimap-Server.
- **Terminal-Sessions aus dem Studio** bekommen den stdio-Server „studio“ mit einem einmaligen Token je Session (`src/main/adapters/studio-tool/host.ts`, design-studio/24).
- **Vorbild für Freigaben:** der Prüftab des Studios (design-studio/20). Er hat einen Dialog „Prüftab freigeben“ mit „Nur beobachten“ und „Lesen und testen“ auf einer gebundenen Identität und läuft höchstens 15 Minuten. Er hat geschlossene Gründe (`no-approval`, `approval-expired`, `approval-revoked`, `outside-scope`, `hidden`) und Werkzeuge `check_open`, `check_click`, `check_snapshot`, `check_capture`, `check_expect`. Er endet mit dem Fenster oder der Identität.
- **Aufnahme:** `contents.capturePage()` gibt es nur für Gäste des Studios (`src/main/adapters/electron/browser-guest.ts:341`, Frist 3 s, zugeschnitten auf den sichtbaren Teil), nicht für das App-Fenster.

### Rahmen

- **Fenster:** Ein App-Fenster zeigt genau eine Umgebung (GLOSSARY „Umgebung“). Schließen legt das Fenster in den Tray, die App läuft weiter (ADR 0025). „Was der Nutzer sieht“ kann also *nichts* sein.
- **Verbindungen:** Ein Fenster ist eine Verbindung neben `extension-host` und `local` (ADR 0024). Der MCP-Endpunkt ist eine bewusste Abweichung (Nachtrag zu ADR 0024). Welche Verbindung einen Vertragseintrag rufen darf, steht in `clients`.
- **Inhaltsschutz:** Minimap setzt `setContentProtection` nirgends. Das Fenster lässt sich also aufnehmen, auch von Skydive und von Bildschirmfreigaben.

## Lückenanalyse

| Anforderung | Vorhanden | Fehlt | Risiken |
| --- | --- | --- | --- |
| 1 Native: Bild | Ansicht als Text beim Senden | Aufnahme des App-Fensters; Bildverweis im Composer; Minimap-Werkzeuge in nativen Sessions (heute leere MCP-Konfiguration) | Bild enthält fremde Inhalte (andere Sessions, Terminalausgaben, Geheimnisse); Bildgröße im Kontext |
| 2 Außen: Ansicht und Bild | Endpunkt, Token, Ordnerkopf, Überwachung | Ansicht im Hauptprozess; Server mit Werkzeugen dazu; Bildinhalte und Annotationen am Port; Freigabe je Client | Token steht in jedem Minimap-Terminal: Jeder Prozess dort könnte fragen; `X-Minimap-Folder` ist unbelegt; Fenster im Tray oder minimiert |
| 3 Steuern | Navigation in der Oberfläche (`View`, Verlauf), Befehle als Daten (`uiCommands`) | Geschlossene Aktionsmenge, Vertragsroute vom Hauptprozess in die Oberfläche, Übernahme durch den Nutzer, Anzeige „wird gesteuert“ | Ansicht wechselt unter dem Nutzer (nicht ruhig); zwei Schreiber in einer Session, wenn eine Aktion tippt oder sendet; Agent löst Folgen aus (Commit, Löschen, Freigaben) |
| 4 Skydive | Status als Wort, kein Inhaltsschutz | Prüfung der Lesbarkeit auf Video, Namen für Symbol-Knöpfe, Live-Test | Skydive sieht den ganzen Bildschirm samt Geheimnissen; Minimap kann das nicht steuern |

## Entwurf

### Begriffe (für GLOSSARY, nach dem Grilling)

- **Ansicht** (eines Fensters): was der Hauptbereich des Fensters zeigt, als `PageContext` mit Fensterkennung, Umgebung und Sichtbarkeit (`shown`, `minimized`, `tray`, `unfocused`).
- **Blick:** ein Bild des Fensters, so wie der Nutzer es sieht, mit Zeit, Größe und Fenster.
- **Zugriff** (eines Agenten): was ein Agent darf, in Stufen (unten). Er gilt für eine gebundene Identität und läuft ab.

### Ein Server „app“ am Endpunkt und in eigenen Sessions

Ein neuer Werkzeugsatz `minimap` am Pfad `/mcp/minimap`, eine Quelle für beide Wege wie bei „extensions“ (`toolset.ts`). Agenten außen erreichen ihn über HTTP. Eigene Sessions bekommen ihn mit einem Token je Session wie „studio“: Claude nativ und Terminal über `--mcp-config`, Codex über die Konfiguration seines App Servers. Ohne laufende App lautet der Grund `app-not-running`.

| Werkzeug | Stufe | Annotation | Was es tut |
| --- | --- | --- | --- |
| `view_windows` | Ansicht | `readOnlyHint` | Fenster der Umgebung mit Kennung, Sichtbarkeit und Ansicht in einer Zeile |
| `view_show` | Ansicht | `readOnlyHint` | Ansicht eines Fensters (Vorgabe: zuletzt fokussiertes der Umgebung), strukturiert und als Text wie `pageQuote` |
| `view_capture` | Sehen | `readOnlyHint` | Blick als Bild (`image/png` oder `image/webp`, längste Kante höchstens 1568 px), dazu Ansicht, Zeit und Maße |
| `open_view` | Steuern | `destructiveHint: false`, `idempotentHint: true` | Seite öffnen: `grid`, `board` (Feature), `features` (Epic), `workflows`, `review`, `worktree`, `costs`, einfache Seiten |
| `open_file` | Steuern | wie oben | Datei der Umgebung im Feld öffnen, optional Zeile; `EntryPath`, nichts außerhalb |
| `open_session` | Steuern | wie oben | Session oder Terminal **zeigen** (nicht anhängen, nicht tippen) |
| `open_ticket` | Steuern | wie oben | Ticket in den Details zeigen |
| `go_back` | Steuern | wie oben | Ein Schritt zurück im Verlauf |
| `highlight` | Steuern | wie oben | Eine Stelle markieren (Datei und Zeile oder Ticket), ohne die Ansicht zu wechseln |

**Bewusst nicht in der Menge** (Zusage „nie zwei Schreiber“ und Ruhe):

- In Terminals oder Sessions tippen, im Composer senden, anhängen, fortsetzen, beenden.
- Freigaben einer Session beantworten.
- Committen, pushen, löschen, Einstellungen ändern, Projektdateien einrichten.
- Beliebige Klicks oder Tastendrücke nach Koordinaten.

Wer eine andere Session erreichen will, nutzt die Agent Inbox. Wer Dateien ändert, tut es mit seinen eigenen Werkzeugen. Wer klicken und tippen will wie ein Mensch, nutzt Skydive oder Computer Use des Betriebssystems. Minimap fängt das nicht ab und spiegelt es nicht nach.

### Ansicht im Hauptprozess

Die Oberfläche meldet ihre Ansicht bei jeder Änderung als Nachricht `view.changed` an den Hauptprozess, entprellt, nur Kennungen und kurze Texte. Der Hauptprozess hält je Fenster den letzten Stand. Die Sichtbarkeit (`shown`, `minimized`, `tray`, `unfocused`) liest er aus dem `WindowHost`. Welches Fenster gemeint ist, entscheidet eine reine Funktion in `src/shared/` (`whichWindow`):

- ausdrücklich genannte Fensterkennung, sonst
- das zuletzt fokussierte Fenster der Umgebung aus `X-Minimap-Folder` beziehungsweise der Umgebung der eigenen Session, sonst
- Grund `no-window`.

Der Schalter „Seite mitsenden“ bleibt der des Composers. Für Agenten gilt der Zugriff (E3).

### Blick (Aufnahme)

Der Hauptprozess nimmt `webContents.capturePage()` des Fensters auf, mit Frist (3 s wie das Studio). Er verkleinert und kodiert das Bild im Adapter. Offen für den Spike (03): Kommen `WebContentsView`-Gäste des Studios mit ins Bild oder müssen sie dazugesetzt werden? Was liefert ein minimiertes Fenster oder eines im Tray, wie wirkt HiDPI, wie lange dauert es, wie groß ist das Bild? Für ein nicht sichtbares Fenster nimmt Minimap kein Bild auf und gibt den Grund `window-hidden`. Ein Bild, das der Nutzer nicht sehen konnte, ist kein „was der Nutzer sieht“.

Der Port `McpToolReply` bekommt `images: { mimeType, data }[]`, und der Host gibt sie als MCP-Inhalt `type: "image"` aus. `McpToolDescriptor` bekommt `annotations`.

In nativen Sessions gibt es zusätzlich den Weg des Nutzers: Ein Knopf im Composer hängt den Blick als Bildverweis an. Das geht nur bei Anbietern mit bestätigter Bildfähigkeit, sonst steht der Grund als Wort da.

### Zugriff (Freigabemodell)

Stufen, jede schließt die vorige ein:

1. **Aus** (Vorgabe): kein Werkzeug von `minimap` antwortet anders als mit `no-access`.
2. **Ansicht:** `view_windows`, `view_show`.
3. **Sehen:** dazu `view_capture`.
4. **Steuern:** dazu die Aktionen.

Regeln (Vorbild Prüftab, design-studio/20):

- **Gebunden an eine Identität:** außen an die MCP-Sitzung (Session-ID des Endpunkts, `clientInfo`), innen an die Session mit ihrem Token. Endet die Identität, endet der Zugriff.
- **Erteilt vom Nutzer, in der Oberfläche, ohne zu blockieren:** Ruft ein Agent ein Werkzeug über seiner Stufe, antwortet das Werkzeug sofort mit `access-pending`. Die Oberfläche zeigt die Anfrage leise mit Name des Clients, gewünschter Stufe und Frist. Der Agent fragt nach der Antwort erneut. Bewusst nicht über `windowQuestions` mit Wartezeit: Das hält den Aufruf offen (Codex bricht nach 60 s ab), und nach 10 s käme ein Systemdialog. Ohne Antwort bleibt es bei `no-access`, nie ein stiller Zugriff. Ob die Anfrage von selbst kommt oder der Nutzer den Zugriff vorab erteilt, ist E2.
- **Name des Clients ist unbelegt:** `clientInfo` nennt der Client selbst. Jedes Programm mit dem Token kann sich „Claude Code“ nennen. Die Rückfrage zeigt deshalb auch Ordner und Zeit des Verbindens und bindet den Zugriff an die eine MCP-Sitzung, nicht an den Namen.
- **Läuft ab:** Vorgabe 15 Minuten für Sehen und Steuern, Ansicht bis zum Ende der Identität (E4).
- **Sichtbar und widerrufbar:** In der Statusleiste steht als Wort, wer gerade sieht oder steuert („Claude Code sieht mit“, „Codex steuert“). Ein Klick zeigt die Liste mit „Beenden“. Dieselbe Liste steht in der Überwachung der Gruppe „MCP-Server“. Jeder Blick und jede Aktion steht im Verlauf der Aufrufe.
- **Nutzer hat Vorrang:** Während Steuern unterbricht jede Eingabe des Nutzers im Fenster den Zugriff für eine kurze Zeit (Grund `user-active`), wie die Übernahme bei Skydive. Der Agent wartet oder fragt erneut. Gebaut mit Ticket 10 ist der leise Vorschlag nach E5 statt `user-active`; der Grund bleibt im Katalog, kein Handler meldet ihn.
- **Geschlossene Gründe:** `no-access`, `access-pending`, `access-expired`, `access-revoked`, `outside-scope` (Datei außerhalb, Fenster einer anderen Umgebung), `no-window`, `window-hidden`, `capture-failed`, `user-active`, `app-not-running`.

### Ruhige Oberfläche

- Eine Aktion des Agenten wechselt die Ansicht nur, wenn das Fenster nicht gerade den Fokus mit Eingabe hat (E5). Sonst erscheint sie als leiser Vorschlag („Codex möchte öffnen: Board · sessions“) mit „Öffnen“. Als Eingabe zählt auch, was der Nutzer in den letzten zwei Sekunden mit Zeiger, Rad oder Tasten tat.
- Keine Systemmeldung, kein Ton, kein Blinken. Der Zustand steht als Wort in der Statusleiste.
- Ein Rahmen um das Fenster beim Steuern (wie bei Skydive) ist eine Option für den Clickdummy (04), keine Vorgabe.

### Sicherheit und Datenschutz

- Ein Blick kann Geheimnisse zeigen: Terminalausgaben, Umgebungsvariablen, Inhalte anderer Sessions, den gekürzten Token in den Einstellungen. Darum ist Sehen eine eigene Stufe mit Frist. Minimap speichert Blicke nicht: Es nimmt sie auf, schickt sie und vergisst sie. Im Verlauf steht nur, dass ein Blick aufgenommen wurde.
- Der Token des Rechners ist kein Zugriff: Er steht in jedem Minimap-Terminal. Erst die Freigabe durch den Nutzer gibt Sehen oder Steuern.
- `X-Minimap-Folder` und `clientInfo` bestimmen nur, welche Umgebung gemeint ist und wie der Client heißt; beides behauptet der Client. Ein Zugriff gilt nur für die Umgebung, für die der Nutzer ihn erteilt hat (`outside-scope`).
- Der Server „studio“ bleibt intern (Q2). `minimap` ist ein neuer Name in der geschlossenen Liste von ADR 0028 (E8).

## OpenAI Skydive (Kurzfassung)

Skydive ist eine Funktion der ChatGPT-Desktop-App, beschrieben in den Codex-Dokumenten von OpenAI (macOS 26+, ab 18.12.2026 auch Windows 10/11). Sie sieht den ganzen Bildschirm als Live-Video und klickt und tippt mit den Rechten des Betriebssystems (Bildschirmaufnahme, unter macOS auch Bedienungshilfen). In OpenAIs eigenen Seiten steht nichts von MCP, Schnittstellen oder Ausnahmelisten für Apps. Für Minimap heißt das: Skydive braucht keinen Endpunkt, sondern eine Oberfläche, die auf Video lesbar ist. Und Minimap muss damit rechnen, dass Skydive alles sieht. Codex nutzt dagegen MCP: Dort helfen vermutlich `readOnlyHint` (die Doku sagt nur „marked read-only“) und kleine Bilder. Details und Quellen: [research/skydive/README.md](research/skydive/README.md), Ticket [13](issues/13-skydive-lesbarkeit.md).

## Entscheidungsfragen (beantwortet in Q1–Q17)

- **E1 Umfang der Steuerung:** Reicht die geschlossene Aktionsmenge (Navigation, Zeigen, Markieren), oder sollen Agenten auch Aktionen mit Folgen auslösen dürfen (Ticket anlegen, Spalte wechseln, Session starten)? Vorschlag: erst die Menge oben, Folgen später je Aktion mit eigener Stufe.
- **E2 Wie die Freigabe entsteht:** Rückfrage beim ersten Aufruf, nur vorab in der Oberfläche oder beides? Vorschlag: Rückfrage im Fenster, dazu Vorab-Erteilung in den Einstellungen.
- **E3 Ansicht ohne Rückfrage?** Soll die Stufe „Ansicht“ (nur Text) für eigene Sessions ohne Rückfrage gelten, wie heute beim Senden? Vorschlag: ja für eigene Sessions, nein für Clients außen.
- **E4 Fristen:** 15 Minuten wie der Prüftab, bis zum Ende der Session oder wählbar?
- **E5 Ansicht unter dem Nutzer wechseln:** Darf `open_*` die Ansicht direkt wechseln oder immer nur vorschlagen? Oder öffnet der Agent ein eigenes Feld oder Fenster?
- **E6 Welches Fenster:** Ist bei mehreren Fenstern derselben Umgebung das zuletzt fokussierte richtig? Gilt es für Clients ohne `X-Minimap-Folder` (Grund oder fokussiertes Fenster)?
- **E7 Blick vom Studio-Browser:** Gehört der Inhalt der Studio-Gäste in den Blick (setzt Spike 03 voraus), oder bleibt dafür `check_capture` mit seiner eigenen Freigabe?
- **E8 Name und ADR 0028:** neuer Server `minimap` am Endpunkt und in der Einrichtung der Projektdateien?
- **E9 Native Sessions:** Die Richtung ist durch das Leitbild entschieden: Minimap-Agenten nutzen die API, also bekommen ihre Sessions sie. Offen bleibt nur der Weg: Ausnahme von der leeren `--mcp-config` oder die CLI mit Token je Session.
- **E10 Skydive und Geheimnisse:** Soll Minimap einen Schalter „Fenster vor Aufnahmen schützen“ (`setContentProtection`) anbieten? Er sperrt auch Skydive, Bildschirmfreigaben und Screenshots des Nutzers. Vorschlag: nicht als Vorgabe, höchstens als Einstellung.

## Bezug zu #115 (Agent Harness)

Stand 23. Dezember 2026.

| Anliegen | Zuständig | Hier |
| --- | --- | --- |
| Werkzeuge in nativen Claude-Sessions, `--safe-mode` | dieser Bereich; agentenwerkzeuge/04 entfällt | [11](issues/11-native-sessions-blick-und-werkzeuge.md): Turns ohne `--safe-mode`, Einstellung `claudeSafeMode` (Vorgabe aus) setzt ihn wieder (Entscheidung des Nutzers vom 2026-12-21). Sicherheitsprüfung in [23](issues/23-spike-zustellung-des-einen-servers.md), Zustellung in [27](issues/27-ein-zustellweg-je-anbieter.md) |
| Register der Werkzeuge | ADR 0034 und 0047; agentenwerkzeuge/03 entfällt | Katalog `src/shared/agent-api/catalog.ts` |
| Von Agenten gebaute Werkzeuge | [agentenwerkzeuge/02](../agentenwerkzeuge/issues/02-rechte-eines-werkzeugs-grillen.md) (offene Frage) | Die Stufe des Aufrufers (Aus, Ansicht, Sehen, Steuern) begrenzt jedes Werkzeug |
| Grenzen unbeaufsichtigter Läufe | laufgrenzen | Zugriff begrenzt Aufrufer, nicht Läufe |
| Umgebung gestarteter Sessions | security/12 | `MINIMAP_AGENT_TOKEN`, `MINIMAP_CLIENT_TOKEN` (`secret`), `MINIMAP_AGENT_DOOR` in `ENV_HANDOFFS` |
| Identität | [agents-actors-and-personas/68](../agents-actors-and-personas/issues/68-gemeinsames-schema-fuer-identitaet.md) (zurückgestellt, Empfehlung: nur eine Zuordnungstabelle) | `Caller`, `AgentId`, `ClientId` gelten nur für die Agenten-API |

## Nicht im Umfang

- Fremde Fenster oder den Bildschirm außerhalb von Minimap aufnehmen.
- Eingaben in Terminals und Sessions durch Agenten.
- Hooks oder Änderungen an der Konfiguration von Claude Code über ADR 0028 hinaus.
- Eine eigene Computer-Use-Schicht.
