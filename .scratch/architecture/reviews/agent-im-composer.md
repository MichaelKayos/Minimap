# Befunde: Der mitgelieferte Agent antwortet im Composer (agents-actors-and-personas/71, agenten-zugriff/22)

Geprüft und gegengeprüft am 25. Dezember 2026 durch die Review-Sitzung. Merges `2fa2cd20c` und `4b02f885b`, Branch `pr-369/stand`. Ein P0, drei P1. **Behebung:** AGENT-4 und 5 behoben mit `c154cc275`, nachgeprüft und gegengeprüft; neu ist AGENT-N1 (P2). Übrige offen. W- und A-Nummern im Text sind die Nummern der beiden Prüfer (Wächter, Angreifer).

**Kriterien von Ticket 71:** 2 ist nicht belegt: Aktivierung durch den Nutzer und erneutes Fragen sind auf Ticket 77 verschoben, der Text des Kriteriums ist unverändert. 1 wartet auf `quality:change`, 6 auf die Live-Prüfung. Der Rest ist am Code belegt.

## AGENT-1. P0 · Nach 150 bis 700 Nachrichten in vielen Chats fällt der Agent im Projekt dauerhaft aus

**Stelle:** src/main/agents/journal.ts:24-25 und 97-100; src/shared/agents/world.ts:250-263 (prunedChat)

**Befund:** Das Journal beginnt ab 512 KiB neu mit `pruned(before)`. Gekürzt wird nur je Chat auf 20 Nachrichten; Chats fallen nie weg. Jeder Antworttext steht dreimal darin (message.reply, thought.answer, receipt.text), dazu die Ansicht in Quittung und Wirkung. Sind die gekürzten Chats zusammen größer als 2 MiB (`maxBytes`), scheitert das nächste `files.update` schon beim Lesen. `record` setzt dann `broken`. Beim Neustart scheitert auch `readText`, der Zustand bleibt also für immer.
Nachstellung mit runtime-bench und memoryFiles (dasselbe `update` wie der Node-Adapter):
30 Chats, Antworten 4000 Zeichen: tot bei Nachricht 154, Journal 2097345 B, journal-unavailable, nach Neustart journal-unavailable.
60 Chats, 1500 Zeichen: tot bei 343.
40 Chats, 500 Zeichen: tot bei 676.
Ein Chat mit 300 Nachrichten: lebt.
Der Gedanke, der die Grenze reißt, ist bezahlt und verloren. Danach bekommt jede Nachricht nie eine Antwort. In der App gibt es keinen Weg zurück, der Nutzer müsste die Datei von Hand löschen. Eine zweite Ursache mit gleichem Ende: Das Schema `text` (200000 Zeichen, world.ts:21) gilt nur beim Lesen. Eine Antwort mit 200001 Zeichen wird geschrieben, der Status ist danach `waiting`, nach dem Neustart `journal-unavailable`.

**Gegenprüfung** (nachgestellt): Probe wiederholt, dasselbe updateText wie im Node-Adapter: 30 Chats mit 4000 Zeichen tot bei Nachricht 154, 60 mit 1500 bei 343, 40 mit 500 bei 676. Danach und nach Neustart journal-unavailable, bei rund 2.097.xxx Bytes. Ein einzelner Chat mit 300 Nachrichten lebt. Eine Antwort mit 200.001 Zeichen macht das Journal nach dem Neustart unlesbar. prunedChat kürzt nur je Chat, und in der App gibt es keinen Rückweg. Gewöhnliche Nutzung über einige Wochen führt also zum dauerhaften Ausfall samt verlorener bezahlter Antwort: kaputtes Verhalten, P0.

**Vorschlag:** Das gekürzte Weltbild auf eine Gesamtgröße begrenzen: Erledigte Chats nur als `settled` und `session` behalten, Antworttexte einmal speichern. Vor dem Schreiben prüfen, dass Zeile und Datei wieder lesbar sind. Test: viele Chats über die Grenze, danach Neustart.

## AGENT-2. P1 · Der mitgelieferte Agent antwortet weiter, wenn während der Laufzeit ein Projektprofil `assistant` dazukommt

**Stelle:** src/main/agents/runtime.ts:358-363 (messageReceived), 336-349 (instancesFor)

**Befund:** Der Vorrang des Projektprofils wird nur in `instancesFor` über `rootOf` geprüft. `messageReceived` weckt vorhandene Instanzen direkt und fragt `rootOf` nicht erneut. Legt der Nutzer das Profil an oder kommt es mit `git pull`, startet die Zustellung der Inbox ihren Turn für das Profil, und der mitgelieferte Agent antwortet zusätzlich unter derselben Adresse `agent:assistant`.
Nachstellung: Umgebung öffnen, dann `rootOf` → undefined, dann Nachricht.
A overview []
A Antworten trotz Projektprofil: 1
Die Verwaltung zeigt ihn also nicht mehr, er antwortet aber (mit Big-Brain mit einem zweiten Claude-Turn). Das widerspricht der Zusage in src/shared/agent-profiles/shipped-agent.ts:6-7. Der Test in agent-chats.test.ts prüft nur `rootOf` für sich.

**Gegenprüfung** (nachgestellt): Probe wiederholt: rootOf wird undefined, overview ist leer, der Agent antwortet trotzdem einmal. messageReceived weckt vorhandene Instanzen, ohne rootOf zu fragen, und wake() prüft es auch nicht. Das bricht die Zusage in shipped-agent.ts und docs/breaking-changes.md („Dann gilt das Profil …, und der mitgelieferte Agent ruht“). Unter derselben Adresse antworten dann zwei. Der Zustand hält bis zum Neustart der App.

**Vorschlag:** In `wake` vor dem Lesen `rootOf` erneut prüfen und die Instanz ruhen lassen. Test: Profil entsteht nach dem ersten Takt.

## AGENT-3. P1 · Pausieren und Notstopp der Inbox halten den Agenten nicht an

**Stelle:** src/main/agents/runtime.ts:275-285 und 367-373; src/main/ipc/plugins/inbox/agent-chats.ts:51-63; src/main/agent-inbox/delivery-controls.ts:63-70

**Befund:** Notstopp (`manage emergency`, „Notstopp in allen Ordnern“, auch im Tray) setzt `settings.paused` und bricht nur die Turns ab, die in `turns` der Zustellung stehen. Der Gedanke des Agenten steht dort nicht. `open()` liest weder `settings.paused` noch `pausedThreads` oder `pausedAgents`. Folge: Ein laufender Gedanke läuft bis zu 10 Minuten weiter, und jede weitere Nachricht startet trotz „Pausiert“ einen neuen Claude-Turn. Die Pause je Agent ist für ihn ausgeblendet (InboxAgentDetail.vue, `pausable` … `&& !props.row.own`). Außer die App zu beenden gibt es keinen Weg, einen Gedanken zu stoppen. Vor dem Merge galt der Notstopp für jeden automatischen Turn der Inbox. Die Tickets 71, 76 und 77 nennen das nicht als offen. Aus dem Code gelesen, nicht nachgestellt.

**Gegenprüfung** (am Code, nicht nachgestellt): Kette gelesen: manage('emergency') setzt settings.paused und bricht nur turns der Zustellung ab (delivery-controls.ts). Die Laufzeit hat nur einen eigenen AbortController, der allein bei dispose der App auslöst, und bis zu 10 Minuten je Gedanke. open() liefert unabhängig von jeder Pause. Der Text der Oberfläche verspricht „Laufende Turns stoppen und neue Starts in allen geöffneten Ordnern pausieren“ und nimmt nur externe Agenten aus. In keinem Ticket als offen genannt.

**Vorschlag:** Den Port `AgentChats` den Pausenstand (Inbox, Chat) melden lassen und den Notstopp an die Laufzeit geben (Abbruch der laufenden Gedanken). Sonst als bewusste Lücke ins Ticket und dem Nutzer vorlegen.

## AGENT-4. P1 · Eine schlichte Notiz startet jetzt auch fremde Agenten, sobald `agent:assistant` unter den Empfängern ist

**Stelle:** src/renderer/src/composables/use-inbox-composer.ts:47 und 80-85

**Befund:** `expectsReply` prüft nur die Adresse. `expectsResponse: true` gilt dann für alle Empfänger der Nachricht, und genau das löst bei Profilen des Projekts einen Turn aus (`eligiblePublication` in dispatch-plan.ts).
Nachstellung mit einem Entwurf mit `expectsResponse: false`:
Nur Projektprofil `assistant` (nicht der mitgelieferte): expectsResponse true.
Chat an builder und Minimap: to [builder, assistant], expectsResponse true.
Nur builder: false.
Ein eigenes Profil `assistant`, das bisher auf Notizen nicht startete, startet nun bei jeder. In einer Gruppe startet auch der Builder ungewollt, bei `workspace` oder `full` steht er zur Freigabe an. Das kostet Turns gegen die Wahl des Nutzers.

**Gegenprüfung** (nachgestellt): Probe wiederholt: Projektprofil assistant allein sendet expectsResponse true trotz Entwurf false; builder und Minimap zusammen ebenso, builder allein false. expectsReply prüft nur die Adresse. Das widerspricht der Regel „Eine schlichte Nachricht erwartet keine Antwort“ (kindPatch, infrastructure/27, Nutzer) und kostet fremde Turns. Der Zusatz zu InboxActivation.vue:35 stimmt, ist aber nur eine Beschriftung.

**Vorschlag:** Nur erzwingen, wenn der mitgelieferte Agent gemeint ist (kein Projektprofil mit der Kennung) und er der einzige Empfänger ist. Sonst gilt die Wahl des Nutzers. Die Beschriftung in InboxActivation.vue:35 hat dieselbe reine Adressprüfung.

## AGENT-5. P2 · „Neuer Chat“ mit der Art „Nachricht“ an Minimap bleibt unbeantwortet

**Stelle:** src/renderer/src/components/agent-inbox/InboxNewChat.vue:49 und :204; src/main/agent-inbox/checkpoint.ts:114

**Befund:** Der Composer erzwingt eine Antwort („An den mitgelieferten Agenten immer: Er antwortet auf jede Nachricht“, use-inbox-composer.ts:44). Der Dialog „Neuer Chat“ tut das nicht: Bei der Art „Nachricht“ setzt kindPatch expectsResponse auf false (Probe: { kind: 'message', expectsResponse: false }). Der Koordinator nimmt nur Nachrichten mit erwarteter Antwort in pending auf, also liefert open() sie nie. Es entsteht kein Takt, keine Antwort und kein Status. Der Dialog zeigt dabei „Startet keinen Agenten“.

**Gegenprüfung** (nachgestellt): kindPatch('message') setzt expectsResponse false. InboxNewChat reicht das unverändert weiter, und eligible() in checkpoint.ts lässt die Nachricht aus pending. Also liefert open() sie nie. Die Zusage „Er antwortet auf jede Nachricht“ (use-inbox-composer.ts:44) gilt damit nur im Chat, nicht für dessen erste Nachricht. Abschwächung: Vorgabe im Dialog ist „Frage“ mit Antwort, und der Dialog sagt ehrlich „Startet keinen Agenten“. Darum P2. Eigener Fehler in die andere Richtung als A4, aber zusammen zu lösen.

**Vorschlag:** Mit W2 zusammen im Hauptprozess lösen: Jede belegte Nachricht des Menschen an agent:assistant zählt, gleich aus welchem Dialog sie kommt.

## AGENT-6. P2 · Mit offenem Worktree-Fenster liest der Agent die Ansicht des falschen Fensters

**Stelle:** src/main/agents/runtime.ts:251 (environment)

**Befund:** Ein Worktree teilt die Chats mit dem Hauptordner (Port agent-chats.ts). environment() nimmt den Hauptordner, wenn er offen ist, sonst die zuerst geöffnete Umgebung, nie die, aus der die Nachricht kam. Sind Hauptordner und Worktree offen und schreibt der Mensch im Worktree-Fenster, ruft das Mini-Brain view.show mit dem Hauptordner. windowFor (src/main/view/views.ts) sucht nur dort und liefert das andere Fenster. Diese Ansicht steht als „Was der Nutzer gerade sieht“ im Prompt oder in der Antwort, und auch der Gedanke läuft im Hauptordner. Kein Test hat zwei offene Umgebungen an einem Stamm.

**Gegenprüfung** (nachgestellt): Eigene Probe mit zwei Umgebungen an einem Stamm: Worktree zuerst geöffnet, dann der Hauptordner. view.show geht an /projects/demo, und auch der Gedanke läuft mit cwd /projects/demo. windowFor in views.ts sucht nur Fenster genau dieser Umgebung. Der Kommentar an environment() beschreibt die Wahl, aber weder Ticket noch Plan tragen, dass der Nutzer die Ansicht eines anderen Fensters bekommt.

**Vorschlag:** Die Umgebung des schreibenden Fensters mit der Nachricht festhalten oder unter den offenen Umgebungen des Stamms die mit dem zuletzt fokussierten Fenster nehmen. Dazu ein Test mit zwei Umgebungen.

## AGENT-7. P2 · Nach dem Schließen der Umgebung startet eine vorgemerkte Nachricht einen neuen Gedanken, ohne Token

**Stelle:** src/main/agents/runtime.ts:153 (take) und :185 (think)

**Befund:** Probe mit agentBench: m1 und m2 geschrieben, ein Turn läuft. Umgebung geschlossen, Turn 1 beendet: „Turns nach Schliessen 2“. Der Kopfkommentar sagt nur, dass ein laufender Gedanke zu Ende geht. Für den neuen Turn findet tokenOfAgent keine offene Umgebung mehr (innermostEnvironment), also läuft er ohne MINIMAP_AGENT_TOKEN, anders als Kriterium 4. Der Nutzer hat den Ordner geschlossen und zahlt trotzdem einen neuen Lauf. M11 meint die offene Umgebung im Tray, nicht die geschlossene.

**Gegenprüfung** (nachgestellt): Probe wiederholt: m1 läuft, m2 vorgemerkt, Umgebung geschlossen, m1 endet, danach zwei Turns. take() und think() prüfen environments nicht. Ohne offene Umgebung liefert tokenOfAgent nach seinem Vertrag kein Token, also läuft der neue Turn ohne MINIMAP_AGENT_TOKEN. Der Token-Teil ist gelesen, nicht nachgestellt.

**Vorschlag:** Vor think prüfen, ob message.environment noch offen ist. Sonst die Wirkung beschlossen lassen und beim nächsten Öffnen nachholen, wie recover() es für planned schon tut.

## AGENT-8. P2 · Die Sessions des Agenten sind nicht durchgehend verborgen

**Stelle:** src/main/agents/runtime.ts:287 (sessions) und :370 (ownSessions); src/shared/agents/world.ts:201

**Befund:** Probe: Nach einem Neustart ohne offene Umgebung gibt ownSessions() [] zurück, erst nach dem Lesen des Journals die Session. Nach einem unterbrochenen Gedanken bleibt es bei [], weil applyThoughtEnd chat.session löscht. Folgen: Die Startseite zählt die Session über pluginSessions mit. Ist die Inbox aus oder gibt es ein Profil „assistant“, entsteht keine Instanz: Die Session steht dann als gewöhnliche in der Liste und lässt sich fortsetzen. Wird die Inbox danach eingeschaltet, setzt der Agent dieselbe Session mit claude -p fort; ownership.reserve kennt kein angehängtes Terminal. Der Kommentar an ownSessions verspricht: „damit niemand sonst in sie schreibt“. Die Inbox löst denselben Fall mit idle.ownSessions aus den Journalen (sessions.ts: „auch aus früheren Läufen“). Die Kette bis zum zweiten Schreiber ist gelesen, nicht nachgestellt.

**Gegenprüfung** (nachgestellt): Der Kern stimmt. Nach einem Neustart ohne offene Umgebung ist ownSessions() leer, nach einem unterbrochenen Gedanken bleibt es leer. Die Liste zeigt solche Sessions, anders als bei der Inbox mit idle.ownSessions. Widerlegt ist die Kette zum zweiten Schreiber: Terminals und Agent teilen dieselbe Ownership-Instanz (provider-registry.ts:241, terminals.ts:104), und ein angehängtes Terminal hält dort über writers.enter eine Reservierung, bis writersOf leer ist. reserve() des Agenten scheitert dann mit session-busy. Eine unterbrochene Session setzt der Agent ohnehin nicht fort. Es bleibt bei Sichtbarkeit und Fortsetzbarkeit durch den Nutzer, also P2, kein P0.

**Vorschlag:** Alle je benutzten Session-Kennungen des Agenten je Rechner merken und ohne offene Umgebung liefern, auch beendete und unterbrochene.

## AGENT-9. P2 · Die Budgets des Gedanken-Prompts passen zusammen nicht in die Grenze des Turns

**Stelle:** src/shared/prompts/agent-thought.ts:23

**Befund:** Ansicht 8 KiB, Verlauf 16 KiB und Nachricht 48 KiB ergeben 72 KiB ohne Rahmen. composeTurnPrompt lehnt über TURN_LIMIT_BYTES (64 KiB) ab. Probe: Nachricht mit 50.000 Zeichen und Verlauf mit 20.000 Zeichen in einer neuen Session ergibt 66.114 Bytes und { reason: 'too-large' }. Der Chat bekommt dann „Kein Ergebnis: …“ statt einer Antwort, obwohl der Kopfkommentar das Kürzen je Abschnitt zusagt. Es trifft nur lange Nachrichten in einer neu begonnenen Session.

**Gegenprüfung** (nachgestellt): Probe wiederholt: Nachricht mit 50.000 und Verlauf mit 20.000 Zeichen ergeben 66.114 Bytes, composeTurnPrompt antwortet too-large. Die Budgets 8 + 16 + 48 KiB liegen zusammen über 64 KiB. Es trifft nur sehr lange Nachrichten in einer neu begonnenen Session.

**Vorschlag:** Ein gemeinsames Budget unter TURN_LIMIT_BYTES: erst die Nachricht, dann Ansicht und Verlauf aus dem Rest. Test an der Grenze über composeTurnPrompt.

## AGENT-10. P2 · Neuer fachlicher Eintrag im Fenstervertrag ohne Operation und ohne Vormerkung (Abweichung 1, A2)

**Stelle:** src/shared/contract/minimap-agents.ts:74; src/shared/contract/index.ts:109

**Befund:** minimap-agents.list und minimap-agents.changed sind fachlich (Agenten, Status, „Warum?“). Sie stehen weder im Katalog noch in einer Tabelle unter .scratch/architecture/research/einordnung/; die Suche nach minimapAgents und minimap-agents.list unter .scratch findet nichts. Die geschlossene Liste und ihr Test entstehen erst mit app-rahmen/132, dessen Blocker keinen Bereich der Agenten nennen. Heute bricht nichts; der Eintrag fällt erst dort auf.

**Gegenprüfung** (am Code, nicht nachgestellt): minimap-agents.list steht im Fenstervertrag, aber nicht im Katalog und in keiner Tabelle unter einordnung/. Die Suche nach minimap-agents trifft dort nichts. Das ist wörtlich Abweichung 1 in r-belege-je-meilenstein.md, und die Blocker von app-rahmen/132 nennen keinen Bereich der Agenten. A2 ist erst an M4 zu belegen, und die Liste gibt es noch nicht: heute kein Verstoß mit Wirkung, darum P2. Eine Zeile in der Einordnung mit dem auflösenden Ticket genügt.

**Vorschlag:** Den Eintrag in der Einordnung ergänzen, als lesende Operation oder mit dem Ticket, das ihn umhängt (etwa 75 oder 78), und app-rahmen/132 darauf verweisen.

## AGENT-11. P2 · Ein einzelner Schreibfehler am Journal legt den Agenten bis zum Neustart der App still und verwirft eine bezahlte Antwort

**Stelle:** src/main/agents/runtime.ts:129-140 (record) und 251-268 (start)

**Befund:** `broken` wird nie zurückgesetzt. Nachstellung: `update` liefert genau einmal `{reason:'busy'}`, während der Gedanke endet.
D journal-unavailable, replies 0, turns 1
nach Neustart: „Kein Ergebnis: Durch Neustart unterbrochen.“
Die fertige Antwort ist weg, eine zweite Nachricht bleibt liegen. Unter Windows genügt dafür ein Virenscanner oder Indexdienst, der die Datei kurz hält. Dasselbe gilt, wenn `journalName` beim Öffnen einmal scheitert: `journalNames` erlaubt danach einen neuen Versuch, `start` macht aber keinen.

**Gegenprüfung** (nachgestellt): Probe wiederholt: Einmal { reason: 'busy' } beim Ende des Gedankens ergibt journal-unavailable, keine Antwort, und m2 bleibt liegen. Nach dem Neustart kommt „Durch Neustart unterbrochen“. broken wird nirgends zurückgesetzt, auch nicht nach gescheitertem journalName. Das Anhalten ohne Beleg ist gewollt, die Endgültigkeit bei einem vorübergehenden Grund nicht. Seltener Auslöser, Neustart heilt: P2.

**Vorschlag:** Vorübergehende Gründe beim nächsten Ereignis erneut versuchen, das Ergebnis des Gedankens solange im Speicher halten. Nur ein unlesbares Journal bleibt endgültig.

## AGENT-12. P2 · Ein gescheitertes Lesen des Geheimnisses überschreibt es und verwirft damit alle Journale

**Stelle:** src/main/app/minimap-agents-parts.ts:78-83; src/main/adapters/mcp-http/token-file.ts:15-17

**Befund:** `McpTokenFile.read` gibt bei jedem Fehler (EACCES, EBUSY, EMFILE) `undefined`, genauso wie bei „fehlt“. `load()` schreibt dann sofort ein neues Geheimnis. Nachstellung mit einem einmal scheiternden Lesen: „Geheimnis nach einem gescheiterten Lesen ersetzt: true, Name anders: true“. Alle Journale aller Projekte heißen danach anders. Begonnene Gedanken gelten nicht mehr als unterbrochen, sondern laufen noch einmal (gegen Kriterium 5), und die Sessions der Chats fehlen in `ownSessions`. Auch eine beschädigte Datei wird ungeprüft genommen: Der Inhalt „x“ ergab einen gültigen Namen, damit wäre der Name zu erraten. Rechte (0600) und atomares Schreiben sind in Ordnung.

**Gegenprüfung** (nachgestellt): Probe wiederholt: Ein einmal scheiterndes Lesen ersetzt das Geheimnis, und die Journalnamen ändern sich. Der Inhalt „x“ wird als Geheimnis genommen. nodeMcpTokenFile.read macht aus jedem Fehler undefined, und load() schreibt dann neu. Beim Token des Endpunkts ist das harmlos, hier gehen alle Journale verloren. Bereits Beantwortetes schützt answered in agent-chats.ts; nur offene Gedanken laufen noch einmal. Selten, darum P2.

**Vorschlag:** „Fehlt“ und „nicht lesbar“ trennen, nur bei „fehlt“ anlegen. Das Format prüfen (64 Hex-Zeichen), sonst ruhen und den Grund nennen.

## AGENT-13. P2 · Beliebig viele Gedanken laufen zugleich, und alte Nachrichten lösen beim Öffnen alle auf einmal aus

**Stelle:** src/main/agents/runtime.ts:275-285; src/shared/agents/tick.ts:117-122

**Befund:** Begrenzt ist nur je Chat. Nachstellung: 30 offene Nachrichten in 30 Chats, dann Umgebung öffnen: „gleichzeitige Gedanken in 30 Chats: 30“, also 30 claude-Prozesse. Dazu kommt es etwa, wenn der Nutzer ein eigenes Profil `assistant` löscht: `open()` nimmt jede belegte Nachricht ohne Antwort an diese Adresse, gleich wie alt. Das Profil des Agenten nennt `maxConcurrentRuns: 1`, die Laufzeit liest den Wert nicht. Die Zustellung der Inbox hält sich an solche Grenzen.

**Gegenprüfung** (nachgestellt): Probe wiederholt: 30 offene Nachrichten in 30 Chats ergeben 30 gleichzeitige Gedanken. „Ein Gedanke je Chat“ ist entschieden (E41), eine Obergrenze je Agent legt der Plan nicht fest. maxConcurrentRuns: 1 im Profil des Agenten liest die Laufzeit nicht. Der Auslöser (viele offene Chats auf einmal) ist selten; wegen Kosten und Speicher lohnend, P2.

**Vorschlag:** Eine kleine Obergrenze je Agent (`maxConcurrentRuns`), der Rest wartet.

## AGENT-14. P2 · Das bekannte Limit des Kontos zählt nicht: Jede Nachricht startet trotzdem einen Turn

**Stelle:** src/main/app/minimap-agents-parts.ts:48 und 99-106

**Befund:** `accounts` ist als `Pick<UnattendedAccount, 'of' | 'hold'>` erklärt, `hold` ruft aber niemand. Zustellung (delivery-providers.ts:76) und Workflows (workflow-account.ts:24) fragen es vor jedem Start; der Port beschreibt es als das, was gegen einen Start spricht. Der Agent meldet bei erreichtem Limit weiter „Big-Brain verbunden“, startet je Nachricht einen CLI-Prozess und antwortet „Kein Ergebnis: Limit erreicht“. Aus dem Code gelesen.

**Gegenprüfung** (nachgestellt): Eigene Probe über composeMinimapAgents mit hold = rate-limited: hold wird nie gefragt, ein Turn startet, die Antwort lautet „Kein Ergebnis: Limit erreicht.“. accountTurns und connected() prüfen nur accountStop. Die Zustellung fragt hold vor jedem Start (delivery-providers.ts:76). Der Turn scheitert am Limit, darum nur P2.

**Vorschlag:** In `connected` `hold` fragen und den Grund weitergeben, oder `hold` aus den Quellen streichen.

## AGENT-15. P2 · `readBehavior` ist bei tiefen Bäumen etwa kubisch und wirft ab rund 1600 Ebenen

**Stelle:** src/shared/agents/model.ts:81-114

**Befund:** Verschachtelte `sequence` mit je einem Kind: Tiefe 200: 36 ms, 400: 283 ms, 800: 2336 ms (rund 30 KB JSON). 1600: „WIRFT Maximum call stack size exceeded“ statt `behavior-invalid`. `waitsAfterEvent` läuft je Sequenz mehrfach über den ganzen Unterbaum. `createInstance` ruft das vor der Prüfung der Aktivierung auf. Heute ist es nicht erreichbar, weil `definitions` nur den mitgelieferten Agenten liefert. Ab Ticket 75 blockiert ein geklonter, nicht aktivierter Baum damit den Hauptprozess. Breite Bäume sind linear (200000 Knoten: 409 ms).

**Gegenprüfung** (nachgestellt): Probe wiederholt: sequence Tiefe 200 114 ms, 400 963 ms, 800 9,4 s (Maschine unter Last), ab 1600 „Maximum call stack size exceeded“ statt behavior-invalid. createInstance und adopt rufen readBehavior vor der Aktivierung. Heute nicht erreichbar, weil definitions nur den mitgelieferten Agenten liefert; Ticket 75 nennt keine Grenze für Tiefe oder Größe. Darum höchstens P2, auch als Kriterium in 75 lösbar.

**Vorschlag:** Tiefe und Knotenzahl vor dem Schema begrenzen und die Ereignisprüfung in einem Durchlauf rechnen. Spätestens als Kriterium in Ticket 75.

## AGENT-N1. P2 · Eine unbeantwortete schlichte Nachricht geht verloren, wenn zwischendurch ein Projektprofil `assistant` auftaucht

**Stelle:** src/main/agent-inbox/checkpoint.ts:117-131 (`forShippedAgent`, `eligible`) und 141-155, neu mit `c154cc275`.

**Befund:** Solange das Profil da ist, lässt `eligible()` die Vormerkung fallen; danach ist die Nachricht bekannt und kommt nicht wieder. Nachgestellt: offene Nachrichten nach Senden, Profil anlegen, Profil löschen 1, 0, 0; vorher 1, 1, 1. Betroffen ist nur, was der Agent noch nicht im Journal hat. Selten; die Nachricht bleibt im Chat stehen.

**Vorschlag:** `shippedRests && !waiting.has(row.id)` (erprobt), dazu ein Test mit dieser Folge. Zusammen mit AGENT-2 umsetzen.

## Antworten der Umbau-Sitzung (25. Dezember 2026)

1. Kriterium 2: Der Haken bleibt offen, bis Ticket 77 gebaut ist; bis dahin „nicht belegt“.
2. Pausieren und Notstopp der Inbox gelten auch für den mitgelieferten Agenten; ein laufender Gedanke endet mit dem Notstopp (AGENT-3).
3. Die Ansicht kommt aus der Umgebung des schreibenden Fensters (AGENT-6). Wo der Gedanke arbeitet, fragt die Umbau-Sitzung den Nutzer; offen.
