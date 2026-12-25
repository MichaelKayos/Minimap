# Prüfung des Entwurfs: Host-Dienste und Abbau der `core`-Sonderrechte (Schritt 10)

Unabhängige Prüfung nach dem Skill `review-plan`, Modus `loesung`, nur lesend, von einem Agenten, der den Entwurf nicht geschrieben hat (erweiterungen/56, Kriterium 4). Gelesen auf `7f4a2a54d`; die Zeilennummern des Plans gelten für `7443239d8`. Kürzel: „Erhebung“ ist [e-host-dienste.md](e-host-dienste.md), „Liste“ ist `tests/lint/core-glieder-erlaubt.ts`, Tickets ohne Bereich liegen in `.scratch/erweiterungen/issues/`.

**Empfehlung: nicht erfüllt.** E137 bis E140 lassen offen, als welcher Aufrufer eine Kern-Erweiterung Operationen ruft und wie ein Manifest Rechte darauf nennt, und bei 17 von 39 geprüften Einträgen trägt das Ziel der Erhebung nicht, was der Code nutzt.

## Befunde

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| 1 | P0 | Zeile `plugin` im Aufrufermodell des Plans („die Rechte ihres Manifests nach der Vertrauensfrage“); E86; Ticket 56; agenten-zugriff/48; Ticket 58 | Ticket 56 verlangt, „wie ein Manifest Rechte auf Operationen des Katalogs nennt (Art `plugin`)“. E137 bis E140 regeln nur Dienste (`services`), nicht Operationen. agenten-zugriff/48 wartet auf diese Entscheidung, und 58 hängt an 48. | 41 der 122 Einträge haben das Ziel „Operation“. Ohne das Format kann weder das Tor für `plugin` (48) noch der Umzug (58) gebaut werden. | Entscheidung im Plan: Feld im Manifest und in den Daten der Kern-Erweiterung, was die Vertrauensfrage davon zeigt, ob Kern-Erweiterungen überhaupt als `plugin` rufen. |
| 2 | P0 | Erhebung („Operation Terminal schreibend, E92: nur als `owner`“); Ticket 58 („ruft das Tor als Art `plugin`“); `src/main/ipc/plugins/design-studio/studio-handoffs.ts:116-119`, `src/main/studio/handoff-queue.ts:175,178` | Das Studio tippt Aufträge in eine laufende Terminal-Session (`terminal.write(prompt)`). E92 und E127 erlauben das nur dem Fenster und einem Gerät mit `control`. Ruft der Haupt-Teil als `plugin`, weist das Tor ihn ab. Keine Regel sagt, ob ein Handler die Art des ursprünglichen Aufrufers weiterreicht. | Der Umzug nach 58 bricht die Übergabe des Studios oder umgeht das Tor. Dieselbe Frage trifft `interactions` `opener.recentEnvironments()` (`interactions/parts.ts:121-127`). | Regel im Plan: Welche Art hat der Aufruf einer Kern-Erweiterung im Auftrag des Fensters, und welche ohne Fenster. Danach die Zeilen der Erhebung berichtigen. |
| 3 | P1 | Erhebung („eigenes Dokument; nur die Inbox liest und schreibt es“) | Stimmt am Code nicht. Der Kern liest beide Autopilot-Bestände (`src/main/autopilot/deciding-sessions.ts:8-12`, `src/main/app/autopilot-parts.ts:195-203`) und `prProfile` (`src/main/app/autopilot-parts.ts:60-66`, gelesen in `src/main/pull-requests/index.ts:115`). | `profile` als eigener Namensraum der Erweiterung nimmt dem Kern den Zugriff, oder es bleibt ein zweiter Weg an die Datei. | Je Dokument festlegen, wem es gehört. |
| 4 | P1 | Erhebung („gehört in Gits eigenen Port“) gegen die Schnitte 57b und 57g | Git nutzt von `platform` mehr als `id`: `gitTerminal()` (`git/git-actions.ts:75`), `gitSupport.check` (`:106`), `gitSupport.onChange` (`git/git-bar-routes.ts:22`). Kein Schnitt baut dafür einen Port. | Nach 57b bleibt der Eintrag `platform` von Git stehen. | 57g um den Port ergänzen oder einen eigenen Schnitt nennen. |
| 5 | P1 | Erhebung (`RequestContext { environment, scope }`) | Der Anfragekontext ist eine Momentaufnahme ohne Seite. Der Code braucht mehr: Nachprüfung nach einem `await`, ob das Fenster noch diesen Ordner zeigt (`harness-details/index.ts:44`, `git/git-actions.ts:135`, `git/routes/git.ts:171-172`); die Seite für Dialog und Vorschau (`git/git-writer.ts:55,70`); die Umgebung einer fremden Seite (`src/main/system-monitor/measure.ts:27`). | Die Schutzprüfung gegen den Wechsel der Umgebung fällt weg, oder die Erweiterungen behalten `registry`. | Schnittstelle des Anfragekontexts im Plan: Lebendigkeit, Nachprüfung, Bezug zur Seite. |
| 6 | P1 | Erhebung („Offen im Entwurf: `Root`“); E138 | `Root` hat keinen Typ, keine Lebensdauer, keine Aussage zu Pfad und Speicherung. E138 nennt drei Wurzeln, die Erhebung braucht eine vierte in den App-Daten (`inbox/turn-context.ts:38`). | `files` ist der meistgenutzte Dienst (10 Erweiterungen); 57a kann ohne `Root` nicht beginnen. | `Root` im Plan festlegen und die vierte Wurzel entscheiden. |
| 7 | P1 | E137 („`files` … gleich“) gegen die Erhebung („in den Grenzen von heute“) | Bekommt ein Nutzer-Plugin `files` wie skizziert, wächst es über die API v1 hinaus (unten, Frage 2). Keine Anforderung verlangt das; A10 betrifft nur Kern-Plugins. | Die Gurte von ADR `0021` (nur Text, `expect` Pflicht, gesperrte Pfade) gelten für die neuen Methoden nicht mehr erkennbar. | Je geteiltem Dienst: welche Methoden Nutzer-Plugins bekommen und welche Gurte daran hängen. |
| 8 | P1 | E138 („die Vertrauensfrage zeigt sie“); `src/main/ipc/plugins/user-extensions.ts:185,189-191` | Die Vertrauensfrage gibt es nur für Erweiterungen im Ordner einer Umgebung. Erweiterungen aus den Nutzerdaten und der Entwicklungsordner laden ohne Frage. | Für diese zwei Herkünfte bestätigt niemand die Dienste. | Entscheidung: Frage auch dort, oder die Dienste dort begrenzen. |
| 9 | P1 | L5, Abschnitt „Plugin-Modell“, Abschnitt „ADRs“ („`0021` bleibt, wird erfüllt“) | E137 führt Dienste nur für den Kern ein (`appFiles`, `pty`, `guests`, `attention`). Der Plan sagt weiter „dieselben Host-Dienste“, und kein Nachtrag zu ADR `0021` ist vorgesehen. | Der Plan widerspricht sich. | L5, den Abschnitt und die ADR-Zeile an E137 angleichen, Nachtrag zu ADR `0021` nennen. |
| 10 | P1 | E128 gegen E137 | E128 macht `loadData`, `saveData`, `log` und `publish` zu Host-Diensten. E137 zählt elf Dienste ohne `data` und `publish`. Unklar ist, was ein Manifest ohne `services` bekommt. | Bestehende Nutzer-Erweiterungen brechen oder behalten eine zweite API. | Zuordnung API v1 → Dienst oder Operation im Plan und die Regel für alte Manifeste. |
| 11 | P1 | Erhebung, Spalte „Ziel“ der 41 Operations-Einträge | Die Erhebung nennt nur den Bereich, keine Kennung der Operation. Für das Leihen eines Terminals (`inbox` `terminals`: `inbox/parts.ts:93,174`, `inbox/take-over.ts:22-26`) gibt es keine Operation. `prompts.texts` ist eingeordnet, aber kein Umbau-Ticket baut sie. | 58 ist nicht baubar, solange das Ziel je Eintrag fehlt. | Tabelle Eintrag → Kennung der Operation → Ticket; Blocker von 58 berichtigen. |
| 12 | P1 | Abschnitt „Plugin-Modell“ des Plans; Ticket 56 | Der Abschnitt steht auf dem alten Stand. Schnittstellen und die Tabelle der 122 stehen nur in der Erhebung. `guests` hat keine Signatur, `InteractionStore` ist nicht verfolgt. | Wer nach dem Plan baut, baut die alte Fassung. | Abschnitt neu schreiben, Schnittstellen übernehmen. |
| 13 | P1 | Ticket 38; Zeile des Schritts 10 in „Reihenfolge“; Ticket 59 | Siehe Frage 3. | 59 hängt an 38, 38 an 31. | Entscheidung des Nutzers zu 38. |
| 14 | P1 | Tickets 57 bis 59 | Für die 18 vorgeschlagenen Schnitte gibt es keine Ticket-Dateien; 57 bis 59 nennen alte Entscheidungen, 59 hat kein Kriterium zu E140. | Kein Agent findet ein baubares Ticket. | `slice-tickets` nach Klärung von 1 bis 12. |
| 15 | P2 | `tests/lint/core-glieder.test.ts:46-47,90-93,199`; Ticket 59 | Sieben Einträge bleiben als `ports.*`, die Regel zählt sie als Glieder von `core`. 59 verlangt „`CoreContext.core` entfernt oder leer“. | „Leer“ ist nicht prüfbar. | Mechanismus für eigene Ports benennen. |
| 16 | P2 | Erhebung („`trust-exemption` (bestehend)“); `src/shared/capabilities/trust-exemption.ts:17-32` | Die Fähigkeit hat nur zwei Abfragen; ein Meldeweg vom Anbieter zum Host ist neu. | Die Wahl des Ordners wirkt erst nach Neustart. | Signal entwerfen oder das Ziel ändern. |
| 17 | P2 | E88; `extensionProfile` in der Liste | E88 zählt den Entwicklungsmodus zu den Einstellungen, die Rechte tragen; die Erhebung legt ihn als eigenes Dokument in `profile`. | Eine Erweiterung schriebe einen Wert, den nur der Besitzer schreiben darf. | Zuordnung entscheiden. |
| 18 | P2 | E138 | Wie die Vertrauensfrage Dienste in Worten zeigt, ist nicht entworfen. | Die Frage zeigt Kennungen statt Bedeutung. | Texte je Dienst, deutsch und englisch. |
| 19 | P2 | `worktreeHolds` in der Liste (zweimal) | Eine Instanz (`src/main/ipc/routes/all.ts:115`), zwei Ziele in der Erhebung. | Zwei Tickets bauen dasselbe. | Einen Eigentümer nennen. |
| 20 | P2 | E139, E147 | E139 legt drei Plätze der Oberfläche fest, E147 lässt #357 die Plätze entwerfen. | Doppelte Arbeit an denselben Plätzen. | Ein Satz im Plan zur Reihenfolge. |
| 21 | P2 | Erhebung (57a „Pilot `canvas`“) | Niemand außer den Verfassern hat einen Dienst probeweise gebaut. | Die Lücken aus 5 und 6 zeigen sich erst im Bau. | 57a als Spike vor den übrigen Schnitten. |

## Frage 1: A10 durch den Entwurf

Formal bleibt kein Eintrag ohne Ziel: Die Erhebung ordnet alle 122 zu (62 Dienst, 41 Operation, 7 eigene Operation, 7 eigener Port, 3 Fähigkeit, 2 entfallen). Die Stichprobe umfasst 39 Einträge aus allen elf Erweiterungen; bei 17 trägt das Ziel nicht ganz.

| Eintrag | Rufender Code | Ziel der Erhebung | Abweichung |
| --- | --- | --- | --- |
| harness-details `registry` | `harness-details/index.ts:44` | `windows`, Anfragekontext | Nachprüfung nach `await` fehlt (5) |
| git `registry` | `git/git-actions.ts:69,135`, `git/routes/git.ts:171-172` | `windows`, Anfragekontext | wie oben, dazu `sender.isClosed()` |
| git `platform` | `git/git-actions.ts:75,106`, `git/git-bar-routes.ts:22` | `platform` und eigener Port | Port in keinem Schnitt (4) |
| git `previews` | `git/routes/git.ts:151,155` | Operation Dateien (Vorschau) | braucht die Seite |
| git und worktrees `worktreeHolds` | `git/routes/git.ts:80-81,160,178` | zwei verschiedene Bereiche | zwei Eigentümer (19) |
| system-monitor `registry` | `src/main/system-monitor/measure.ts:27`, `monitor.ts:102` | Anfragekontext, sichtbar, Fokus | Umgebung einer fremden Seite fehlt |
| extension-development `userExtensions`, `extensionHost` | `extension-development/index.ts:102-103` | Fähigkeit `trust-exemption` | kein Meldeweg (16) |
| extension-development `extensionProfile` | Port auch im Kern genutzt | `profile`, eigenes Dokument | geteilt, E88 (17) |
| design-studio `terminals` | `design-studio/studio-handoffs.ts:116-119` | Operation Terminal schreibend | nur `owner` darf (2) |
| inbox `autopilotDecisions`, `autopilotQuestions` | `src/main/autopilot/deciding-sessions.ts:8-12` | `profile`, eigenes Dokument | der Kern liest mit (3) |
| inbox `files` | `inbox/autopilot.ts:75`, `inbox/turn-context.ts:38` | `files` | vierte Wurzel (6) |
| inbox `terminals` | `inbox/parts.ts:93,174`, `inbox/take-over.ts:22-26` | Operation Terminal | keine Operation zum Leihen (11) |
| interactions `opener` | `interactions/parts.ts:121-127` | Operation App lesend | als `plugin` nur die eigene Umgebung (2) |
| pull-requests `prProfile` | `src/main/app/autopilot-parts.ts:60-66` | `profile`, eigenes Dokument | der Kern liest mit (3) |

Ohne Abweichung: 22 der 39 Einträge, darunter die zwei toten Einträge von Git (`terminals`, `sessions`), wie die Erhebung behauptet.

## Frage 2: geteilter Dienst gegen nur Kern

Die Trennung ist entschieden (E137), widerspricht aber dem Wortlaut von L5 und ADR `0021` (9). Mehr als die API v1 geben diese geteilten Dienste her:

- **`files`:** Die API v1 kennt nur `read`, `update`, `follow`, `poll` für Text in offenen Umgebungen (`src/shared/extension-api/api.ts:55-81`). Die Skizze bringt `readBytes`, `list`, `kind`, `stat`, `createExclusive`, `makeFolder`, `remove`, `removeEmptyFolder`, `watch` und `imageUrl`. `expect` ist dort optional, heute Pflicht (`src/shared/extension-api/guards.ts:64-72`). Die Sperre für `.claude/`, `CLAUDE.md` und `.mcp.json` hängt heute nur an `update` (`guards.ts:52`).
- **Wurzeln:** Worktrees und ein per Dialog gewählter Ordner liegen außerhalb der offenen Umgebung, an die die Art `plugin` gebunden ist.
- **Systemdialoge:** `message` gibt Nutzer-Plugins ein Fenster zum Melden; ADR `0021` schließt eine Benachrichtigungs-API aus.
- **`windows`:** `environmentPages()` zeigt alle offenen Umgebungen, die API v1 nur `environment.active()`.
- **`profile`:** ohne die Grenze von 1 MB, die `data` heute hat.

## Frage 3: erweiterungen/38

Nicht ersetzt, und so wie es steht nicht baubar.

- Kriterien 2 und 3 setzen voraus, dass `core` eine benannte Ausnahme bleibt. Ticket 59 entfernt `core`. Das ist ein Widerspruch.
- Kriterium 1 (Tabelle der Glieder) deckt die Erhebung ab.
- Kriterium 4 (Tabelle Behälter × Herkunft) liefert der Entwurf nicht.
- Kriterium 5 ist die Entscheidung des Nutzers, ob Nutzer-Erweiterungen Fähigkeiten im eigenen Namensraum erklären. `.scratch/erweiterungen/spec.md` hält dazu eine Entscheidung vom 18. Dezember 2026 fest; ob sie das Kriterium schließt, entscheidet der Nutzer.
- 59 ist von 38 blockiert, 38 von 31. Ticket 31 steht auf `backlog`, obwohl `src/main/ipc/plugins/studio-assistants/index.ts:3` es als gebaut nennt.

## Offene Fragen

1. Ruft eine Kern-Erweiterung Operationen als `plugin`, als `owner`, oder mit der Art dessen, der sie auslöste?
2. Nennt eine Kern-Erweiterung ihre Operationen in ihren Daten wie ein Nutzer-Plugin im Manifest?
3. Gilt die Sperrliste der API v1 auch für Kern-Erweiterungen am Dienst `files`?
4. Bekommen Nutzer-Plugins `files` in voller Breite oder nur die vier Methoden von heute?
5. Sehen Erweiterungen aus den Nutzerdaten und dem Entwicklungsordner eine Vertrauensfrage, wenn sie Dienste nennen?
6. Wem gehören die Dokumente `autopilotDecisions`, `autopilotQuestions`, `prProfile` und `reviewProfile`?
7. Wird 38 umgeschrieben, geschlossen oder vor 59 gebaut?

## Geprüft und nicht gelesen

- **Geprüft:** A10 durch den Entwurf (Befunde 1 bis 6, 11, 15 und die Stichprobe); fehlende Schritte und Zustände (5, 6, 16); Unverlangtes (7); ob jemand anderes es ausprobiert hat (21). Der Entwurf enthält keinen neuen Bildschirm; einzige Berührung ist die Vertrauensfrage (18).
- **Nicht gelesen:** `packages/extension-api` (nur die Ordnerliste), `docs/howto/neue-kern-erweiterung.md` und `src/main/ipc/routes/all.ts` (nur Suchtreffer), die Routen von Inbox, Interaktionen und Studio hinter den gelesenen Haupt-Teilen, der Branch von #357, die übrigen Dateien unter `research/einordnung/`.
