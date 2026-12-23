# AI Elements Vue und vue-llm im Abgleich mit Minimap

Recherche und Architekturabgleich · 20. Dezember 2026 · Untersuchter Stand: Minimap `feature/agent-driven-interactions` bei `bddb69c2f`, [ai-elements-vue `ef59537`](https://github.com/vuepont/ai-elements-vue/tree/ef595379fb6678c36dec9a453e8e3302a295a52b), [vue-llm `960e8dd`](https://github.com/dadashi44/vue-llm/tree/960e8dd56c17a4d6bee3a66437b70e063bd52631)

**Empfehlung: keine der beiden Bibliotheken als Abhängigkeit übernehmen, drei Muster nachbauen.** Beide Bibliotheken setzen auf Tailwind und shadcn-vue, legen Datenmodell und Transport in die Oberfläche und haben englische Texte fest im Code. Das widerspricht unserem Designsystem, dem Katalog ([ADR 0005](../../../docs/adr/0005-eigener-katalog-statt-vue-i18n.md)) und dem Anbietervertrag im Hauptprozess ([ADR 0019](../../../docs/adr/0019-ein-vertrag-fuer-agent-provider.md)). Bei Verlauf, Folgen ans Ende, Werkzeugzuständen, Freigaben und dem Register der Bausteine ist Minimap schon weiter. Lohnend sind drei Muster:

1. Markdown blockweise schon während des Streamens darstellen.
2. Eine Spur der Überlegung des Modells ruhig und eingeklappt zeigen. Darüber entscheidet das Produkt, nicht die Technik.
3. Ein eigenes Teilemodell je Antwort statt der Zwischenschicht aus TanStack AI. Dazu gehört eine Lücke zwischen Doku und Code, die man beheben sollte (siehe [Abgleich](#ein-befund-zu-tanstack-ai)).

## Bibliotheken im Überblick

### AI Elements Vue (`vuepont/ai-elements-vue`)

| | |
|---|---|
| Was | Vue-Port von Vercels AI Elements: gestylte Chat- und Agentenbausteine auf shadcn-vue |
| Verteilung | Kopieren statt Paket: `npx ai-elements-vue@latest` oder der shadcn-vue-CLI mit der Registry `registry.ai-elements-vue.com`. Die Dateien landen unter `components/ai-elements/` im eigenen Projekt. |
| Voraussetzungen | Vue 3, **Tailwind CSS 4**, shadcn-vue (`reka-ui`, `class-variance-authority`, `tailwind-merge`) und das Vercel **AI SDK** (`ai` ^6). Die Doku empfiehlt dazu einen Schlüssel für das Vercel AI Gateway. |
| Weitere Laufzeit-Abhängigkeiten | `vue-stream-markdown`, `vue-stick-to-bottom`, `@vueuse/core`, `motion-v`, `shiki`, `katex`, `@vue-flow/*`, `@rive-app/webgl2`, `media-chrome`, `tokenlens`, `nanoid` ([packages/elements/package.json](https://github.com/vuepont/ai-elements-vue/blob/ef595379fb6678c36dec9a453e8e3302a295a52b/packages/elements/package.json)) |
| Lizenz | Die `LICENSE` im Repo und in `packages/cli` ist **Apache-2.0** (Copyright cwandev). GitHub erkennt sie nicht (`NOASSERTION`), und das npm-Paket `ai-elements-vue` (der CLI) meldet `MIT`. Wer Code kopiert, sollte von Apache-2.0 ausgehen, also Lizenz- und Copyright-Hinweis mitführen. Mit unserem MIT ist das vereinbar, kostet aber Pflege. |
| Stand | etwa 1.200 Sterne, Release v1.5.2 vom 28. Juli 2026, letzter Push 11. Oktober 2026, 10 offene Issues, nicht archiviert |
| Bausteine | 46 Ordner, u. a. `conversation`, `message` (mit Branches, Toolbar, Actions), `prompt-input`, `reasoning`, `chain-of-thought`, `tool`, `confirmation`, `artifact`, `code-block`, `sources`, `inline-citation`, `suggestion`, `plan`, `task`, `queue`, `checkpoint`, `context`, `shimmer`, `loader`, `web-preview`, `terminal`, `test-results`, `stack-trace`, `commit`, `file-tree`, `canvas`/`node`/`edge`, `model-selector`, `speech-input`, `persona` |

Zur Architektur:

- **Zusammengesetzte Bausteine:** Es gibt viele kleine Teilkomponenten, etwa `Tool` → `ToolHeader`, `ToolContent`, `ToolInput`, `ToolOutput`. Ein Elternteil verteilt seinen Zustand per `provide`/`inject` an sie (`message/context.ts`, `reasoning/Reasoning.vue`).
- **Datenmodell:** Die Bausteine übernehmen die Typen des AI SDK direkt als Props. `ToolHeader.vue:2,10-15` erwartet etwa `ToolUIPart['type']` und `ToolUIPart['state']` mit sieben Zuständen von `input-streaming` bis `output-denied`.
- **Streaming:**
  - `MessageResponse.vue:5,37` rendert über `vue-stream-markdown`. Dessen Parser vervollständigt halbe Markdown-Syntax vorläufig.
  - `Conversation.vue:33-36` folgt dem Ende per `vue-stick-to-bottom`.
  - `Reasoning.vue:48-73` klappt beim Streamen auf und nach einer Sekunde von selbst wieder zu.
- **Barrierefreiheit:**
  - `Conversation.vue:36` setzt `role="log"` auf den ganzen Verlauf. Damit kann ein Screenreader jedes neue Fragment ansagen.
  - Der Knopf zum Ende hat ein `aria-label`.
- **i18n:** Es gibt keine. Die Texte sind englisch fest im Code, etwa `ToolStatusBadge.vue:21-27` („Pending“, „Error“), `ReasoningTrigger.vue:41-50` („Thinking...“), `ConversationScrollButton.vue:29` und `Conversation.vue:21`.
- **Farben:** Zustände tragen Tailwind-Farben (`ToolStatusBadge.vue:50` u. a. `text-yellow-600`).

### vue-llm (`dadashi44/vue-llm`)

| | |
|---|---|
| Was | Laut Eigenbeschreibung „The missing AI SDK for Vue“: Composables, Anbieter, Server-Helfer und eine Chat-Oberfläche |
| Verteilung | npm-Paket `vue-llm` (Composables, `MessageParts`, `StreamMarkdown`). Die Chat-Oberfläche kommt per shadcn-vue-CLI aus `vue-llm.js.org/r/chat.json` nach `components/ui/chat/` und braucht dort Tailwind und `lib/utils.ts`. |
| Abhängigkeiten | Zur Laufzeit nur Vue. Optional als Peers `@nuxt/kit`, `@mlc-ai/web-llm` und `@vue/devtools-api`. Unterstützt Vue 2.7 und 3. |
| Lizenz | MIT |
| Stand | Repo angelegt am 24. Oktober 2026, 8 Sterne, im Wesentlichen eine Person (177 von 185 Commits). v1.8.0 bis v1.11.0 erschienen am 23. und 24. November 2026, seitdem kein Push mehr. |
| Inhalt | `useChat`, `useCompletion`, `useObject`, `usePrompt`, `usePromptInput`, `useAutoScroll`; Anbieter für OpenAI, Anthropic, Gemini und Ollama, WebLLM und SSE; `createLLMHandler` als Server-Proxy; ein MCP-Client mit OAuth/PKCE; Speicher (localStorage), Retry-Middleware, DevTools-Tab, Nuxt-Modul |

Zur Architektur:

- **Kopflos plus gestylt:** Die Composables sind kopflos, die Registry-Komponenten gestylt.
- **Datenmodell:** Eine Nachricht ist eine Liste von `parts` vom Typ `text`, `reasoning`, `tool-call`, `file`, `source` oder `data` ([src/types.ts:9-69](https://github.com/dadashi44/vue-llm/blob/960e8dd56c17a4d6bee3a66437b70e063bd52631/src/types.ts#L9-L69)).
  - Text und Überlegung tragen `state: 'streaming' | 'done'`.
  - Werkzeuge durchlaufen `streaming → pending → running → result | error` (`types.ts:46`).
  - `ChatStatus` ist `ready | submitted | streaming | error` (`types.ts:123`).
- **Generative UI:** `MessageParts.vue:9-11,71-82` wählt je `toolName` eine eigene Komponente. Teilargumente kommen aus `parsePartialJSON`, das unvollständiges JSON liest.
- **Mensch in der Schleife:** Ohne `execute` wartet ein Werkzeug, bis der Browser `addToolResult` aufruft (`use-chat.ts:51`). Ein Datenteil mit `id` ersetzt den früheren Teil mit gleichem Namen und gleicher `id`.
- **Markdown:** `core/markdown.ts:119-141` ist ein eigener Regex-Parser, dessen Ausgabe per `v-html` in die Seite geht (`StreamMarkdown.vue`).
- **Folgen ans Ende:** `use-auto-scroll.ts:20-76` hält den Verlauf unten, mit einer Schwelle von 48 px und Beobachtern für DOM-Änderungen und Größe.
- **Eingabe:** `use-prompt-input.ts:123-125` sendet mit Enter, aber nicht während einer IME-Komposition. Geprüft wird auch `keyCode === 229`.
- **i18n:** Die Doku gibt es in sechs Sprachen, die Komponenten sind englisch fest im Code (`registry/chat/ChatReasoning.vue:34`: „Thinking…“).

## Abgleich mit unserer Architektur

### Was die Bibliotheken voraussetzen und was bei uns gilt

| Voraussetzung der Bibliotheken | Bei Minimap |
|---|---|
| Tailwind 4, shadcn-vue, `cn()`-Klassen | Kein Tailwind. Eigene Tokens und Klassen unter [`src/renderer/src/styles/`](../../../src/renderer/src/styles/) (`tokens.css`, `buttons.css`, `components.css` …), gemessen an [DESIGN.md](../../../DESIGN.md) |
| Typen des AI SDK als Props (`ToolUIPart`) | Eigene Valibot-Schemas: [`native-session.ts:65-92`](../../../src/shared/sessions/native-session.ts) für die Ereignisse, [`native-values.ts:65`](../../../src/shared/sessions/native-values.ts) für die Werkzeugzustände. Bibliothekstypen bleiben im Adapter (ADR 0019). |
| Anbieter und Schlüssel im Browser (`useChat({ provider })`), optional ein Server-Proxy | Der Hauptprozess spricht die angemeldete CLI. Die Oberfläche bekommt nur geprüfte Ereignisse über den Vertrag ([ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md)). |
| Freigabe per `addToolResult` im Browser | Freigaben sind Ereignisse `requested`/`resolved` im Hauptprozess, angezeigt in [`NativeDecision.vue`](../../../src/renderer/src/components/sessions/NativeDecision.vue). Auch das Profil `full` behält die Prüfung (ADR 0019). |
| Feste englische Texte | Nur Katalog `src/shared/i18n/de|en` (ADR 0005), keine erklärenden Hinweistexte |
| Zustandsfarben gelb, blau, grün, rot; Shimmer und Pulsieren | „Farbe ist Zustand“: Bernstein heißt nur *braucht dich*, und das Statuswort steht immer daneben ([`InteractionStatus.vue:19-20`](../../../src/renderer/src/components/interactions/InteractionStatus.vue)). Keine auffällige Bewegung (DESIGN.md). |
| `role="log"` auf dem Verlauf | Der Verlauf ist eine `region` ([`NativeChat.vue:233`](../../../src/renderer/src/components/sessions/NativeChat.vue)). Fertige Beiträge werden gebündelt angesagt (`ANNOUNCE_WAIT`, [`use-native-reading.ts:21`](../../../src/renderer/src/composables/use-native-reading.ts)), nie je Fragment. |

### Wo Minimap schon weiter ist

- **Folgen ans Ende und Lesen:** [`use-follow-end.ts:10-56`](../../../src/renderer/src/composables/use-follow-end.ts) ist das gleiche Muster wie `useAutoScroll` und `vue-stick-to-bottom`. [`use-native-reading.ts`](../../../src/renderer/src/composables/use-native-reading.ts) bietet zusätzlich:
  - einen Lesepunkt je Session,
  - Anhalten bei Textauswahl und Suche,
  - eine Anzeigepause,
  - gebündelte Ansagen.
- **Composer:** [`native-composer.ts:35-44`](../../../src/renderer/src/sessions/native-composer.ts) beachtet die IME-Komposition, die Dateiauswahl nach `@` und das Halten statt Senden, getestet als reine Funktion.
- **Werkzeugzustände:** `running`, `declined`, `completed`, `failed`, `unknown`, `skipped`, `interrupted`, dazu die Herkunft (`proposal`, `provider`, `observed`) und die Erholung nach einem Fehler ([`native-timeline.ts:19-30`](../../../src/renderer/src/sessions/native-timeline.ts)). Das ist eine feinere, geschlossene Menge als die sieben Zustände des AI SDK.
- **Komponenten je Werkzeug (Generative UI):** [`QuickBlock.vue:31-58`](../../../src/renderer/src/components/interactions/QuickBlock.vue) entspricht `MessageParts` mit `components[toolName]`, ist aber strenger:
  - `satisfies Record<QuickTypeName, Component>` lässt die Typprüfung scheitern, wenn einem Kurztyp sein Baustein fehlt.
  - Jeder Inhalt wird mit Valibot geprüft und mit geschlossenen Gründen abgelehnt ([`quick/index.ts`](../../../src/shared/interactions/quick/index.ts)).
  - Custom-Seiten laufen in einem abgeschotteten Gast ([`InteractionFrame.vue`](../../../src/renderer/src/components/interactions/InteractionFrame.vue)).

  vue-llm rendert dagegen jede Werkzeugkomponente ungeprüft im eigenen Baum.
- **Gegenstücke im Katalog von AI Elements:** Für `context`, `queue`, `plan`, `checkpoint`, `web-preview`, `code-block`, `sources`/`inline-citation`, `commit` und `artifact` haben wir bereits eigene Bausteine:
  - `context` → `NativeContextMeter`
  - `queue` → `NativeQueue`
  - `plan` → `NativePlanPanel`
  - `checkpoint` → Fork und Wiederherstellen
  - `web-preview` → `NativePreview`
  - `code-block` → `NativeBlockCode`
  - `sources`/`inline-citation` → `NativeDataEvidence`
  - `commit` → `NativeGit*`
  - `artifact` → der Interaktionsrahmen

  Sie sind an Katalog und Designsystem gebunden.
- **Markdown:** markdown-it mit Plugins, `inertHtml` und dem Profil `chat` ([`NativeTranscript.vue:42-48`](../../../src/renderer/src/components/sessions/NativeTranscript.vue)). Das ist robuster als der Regex-Parser von vue-llm mit `v-html`.

### Wo die Bibliotheken etwas zeigen, das uns fehlt

1. **Markdown schon beim Streamen.** Bei uns bleibt die laufende Antwort Klartext, bis der Lauf fertig ist ([`NativeTranscript.vue:50-67`](../../../src/renderer/src/components/sessions/NativeTranscript.vue), eingeführt in native-agent-sessions/06 aus Leistungsgründen). Lange Antworten mit Listen, Tabellen und Codeblöcken sind so erst am Ende lesbar. AI Elements löst das mit `vue-stream-markdown`.
2. **Überlegung des Modells.** Die Adapter verwerfen die Überlegung bisher:
   - Claude: `thinking`/`redacted_thinking` in [`claude-native/messages.ts:55-57`](../../../src/main/adapters/claude-native/messages.ts)
   - Codex: `item/reasoning/*` in [`codex/turn.ts:125-128`](../../../src/main/adapters/codex/turn.ts)

   `NativeEvent` hat keine eigene Art dafür. Eine Entscheidung dazu fand sich weder in den Tickets noch in den Specs. Beide Bibliotheken zeigen die Überlegung als einklappbaren Teil mit Dauer.
3. **Ein Teilemodell je Antwort.** Eine Nachricht als Liste getypter Teile, je mit `state: streaming | done`, gibt einen klaren Zustand pro Teil. Bei uns gibt es dagegen zwei Quellen, siehe den nächsten Abschnitt.

### Ein Befund zu TanStack AI

[`use-native-stream.ts:45-56`](../../../src/renderer/src/composables/use-native-stream.ts) ist die einzige Stelle, die `@tanstack/ai` und `@tanstack/ai-vue` importiert. `useChat` hängt dort nur Textfragmente an und reicht `error` weiter. Alles andere hält unsere eigene Zeitleiste (`rows`, `createTimeline`): Werkzeuge, Blöcke, Freigaben und Läufe. Dazu kommt eine Lücke zwischen Doku und Code:

- [`docs/architecture.md:168`](../../../docs/architecture.md) und `eslint.config.js:93-103` nennen einen Adapter `src/main/adapters/tanstack-ai/`.
- Diesen Ordner gibt es im untersuchten Stand nicht.

Ticket native-agent-sessions/06 hat TanStack bewusst als Client der Anzeige gewählt. ADR 0019 hat TanStack für die Anbieterseite aber verworfen. Würden wir AI Elements oder vue-llm übernehmen, käme eine zweite oder dritte Schicht für den Chatzustand dazu, jeweils mit eigenem Typmodell.

## Empfehlungen

(a) = Abhängigkeit übernehmen, (b) = Muster nachbauen, (c) = ablehnen. Der Nutzen ist für Minimap bewertet, der Aufwand grob geschätzt (S, M, L).

| # | Muster | Quelle | Unsere Stelle | Urteil | Nutzen | Aufwand |
|---|---|---|---|---|---|---|
| 1 | **Markdown blockweise beim Streamen:** abgeschlossene Blöcke sofort mit markdown-it und `inertHtml` darstellen, nur den offenen letzten Block als Klartext lassen; den Präfix der fertigen Blöcke zwischenspeichern | ai-elements `message/MessageResponse.vue:5,37` (`vue-stream-markdown`) | `NativeTranscript.vue:50-67` | (b) | hoch: lange Antworten sind beim Lesen schon gegliedert | M |
| 2 | **Überlegung als ruhige, eingeklappte Zeile** mit Statuswort und Dauer, ohne Shimmer und ohne selbsttätiges Auf- und Zuklappen; neue Ereignisart in `native-session.ts` und Texte im Katalog | ai-elements `reasoning/Reasoning.vue:48-73`, `ReasoningTrigger.vue:41-50`; vue-llm `ReasoningPart` (`types.ts:23-26`) | `claude-native/messages.ts:55-57`, `codex/turn.ts:125-128`, `native-session.ts:65-92` | (b), **erst nach einer Produktentscheidung** | mittel: zeigt, woran der Agent gerade ist, wenn lange kein Text kommt | M |
| 3 | **Ein eigenes Teilemodell je Antwort** (Text mit `streaming/done` direkt in `NativeRow`) und Ausbau von `@tanstack/ai-vue` aus der Oberfläche; Doku und ESLint-Regel zum nicht vorhandenen Adapter bereinigen | vue-llm `types.ts:9-46`; AI SDK `UIMessage.parts` | `use-native-stream.ts:45-56`, `architecture.md:168`, `eslint.config.js:93-103` | (b) als ADR-Entscheidung; die Doku-Lücke sofort beheben | mittel: eine Wahrheit statt zwei, eine Abhängigkeit weniger | M (Doku: S) |
| 4 | Eine einzige Logik für das Folgen ans Ende, auch für die laufende Werkzeugausgabe | vue-llm `use-auto-scroll.ts:20-76` | `NativeToolOutput.vue:8-17` hat eine eigene Variante neben `use-follow-end.ts` | (b), klein | gering bis mittel: gleiches Verhalten überall | S |
| 5 | IME-Schutz zusätzlich über `keyCode === 229` | vue-llm `use-prompt-input.ts:125` | `native-composer.ts:40` | (b), optional | gering: in Chromium ist `isComposing` meist verlässlich, Safari-Fälle betreffen uns nicht | S |
| 6 | Backspace im leeren Feld entfernt den letzten Anhang | ai-elements `prompt-input/PromptInputTextarea.vue:36-42` | `NativeComposer.vue` (kein Gegenstück) | (c), höchstens mit Ansage | gering; ein stilles Entfernen schadet der Barrierefreiheit | S |
| 7 | Werkzeugargumente beim Streamen teilweise anzeigen (`parsePartialJSON`, Zustand `input-streaming`) | vue-llm `core/partial-json.ts:6`, `MessageParts.vue:71` | Interaktionen kommen als ganzer MCP-Aufruf an; Werkzeugereignisse ohne Teilargumente | (c) | gering: Eine Seite entsteht erst nach der Prüfung des Ganzen; Halbfertiges zu zeigen widerspricht der Prüfung durch Valibot | – |
| 8 | Message-Branches (Varianten derselben Antwort blättern) und `regenerate` | ai-elements `message/MessageBranch.vue:21-56`; vue-llm `regenerate()` | Fork als neue Session (`NativeFork.vue`), Prompt wiederherstellen (`NativeMessage.vue`) | (c) | Die CLI-Sessions kennen keine Antwortvarianten; ein Fork ist ehrlicher | – |
| 9 | Zusammengesetzte Bausteine mit `provide`/`inject` (`Tool` → `ToolHeader` …) | ai-elements `message/context.ts`, `reasoning/Reasoning.vue` | flache Komponenten, Logik in reinen Modulen (`src/renderer/src/sessions/`) | (c) | Das Muster dient Bibliotheksnutzern; bei uns verschiebt es Logik aus testbaren reinen Modulen in den Komponentenbaum | – |
| 10 | `role="log"` auf dem ganzen Verlauf | ai-elements `conversation/Conversation.vue:36` | `NativeChat.vue:233` mit gebündelter Ansage | (c) | Ansagen je Fragment wären laut und widersprechen „ruhig statt aufdringlich“ | – |
| 11 | Vorschlagschips (`suggestion`), Shimmer, Loader, Persona | ai-elements `suggestion/`, `shimmer/`, `persona/` | – | (c) | gegen die Regeln aus DESIGN.md (keine auffällige Bewegung) und gegen die Regel ohne erklärende Hinweistexte | – |
| 12 | AI Elements Vue als Abhängigkeit oder per Copy-in | – | `package.json` (kein Tailwind, kein shadcn-vue) | (c) | Tailwind 4, shadcn-vue, AI SDK und Vercel-Gateway passen nicht; Apache-2.0-Hinweise beim Kopieren; keine i18n | – |
| 13 | vue-llm als Abhängigkeit | – | `use-native-stream.ts` | (c) | Anbieter und Schlüssel im Browser widersprechen ADR 0015, 0019 und 0024; das Projekt ist jung und hat nur eine Person | – |
| 14 | Datenteile mit `id` ersetzen frühere Teile (Fortschritt, Live-Werte) | vue-llm `types.ts:65-69` | Blöcke mit neuer Fassung (`native-block-timeline.ts`, `use-native-stream.ts:76-81`) | bereits vorhanden | – | – |

### Hinweise zu den drei wichtigsten Empfehlungen

**1 · Markdown beim Streamen.** Die Arbeit gehört in ein reines Modul unter `src/renderer/src/sessions/`, ohne DOM, getestet als `*.node.test.ts`. Die Kanten eines Blocks liest das Modul aus den markdown-it-Tokens, nicht per Regex. Fertige Blöcke werden nur einmal gerendert. Zu erhalten sind:

- `inertHtml` und das Profil `chat`,
- `data-find-text` für die Suche,
- der Lesepunkt (`placeOf` misst Zeilen, ein wachsender Block darf ihn nicht verschieben),
- die gebündelte Ansage (erst der fertige Beitrag wird angesagt).

`vue-stream-markdown` übernehmen wir nicht. Es brächte einen zweiten Markdown-Parser neben markdown-it und unseren Erweiterungen (Mathe, Diagramme, Fußnoten).

**2 · Überlegung zeigen.** Zuerst ist eine Produktfrage zu klären: Soll Minimap die Überlegung zeigen, nur ihre Dauer oder nichts? Danach:

- eine Ereignisart `reasoning` mit Schema in `native-session.ts`,
- Abbildung in den Adaptern für Claude, Codex und Gemini (Gemini hat `thinking` in `gemini-provider/transcript.ts`),
- ein Statuswort aus dem Katalog, standardmäßig eingeklappt, ohne Animation.

`redacted_thinking` darf nur als Dauer oder Wort erscheinen. Offen sind die Größe des Journals und der Datenschutz (Überlegungen enthalten oft Dateiinhalte).

**3 · Eigenes Teilemodell.** Kurzfristig gehört der nicht vorhandene Adapter `tanstack-ai/` aus `architecture.md` und `eslint.config.js` gestrichen, oder sein geplanter Ort erklärt. Mittelfristig zeigt ein ADR, ob `useChat` noch etwas leistet, das die eigene Zeitleiste nicht kann. Falls nicht, tragen `NativeRow` ihren Text samt `streaming | done`, und `texts` entfällt als zweite Quelle. Das betrifft Wiederöffnen (`reset`), Suche, Fork und Mail (`mailTranscript`). Dafür ist E2E über `--affected` hinaus nötig.

## Risiken

- **Streaming-Markdown:** Beim Streamen kann das Layout springen, und Codeblöcke können umbrechen, wenn sich die Grenze eines Blocks verschiebt. Wiederholtes Parsen kostet Leistung bei langen Antworten. Unsauberes Zwischenspeichern kann die Suche brechen und `inertHtml` umgehen.
- **Überlegung:** Mehr Rauschen im Verlauf, was der Regel „Antwort vor Telemetrie“ aus chat-patterns.md widerspricht. Mehr Daten im Journal. Die Anbieter verhalten sich verschieden (Claude zeigt die Überlegung teils nur geschwärzt, Codex nur als Zusammenfassung).
- **Ausbau von TanStack:** Regressionen beim Wiederverbinden und bei `MESSAGES_SNAPSHOT`. Das Ticket native-agent-sessions/06 hat TanStack bewusst gewählt, eine Abkehr braucht also eine begründete Entscheidung.
- **Fremdbibliotheken allgemein:**
  - AI Elements Vue wird seit Juli 2026 nicht mehr veröffentlicht und folgt dem Vercel-Original mit Verzögerung.
  - vue-llm ist ein Projekt einer Person mit wenigen Wochen Geschichte.
  - Die Lizenz von AI Elements Vue ist widersprüchlich angegeben (Apache-2.0 im Repo, MIT bei npm).
  - Wer Code kopiert, übernimmt Tailwind-Klassen, die bei uns nicht gelten, und muss ihn vollständig umschreiben.
- **Grenzen der Erweiterungen:** Das SDK der Interaktionen darf nur `src/shared` und Valibot erreichen (`tests/lint/interaktionen-eigenstaendig.test.ts`). Teiltypen aus fremden Paketen dürfen dort nicht hinein.

## Quellen

- AI Elements Vue: [Startseite](https://www.ai-elements-vue.com/), [Einführung](https://www.ai-elements-vue.com/overview/introduction), [Repository](https://github.com/vuepont/ai-elements-vue), [LICENSE](https://github.com/vuepont/ai-elements-vue/blob/ef595379fb6678c36dec9a453e8e3302a295a52b/LICENSE), [Bausteine](https://github.com/vuepont/ai-elements-vue/tree/ef595379fb6678c36dec9a453e8e3302a295a52b/packages/elements/src), [Releases](https://github.com/vuepont/ai-elements-vue/releases)
- vue-llm: [Startseite](https://vue-llm.js.org/), [useChat](https://vue-llm.js.org/guide/use-chat), [Generative UI](https://vue-llm.js.org/guide/generative-ui), [Chat UI](https://vue-llm.js.org/guide/chat-ui), [API](https://vue-llm.js.org/api/), [Repository](https://github.com/dadashi44/vue-llm), [src/types.ts](https://github.com/dadashi44/vue-llm/blob/960e8dd56c17a4d6bee3a66437b70e063bd52631/src/types.ts), [npm](https://www.npmjs.com/package/vue-llm)
- Abhängigkeiten: [vue-stream-markdown](https://github.com/jinghaihan/vue-stream-markdown) (MIT, v2.2.0), [vue-stick-to-bottom](https://www.npmjs.com/package/vue-stick-to-bottom) (MIT, v1.0.1)
- Minimap: [docs/architecture.md](../../../docs/architecture.md), [DESIGN.md](../../../DESIGN.md), [PRODUCT.md](../../../PRODUCT.md), [ADR 0005](../../../docs/adr/0005-eigener-katalog-statt-vue-i18n.md), [ADR 0015](../../../docs/adr/0015-hauptprozess-als-duenne-schicht.md), [ADR 0019](../../../docs/adr/0019-ein-vertrag-fuer-agent-provider.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md), [Chat-Muster](../../../.scratch/native-agent-sessions/chat-patterns.md)
