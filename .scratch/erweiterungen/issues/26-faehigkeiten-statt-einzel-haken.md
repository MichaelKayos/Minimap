---
stage: verify
---
# 26: Fähigkeiten statt Einzel-Haken

**What to build:** Der Kern erklärt *Fähigkeiten*: Dienste mit fester Schnittstelle, die er nutzt, wenn eine Erweiterung sie anbietet. Erweiterungen melden sich als Anbieter an. Dieses Ticket baut den Mechanismus und drei Fähigkeiten. Sie ersetzen Haken, die nach Maß einer Erweiterung gebaut sind: `agentDelivery`, `agentProfiles` und `worktreeView` mit der Regel „die erste gewinnt“. Die Hinweise an Tickets (`ticketHints`) bekommen statt der fest verdrahteten Prop `ticket.worktree` eine allgemeine Beschreibung des Tickets. Die vierte Fähigkeit `review-threads` (heute `reviewInbox`) baut [27](27-pruef-domaene-des-workflows-von-der-inbox-loesen.md). Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 4).

**Type:** task

**Blocked by:** 19

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q1, Q8, Q11, Q13, Q22), [Architektur](../specs/architektur.md) §3 und §5, Ticket [18](18-behaelter-fuer-ribbon-und-seitenleiste.md) (Entscheidung 2: „Der Kern nutzt einen Dienst einer Erweiterung nur über einen Beitrag“), `src/main/ipc/plugins/contributions.ts`, `src/renderer/src/plugins/define.ts`, `src/renderer/src/frame/plugin-slots.ts`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. Befund am Code, Haken für genau eine Erweiterung:
   - `agentDelivery` (`src/main/ipc/plugins/contributions.ts:48`, „die erste, die eine bietet“, Zeile 139-143) und `reviewInbox` (Zeile 50 und 145), beide nur für die Inbox.
   - `agentProfiles` (`src/renderer/src/plugins/define.ts:78`) und `worktreeView` (Zeile 99), beide „die erste gewinnt“ (`mergeSlots`, `src/renderer/src/frame/plugin-slots.ts:65` und `69`).
   - `ticketHints` (`define.ts:93`) bekommt `ticket` mit `{ worktree?: string }`. `TicketCopyPreview.vue` übergibt fest `{ worktree: shownWorktree }`, `TicketWorktreeHint.vue:9` liest genau das.
   - Agenten-Vorgaben außerhalb des Workflows: Der Dialog „Neue Session“ und das native Team lesen `DefaultAgent`/`defaultAgents` aus der Inbox (`src/shared/agent-inbox/profile-presets.ts:15-16`). Importiert wird das in `src/renderer/src/components/dialogs/NewAgentOptions.vue:3`, `components/sessions/DefaultAgentChoice.vue:2` und `composables/use-native-team.ts:11`. Das ist Auswahl von Agenten, keine Prüfung, gehört also zu `agent-directory` hier und nicht zu 27.
   Die übrigen Beiträge sind schon allgemein, weil sie sich addieren: `running`, `closing`, `keepsAlive`, `ownSessions`, `environmentOpened`, `tray`, `followers`, `searchSources`, `statusItems`, `dialogs`. Sie bleiben Beiträge.
2. Verhältnis zu Q22: `uses`/`provides` verbinden Erweiterungen untereinander; der Dienst heißt wie die Erweiterung, die ihn bietet (`src/shared/plugins/define.ts:139-144`). Eine Fähigkeit dagegen gehört dem Kern. Er legt Name, Schnittstelle und Regel fest, kennt aber keinen Anbieter. Es gibt so zwei Wege, nicht drei: Beiträge (viele, addiert) und Fähigkeiten (ein Anbieter oder viele, nach Regel der Fähigkeit). Die Umsetzung gibt die Erweiterung in ihrem Teil (`capabilities: { '<fähigkeit>': … }`).
   Wo nennt eine Erweiterung in ihren Daten, welche Fähigkeiten sie anbietet? **Entschieden (Nutzer, 2026-12-18):** (b) in einem eigenen Feld `capabilities: ['<fähigkeit>']`, in den Daten (`definePlugin`) wie im Manifest; `uses` und `provides` der Haupt-Teile bleiben, was Q22 sagt. Ein Feld mit zwei Bedeutungen je nach Seite verwirrt Autoren mehr als ein neues Feld. Verworfen: (a) Fähigkeiten in `provides`; das Manifest-Feld, das [23](23-aufraeumen-nach-dem-review.md) streicht, kommt nicht zurück.
3. Eine Fähigkeit hat eine Schnittstelle aus Ergebnissen statt Ausnahmen (`docs/architecture.md`). Ihre Daten haben Valibot-Schemas, damit ein Anbieter später auch im Erweiterungs-Host laufen kann (Q12).
4. Wie heißen die Fähigkeiten, und wie sind sie geschnitten? **Entschieden (Nutzer, 2026-12-18):** wie vorgeschlagen:
   - `message-delivery` (Haupt): eine Nachricht des Workflows an einen Menschen zustellen; heute `agentDelivery`.
   - `agent-directory` (Renderer): die Agenten, die ein Workflow als Schritt und „Neue Session“ als Vorgabe wählt; heute `agentProfiles` und `defaultAgents`.
   - `worktree-view` (Renderer): Kopf und Teil unter dem Raster in der Ansicht eines Worktrees; heute `worktreeView`.
   - `review-threads` (Haupt und Renderer) folgt in 27.
   `agent-directory` bleibt, weil die Profile selbst Kern sind (`src/shared/agent-profiles/`, Howto Zeile 43) und die Fähigkeit nur ihre Auswahl liefert. Getrennt bleiben `message-delivery` und `review-threads`, weil ein Anbieter für Zustellung (etwa Slack) keine Gespräche der Prüfung halten muss. Verworfen: `agent-profiles` statt `agent-directory`; `human-conversations` für Zustellung und Gespräche zusammen.
5. Was gilt bei mehreren Anbietern einer Fähigkeit mit einem Anbieter? **Entschieden (Nutzer, 2026-12-18):** (a) der erste in der Folge der Liste gilt; die anderen stehen in der Liste der Erweiterungen mit dem Wort „steht zurück“ (_English_: standing by) aus dem Katalog. Eine Wahl in den Einstellungen (b) kommt erst, wenn es einen zweiten echten Anbieter gibt. Verworfen: (c) der zweite startet nicht.
6. Bieten Nutzer-Erweiterungen Fähigkeiten schon in diesem Ticket an? **Entschieden (Nutzer, 2026-12-18):** (b) nur die Renderer-Fähigkeiten (`agent-directory`, `worktree-view`), weil Renderer-Teile ohnehin im Fenster laufen; die Haupt-Fähigkeiten über den Erweiterungs-Host baut [35](35-haupt-faehigkeiten-ueber-den-erweiterungs-host.md). Q8 verlangt den Weg für Nutzer; die Haupt-Fähigkeiten über den MessagePort brauchen Arbeit am Host, die dieses Ticket sprengt. Verworfen: (a) alle sofort, (c) nur Kern-Erweiterungen.
7. Die Hinweise an Tickets bekommen `ticket: TicketRef` aus dem Kern: Pfad der gezeigten Datei, Bereich, Nummer, Ort (`board`, `details`, `copy`). Die Worktrees leiten ihren Namen selbst aus dem Pfad und ihrem Store ab.
8. Abgrenzung im Glossar: *Fähigkeit* (des Kerns, von Erweiterungen angeboten) ist nicht `capability_profile`, die Rechte eines Agentenprofils (`GLOSSARY.md:277`). Im Code heißt der Ordner `capabilities`; der Glossar-Eintrag nennt den Unterschied.
9. Testregel: **Entschieden (Nutzer, 2026-12-20):** Die Testregel gilt gegenüber `main`, rückwirkend auch für dieses Ticket. Testdateien, die erst in diesem Lauf entstanden sind (etwa `user-slots.node.test.ts` und `capabilities.node.test.ts` aus Runde 1), dürfen geändert werden; jede Änderung ist unter `## Comments` zeilengenau begründet. Siehe [spec.md](../spec.md), Abschnitt „Entscheidungen nach dem Review der Pläne (2026-12-18)“, Punkt 9.

## Abnahmekriterien

- [x] `src/shared/capabilities/` erklärt `message-delivery`, `agent-directory` und `worktree-view`, je eine Datei mit Name, Seite (Haupt oder Renderer), Regel (ein Anbieter oder viele) und Schnittstelle. Schemas gibt es für alles, was eine Prozessgrenze kreuzt. Prüfweg: Unit-Test `tests/unit/shared/capabilities/catalog.test.ts`; Typtest mit `@ts-expect-error`, dass eine Funktion einer Fähigkeit ohne Ergebnis mit `reason` (`{ reason }` aus geschlossener Menge) nicht übersetzt.
- [x] `MainContributions` hat kein `agentDelivery` mehr; `RendererPlugin` und `PluginSlots` haben kein `agentProfiles` und kein `worktreeView` mehr. Der Kern fragt `capabilities.get('<fähigkeit>')`. `reviewInbox` bleibt bis 27. Prüfweg: Grep nach `agentDelivery`, `agentProfiles` und `worktreeView` in `src/main/ipc/plugins/contributions.ts`, `src/renderer/src/plugins/define.ts` und `src/renderer/src/frame/plugin-slots.ts` ohne Treffer.
- [x] Kein Modul außerhalb der Inbox importiert `profile-presets` aus `agent-inbox`; Dialog „Neue Session“ und natives Team lesen Vorgaben über `agent-directory`. Prüfweg: Grep nach `agent-inbox/profile-presets` in `src/renderer/src/components/dialogs/`, `components/sessions/` und `composables/use-native-team.ts` ohne Treffer.
- [x] Inbox und Worktrees bieten ihre Fähigkeiten mit dem Feld `capabilities` (Entscheidung 2) in den Daten und der Umsetzung im Teil an. Die App verhält sich wie vorher: Zustellung, Agenten der Workflows und von „Neue Session“, Ansicht eines Worktrees. Prüfweg: `tests/unit/main/app/workflow-actors.test.ts`, `tests/unit/main/ipc/plugins/probe.test.ts` und `tests/unit/renderer/src/plugins/slots.node.test.ts` grün. In Testdateien, die es auf der Basis schon gibt, wird keine `expect(`-Zeile entfernt oder geändert; neue Fälle und Dateien liegen, wo `src/` sie spiegelt. Prüfweg dafür: `git diff <base> -U0 --diff-filter=MD -- tests/unit/main/app/workflow-actors.test.ts tests/unit/main/ipc/plugins/probe.test.ts tests/unit/renderer/src/plugins/slots.node.test.ts | grep -E '^-[^-].*\bexpect\('` ohne Treffer; zeilengenaue Ausnahme sind die `agentDelivery`-Zeilen 68, 85 und 93–99 in `probe.test.ts` (Abweichungen). `npm run test:e2e:kern` grün.
- [x] Ohne Anbieter verhält sich der Kern wie heute ohne Inbox bzw. ohne Worktrees; ein abgeschalteter Anbieter fällt ohne Neustart heraus (Q11). Prüfweg: Unit-Test je Fähigkeit mit und ohne Anbieter mit einer Probe-Erweiterung.
- [x] Zwei Anbieter einer Fähigkeit mit einem Anbieter folgen Entscheidung 5; der zurückstehende zeigt sein Wort in der Liste der Erweiterungen. Prüfweg: Unit-Test im Projekt `renderer-node`; Text im Katalog de und en (Lint `feste-texte`).
- [x] Das Manifest nimmt `capabilities` an. Ein Name außerhalb des Katalogs und, bis [35](35-haupt-faehigkeiten-ueber-den-erweiterungs-host.md), eine Haupt-Fähigkeit liefern `invalid-manifest` mit Pfad `capabilities`; `validate_manifest` meldet denselben Pfad. Prüfweg: Unit-Test in `tests/unit/shared/extension-api/manifest.test.ts`.
- [x] Eine Nutzer-Erweiterung bietet `agent-directory` oder `worktree-view` an (Entscheidung 6), und der Kern nutzt sie wie die einer Kern-Erweiterung. Prüfweg: Unit-Test mit einer Probe aus `fixtures/erweiterungen/` über `manifestToPlugin` ([25](25-ein-beschreiber-fuer-kern-und-nutzer.md)).
- [x] Hinweise an Tickets bekommen `TicketRef` aus dem Kern, und `TicketWorktreeHint.vue` liest seinen Worktree selbst. Prüfweg: Grep nach `:ticket="{ worktree` in `src/renderer/src/` ohne Treffer; Komponenten-Test des Hinweises.
- [x] `GLOSSARY.md` hat den Eintrag **Fähigkeit** (_English_: capability) mit der Abgrenzung zu *Beitrag*, *Dienst* (`uses`) und `capability_profile` (Entscheidung 8). `docs/howto/neue-kern-erweiterung.md`, Architektur §3/§5 und `docs/breaking-changes.md` nennen die Fähigkeiten. Prüfweg: Grep nach „Fähigkeit“ in den vier Dateien und nach `capability_profile` im neuen Glossar-Eintrag.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft. Baut auf den Plänen von 19 und 25 auf:
- aus 19: Haupt-Teile mit Kontext `{ api, own, closes, used, core }`, Start beim ersten Gebrauch über Stellvertreter (`core-activation.ts`), `mainPlugins`/`rendererPlugins` als Sätze nach `id`, `RendererPlugin.commands` gestrichen;
- aus 25: ein Register (`registerPlugins`, Store `plugin-register`), `manifestToPlugin`, `pluginProblem`, `userParts` im Store `plugin-slots`.

Den Teil von 19, in dem `agentDelivery` den Start auslöst, übernimmt hier der Stellvertreter einer Fähigkeit.

Notiz aus 19 (Durchsicht, 2026-12-19): `idle` gehört zum Beitragsmechanismus. `defineMainPlugin` hat `idle: { ownSessions(core) }`, eine Antwort vor dem Start, die nichts startet (Inbox: Sessions nur aus den Journalen, für die Startseite; `IdleContributions` in `core-activation.ts`). 26 soll „Antwort vor dem Start“ als eine allgemeine Regel für Fähigkeiten fassen, statt nur für `ownSessions`.

### Befunde am Code, die den Plan tragen

- **Agenten-Vorgaben heute:** `defaultAgents` (`chiefOfStaff`, `orchestrator`) steht in `src/shared/agent-inbox/profile-presets.ts:15-16`, neben den übrigen Presets der Inbox (`profilePresets`, `presetRights`), die nur die Inbox liest (`main/agent-inbox/setup-content.ts`, `renderer/src/agent-inbox/{profiles,team}.ts`, `InboxProfilePreset.vue`, `use-inbox-profile-editor.ts`).
- **Kein Anbieter wird importiert.** Heute fragen den Haken nur `localMessage` (`src/main/app/workflow-actors.ts:27`), `WorkflowTask.vue`/`WorkflowExecution.vue` (`agents.agentProfiles`), `RasterTop.vue:41` und `SessionOverview.vue:196` (`slots.worktreeView`) und `plugins/index.ts:53` (`'worktreeView' in part`, schließt die Ansicht beim Abschalten).
- **Texte der Agenten-Vorgaben gehören der Inbox.** `DefaultAgentChoice.vue`, `NewAgentOptions.vue:41`, `use-native-team.ts:52`, `NativeMailNew.vue:20` und `NativeMailPreview.vue:26` lesen `t.inboxProfile.presets`, `roleSummary`, `defaultAgent`, `noAgent` und `roleDetails` aus dem Katalog der Inbox. Ein Tausch des Typ-Imports reicht also nicht: Die Fähigkeit muss Titel, Kurztext und Anweisung liefern, und die drei Beschriftungen des Dialogs ziehen in den Kern.
- **Der Worktree der Kopie kommt vom Hauptprozess, nicht vom Board.** `TicketCopyPreview.test.ts:78` erwartet den Worktree aus `showTicketCopy`, nicht den aus der Prop. Deshalb trägt `TicketRef` den Pfad der *gezeigten* Datei (Entscheidung 7, „Pfad der gezeigten Datei“). Die Worktrees lesen die Wurzel der gezeigten Fassung daraus ab (`shown` ohne `path` am Ende); ist sie nicht der Ordner des Fensters, ist sie ein Worktree. So braucht der Hinweis keinen geladenen Store, und `WorkflowBoard.ssr.test.ts:214-234` bleibt ohne neues Vorbereiten. Im Modus `worktreeFile` zeigt die Vorschau gar kein Ticket (siehe Offen 2).
- **Synchrone Leser.** `agentProfiles()` liest Stores reaktiv, `<component :is>` braucht eine Komponente sofort, und 32 braucht `covers` synchron im Lader (`user-extensions.ts:173`). Eine Fähigkeit hat darum synchrone Methoden (nur im Prozess) und asynchrone (dürfen später über den Host, 35).
- **Folge der Anbieter:** Kern vor Nutzer, in der Folge des Registers (25: `[...core, ...eingetragene]`). Fenster und Hauptprozess wählen aus denselben Daten (`plugin.capabilities` und Schalter) mit derselben Funktion und kommen so zum selben Anbieter.

### Typen-Skizze (Kriterium 1, Anschluss für 27, 32, 35)

```ts
// src/shared/capabilities/names.ts – schlank, ohne Schemas: Manifest, Plugin-Typ und Register lesen nur dies
export const CAPABILITY_NAMES = ['message-delivery', 'agent-directory', 'worktree-view'] as const
export type CapabilityName = (typeof CAPABILITY_NAMES)[number]
/** Wer anbieten darf: `any` = Kern und Nutzer, `core` = nur `origin: 'core'`. Haupt-Fähigkeiten `core` bis 35. */
export const OFFERED_BY = {
  'message-delivery': 'core', 'agent-directory': 'any', 'worktree-view': 'any'
} as const satisfies Record<CapabilityName, 'any' | 'core'>
export const userMayOffer = (name: string): boolean =>
  (CAPABILITY_NAMES as readonly string[]).includes(name) && OFFERED_BY[name as CapabilityName] === 'any'

// src/shared/capabilities/define.ts
/** Wert oder Grund aus der geschlossenen Menge der Fähigkeit; `unavailable` hat jede (35, Entscheidung 2). */
export type CapabilityResult<T, R extends string> = { readonly value: T } | Refused<R | 'unavailable'>
interface MethodSpec<I extends v.GenericSchema, O extends v.GenericSchema, R extends string, Sync extends boolean> {
  readonly input: I            // `v.undefined()`: Methode ohne Argument
  readonly output: O           // nur der Wert; Grund und Hülle setzt `CapabilityResult`
  readonly reasons: readonly R[]
  readonly sync: Sync          // true: Antwort ohne Promise, nur im Prozess (Renderer, Kern); über den Host nie
}
interface Side<M extends Record<string, MethodSpec<…>>, C extends readonly string[] = readonly []> {
  readonly methods: M
  /** Nur Renderer: Komponenten, die der Rahmen an seiner Stelle zeigt (als `object`, wie Behälter). */
  readonly components?: C
}
interface CapabilitySpec<N extends CapabilityName> {
  readonly name: N
  readonly rule: 'one' | 'many'          // „ein Anbieter“ (erster der Liste, übrige „steht zurück“) oder alle
  readonly main?: Side<…>                // eine Seite oder beide (27: `review-threads`)
  readonly renderer?: Side<…>
}
type Fn<S> = S extends MethodSpec<infer I, infer O, infer R, infer Sync>
  ? (...input: v.InferOutput<I> extends undefined ? [] : [v.InferOutput<I>]) =>
      Sync extends true ? CapabilityResult<v.InferOutput<O>, R> : Promise<CapabilityResult<v.InferOutput<O>, R>>
  : never
export type ImplOf<N extends CapabilityName, Where extends 'main' | 'renderer'> =
  { readonly [K in keyof Methods<N, Where>]: Fn<Methods<N, Where>[K]> } &
  { readonly [K in Components<N, Where>]: object }
export function defineCapability<const N extends CapabilityName, const S extends CapabilitySpec<N>>(spec: S): S
export function method<…>(spec: MethodSpec<…>): MethodSpec<…>

// src/shared/capabilities/message-delivery.ts (Haupt, ein Anbieter, heute `agentDelivery`)
export const messageDelivery = defineCapability({
  name: 'message-delivery', rule: 'one',
  main: { methods: {
    deliver: method({
      input: v.object({ environment: absolutePathSchema, text: v.pipe(v.string(), v.maxLength(MAX_PROMPT)),
                        target: participantSchema }),
      output: v.object({ threadId: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)) }),
      reasons: ['uncertain'],   // vielleicht geschrieben, vielleicht nicht (bisher `{ ok: false, failure: 'uncertain' }`)
      sync: false
    }) } }
})

// src/shared/capabilities/agent-directory.ts (Renderer, ein Anbieter, heute `agentProfiles` und `defaultAgents`)
export const agentDefaultSchema = v.object({
  id: v.pipe(v.string(), v.regex(/^[A-Za-z][\w-]{0,63}$/)),   // heute `chiefOfStaff`, `orchestrator`; `profileIdSchema` (nur Kleinbuchstaben) passte nicht
  title: label(200), summary: label(500), instructions: label(8000),
  lang: v.optional(v.picklist(LANGUAGES))   // Sprache des Textes, für `lang` (Q19)
})
export const agentDirectory = defineCapability({
  name: 'agent-directory', rule: 'one',
  renderer: { methods: {
    /** Die Agenten, die ein Workflow als Schritt wählt (Inspektor). */
    profiles: method({ input: v.undefined(), output: v.array(agentProfileSchema), reasons: [], sync: true }),
    /** Die Vorgaben in „Neue Session“ und im nativen Team, Texte in der Sprache des Fensters. */
    defaults: method({ input: v.undefined(), output: v.array(agentDefaultSchema), reasons: [], sync: true })
  } }
})

// src/shared/capabilities/worktree-view.ts (Renderer, ein Anbieter, heute `worktreeView`)
/** `top`: Props `path`, `environmentPath`, bietet `focusHeading()`; `below`: dazu `hidden`, `ended`, meldet `open`. */
export const worktreeView = defineCapability({
  name: 'worktree-view', rule: 'one',
  renderer: { methods: {}, components: ['top', 'below'] }
})

// src/shared/capabilities/index.ts – der Katalog; Namen und Einträge passen per Typ
export const capabilities = { 'message-delivery': messageDelivery, 'agent-directory': agentDirectory,
  'worktree-view': worktreeView } as const satisfies { readonly [N in CapabilityName]: CapabilitySpec<N> }
export type MainCapabilityName = …   // Namen mit `main`; RendererCapabilityName mit `renderer`

// src/shared/capabilities/choose.ts – eine Wahl für Hauptprozess, Fenster und Liste der Erweiterungen
export function chooseProviders(
  plugins: readonly Pick<Plugin, 'id' | 'capabilities'>[],   // in der Folge des Registers
  running: ReadonlySet<string>
): { readonly providers: ReadonlyMap<CapabilityName, readonly string[]>; readonly standingBy: ReadonlyMap<string, readonly CapabilityName[]> }

// src/shared/capabilities/checked.ts – für fremde Anbieter (Nutzer jetzt, Host in 35)
/** Prüft Eingabe und Antwort mit den Schemas; ungültig oder geworfen → `unavailable`, ins Protokoll nur die Art. */
export function checkedImpl<N, W>(name: N, where: W, raw: unknown, log: Pick<Logger, 'error'>): ImplOf<N, W>
```

Kriterium 1 und sein Typtest: Jede *Methode* liefert `CapabilityResult` (`@ts-expect-error` gegen `deliver: async () => 'ok'` und gegen `profiles: () => []`). Komponenten (`worktree-view`) sind keine Funktionen und fallen nicht unter die Regel (Abweichungen).

**Anschluss ohne Umbau:**
- **27 `review-threads`:** neuer Name in `CAPABILITY_NAMES` (`OFFERED_BY: 'core'`, auch nach 35; entschieden vom Nutzer 2026-12-18), Datei `review-threads.ts` mit `main` (`current(root)`, `reviewRoot(context)`, Modell aus `shared/workflow/review-thread.ts`) und `renderer`. Die Inbox nennt ihn in `capabilities` und gibt ihn in beiden Teilen. Der Workflow fragt `capabilities.get('review-threads')`, `reviewInbox` fällt. **Festgelegt für 27:** Die Haupt-Methoden von `review-threads` sind asynchron (`sync: false`). Schon heute ist `reviewRoot` asynchron (ein Promise aus `resolveInboxRoot`), und alle Aufrufer im Workflow sind `async`. So bliebe der Weg über den Host offen; geöffnet wird er für `review-threads` nicht (35, Entscheidung 3). Synchron sind nur die reaktiven Leser der Renderer-Seite.
- **32 `trust-exemption`:** Name mit `OFFERED_BY: 'core'` auf Dauer, `main: { covers: method({ input: { folder, extension }, output: v.boolean(), reasons: [], sync: true }) }`. Den Lader erreicht die Fähigkeit über `capabilities.get`: Das Register entsteht in `composeContributions` (`compose.ts:159`), also vor dem Lader in `schemeParts` (`compose.ts:180`), und 32 reicht es dorthin weiter. Die Abweisung einer Nutzer-Erweiterung gibt es schon (Schritt 3: Manifest und `pluginProblem`).
- **35 Host:** `OFFERED_BY` von `message-delivery` wird `any`; andere asynchrone Haupt-Fähigkeiten bleiben `core`, bis eine eigene Entscheidung sie öffnet (**Entschieden (Nutzer, 2026-12-18)**, 35 Entscheidung 3). Der Host-Proxy ist ein `ImplOf<N, 'main'>` aus `checkedImpl` über `ext.call`-artige Aufrufe mit der Frist `HOST_ACTIVATE_MS` (nie gesendet → `unavailable`; nach dem Senden liefert eine schreibende Methode ihren Grund für „vielleicht“, 35 Entscheidung 2), angemeldet mit `capabilities.add(id, name, proxy)`. Die Folge liefert das Register statt `corePlugins` (Parameter `order`, Schritt 5). Synchrone Methoden bleiben im Prozess: Eine Fähigkeit mit synchronen Haupt-Methoden bleibt `core` (`trust-exemption`); `review-threads` ist asynchron, bleibt aber `core` (35, Entscheidung 3).
- **Weitere Fähigkeiten aus späteren Tickets** (Review der Pläne, 2026-12-18), ohne Umbau des Mechanismus:
  - `session-tools` (Haupt, Regel „viele“, Methoden `start`, `bind`, `cancel`, `wake`, alle asynchron, `OFFERED_BY: 'core'`; **Entschieden (Nutzer, 2026-12-18):** vorerst nur Kern-Erweiterungen, Öffnung für Nutzer eine spätere eigene Entscheidung, Q35/Q36): Werkzeugsätze je Session; gebaut in 32 („extensions“), das Studio meldet sich in 36 an.
  - `visual-check` (Renderer, ein Anbieter, `OFFERED_BY: 'any'`): Prüftab und Bildvergleich der Prüfspalte, angeboten vom Studio (vorher als `check-tab` geplant).
  - `design-studio.tabs` (Renderer, Regel „viele“, `OFFERED_BY: 'any'`): Reiter des Studios. Eine Fähigkeit im Namensraum einer Erweiterung: Die Datei steht im Katalog des Kerns, gelesen wird sie nur vom Studio; Nutzer bieten sie wie jede Renderer-Fähigkeit über `userParts` an, erklären aber keine eigenen (**Entschieden (Nutzer, 2026-12-18):** nur Kern-Erweiterungen erklären Fähigkeiten im eigenen Namensraum; das Erklären durch Nutzer klärt 38).
  - Namen im Katalog dürfen darum einen Namensraum `<id>.<name>` tragen, wenn nur diese Erweiterung sie liest. Der Katalog bleibt geschlossen und gehört dem Kern; `CAPABILITY_NAMES` nimmt solche Namen wie alle anderen auf.

### Dateien

Neu:
- `src/shared/capabilities/names.ts`, `define.ts`, `index.ts`, `choose.ts`, `checked.ts`, `message-delivery.ts`, `agent-directory.ts`, `worktree-view.ts`.
- `src/shared/workflow/ticket-ref.ts`: `TicketRef`, `ticketRef(ticket, environmentPath, place)` mit `ticketLocation` und `shownRoot(ref)` (`shared/workflow/markdown.ts:163`):
  ```ts
  interface TicketRef {
    path: string         // relativ zur Umgebung, wie im Hauptordner
    shown: string        // absolut: die gezeigte Fassung
    feature: string
    number: string
    place: 'board' | 'details' | 'copy'
  }
  ```
- `src/main/ipc/plugins/capabilities.ts`: `createCapabilities(log, order)`:
  - `add(id, name, impl): Disposable`;
  - `get(name)`: Regel „ein Anbieter“, der erste nach `order`, sonst `undefined`;
  - `all(name)`: Regel „viele“;
  - `standIn(name, resolve)`: Stellvertreter, der beim ersten Aufruf `resolve()` (die Aktivierung aus 19) ruft und dann weitergibt; scheitert sie, `unavailable`.
- `src/renderer/src/stores/capabilities.ts`: Pinia-Store `useCapabilitiesStore` mit `get(name)`, `all(name)` und `standingBy`. Er liest die Teile aus `plugin-slots` (`parts`, `userParts`) und `running` aus dem Register und wählt mit `chooseProviders`.
- `src/shared/agent-profiles/default-agents.ts`: Rückfall-Vorgaben des Kerns (Offen 1): `CORE_DEFAULT_AGENTS = ['chiefOfStaff', 'orchestrator'] as const`, Typ `CoreDefaultAgent`. Ohne Texte; die stehen im Katalog des Kerns.
- `src/renderer/src/composables/use-agent-defaults.ts`: `useAgentDefaults()` liefert die Vorgaben für „Neue Session“ und das native Team: mit Anbieter den Wert von `capabilities.get('agent-directory')?.defaults()`, ohne Anbieter oder bei `unavailable` `coreAgentDefaults(m)` aus `CORE_DEFAULT_AGENTS` und dem Katalog `agentDefaults` (Titel, Kurztext, Anweisung je Sprache).
- `src/renderer/src/extensions/user-slots.ts`: **die eine Naht** für `userParts`:
  ```ts
  export interface UserSlots {
    readonly id: string
    readonly requires: readonly UserPartRef[]   // aus dem Manifest abgeleitet: was das Bündel liefern muss
    readonly slots: Partial<PluginSlots>          // 26: leer; 24 `paneKinds`, 28 `statusItems`, 29 `sidebarLists`, `ribbonCount`, `settingsSections`
    readonly capabilities: Readonly<Record<string, object>>   // 26: Stellvertreter aus `user-capabilities.ts`
  }
  export type UserPartRef = { readonly kind: PartKind; readonly name: string }
  export function userSlotsOf(manifest: ExtensionManifest, module: LazyExtension): UserSlots
  ```
  - `requires` liest nur das Manifest (26: je Name aus `manifest.capabilities` `{ kind: 'capabilities', name }`), ohne Code zu laden (Q17). Fehlt ein angekündigter Teil im Bündel, ist das `load-failed`.
  - Jedes spätere Ticket **ergänzt** hier ein Feld in `slots` (und, wenn nötig, eine Art in `PartKind`), keins überschreibt einen Eintrag oder baut `userParts` an anderer Stelle.
- `src/renderer/src/extensions/user-capabilities.ts`: Stellvertreter für Renderer-Fähigkeiten einer Nutzer-Erweiterung.
  - Methoden: bis das Bündel geladen ist `{ reason: 'unavailable' }`; der erste Aufruf stößt `lazyExtension.part('capabilities', name)` an, danach die geprüfte Umsetzung (`checkedImpl`) in einem `shallowRef`, sodass die Leser reaktiv neu rechnen.
  - Komponenten: `defineAsyncComponent` über dasselbe Laden.
- Fixtures: `fixtures/erweiterungen/manifeste/gueltig/mit-faehigkeit.json` (`capabilities: ['agent-directory']`, `renderer`), `ungueltig/faehigkeit-unbekannt.json`, `ungueltig/faehigkeit-im-haupt.json` (`message-delivery`).
- Tests siehe unten.

Geändert:
- **Daten:**
  - `src/shared/plugins/define.ts`: `capabilities?: Caps` (`const Caps extends readonly CapabilityName[]`). `pluginProblem` (25) meldet `plugin-capability:<id>:<name>` für einen unbekannten Namen und für `origin: 'user'` mit `!userMayOffer(name)`; das Register macht daraus `invalid-manifest`.
  - `src/shared/plugins/inbox/index.ts`: `capabilities: ['message-delivery', 'agent-directory']`.
  - `src/shared/plugins/worktrees/index.ts`: `capabilities: ['worktree-view']`.
  - `src/shared/plugins/manifest-to-plugin.ts` (25): `capabilities: manifest.capabilities`.
- **Manifest und Bündel:**
  - `src/shared/extension-api/manifest.ts`: Feld `capabilities: v.optional(v.pipe(v.array(v.string()), v.maxLength(50)), [])`, ein schlichtes Feld aus Texten. Jede Prüfung des Namens steht in `crossIssues` und meldet den Pfad `capabilities`, wenn ein Name `!userMayOffer`: so wie heute `uses`. Mit `cliName` oder `v.picklist` im Feld hieße der Pfad `capabilities.0`. Import nur aus `names.ts`.
  - `src/shared/extension-api/api.ts`: `ExtensionModule.capabilities?: Readonly<Record<string, object>>` (nur Renderer-Teil).
  - `src/shared/extension-api/lazy.ts`: `moduleSchema` mit `capabilities`; neu **ein** allgemeiner Zugriff auf Teile des Bündels statt eines Zugriffs je Art:
  ```ts
  export type PartKind = 'capabilities'   // 24, 28, 29 ergänzen ihre Art
  part(kind: PartKind, name: string): Promise<{ readonly impl: unknown; readonly context: ExtensionContext } | Refused<'load-failed' | 'unknown-part' | 'disposed'>>
  ```
  26 nutzt `part('capabilities', name)`; die Prüfung der Form macht der Leser (`checkedImpl`).
- **Haupt:**
  - `src/main/ipc/plugins/contributions.ts`: `agentDelivery`, `AgentMessage` und `AgentDelivery` fallen weg; `reviewInbox` bleibt bis 27; der Kopf nennt die Fähigkeiten.
  - `src/main/ipc/plugins/define.ts` (Form aus 19): `MainPlugin.capabilities?: { [N in MainOffered<P>]: (own) => ImplOf<N, 'main'> }`. Pflicht, wenn die Daten eine Haupt-Fähigkeit nennen, sonst scheitert die Typprüfung. `StartOptions.capabilities?: CapabilitySink`.
  - `src/main/ipc/plugins/core-activation.ts` (19): Beim Einschalten meldet `start(id)` je Haupt-Fähigkeit der Daten `capabilities.add(id, name, capabilities.standIn(name, () => { activate(); return factory(own) }))` an. Damit entfällt `agentDelivery` in der Tabelle „Beiträge vor dem Start“ von 19.
  - `src/main/ipc/plugins/inbox/index.ts`: `inboxAgentDelivery` wird `inboxMessageDelivery(writer): ImplOf<'message-delivery', 'main'>` mit `{ value: { threadId } }` bzw. `{ reason: 'uncertain' }`. Die Beiträge sind ohne `agentDelivery`, dazu `capabilities: { 'message-delivery': ({ provided }) => inboxMessageDelivery(provided.inboxWriter) }`.
  - `src/main/app/contribution-parts.ts`: `createCapabilities(log, () => corePlugins.map(({ id }) => id))`, gibt `capabilities` zurück.
  - `src/main/app/compose.ts`: `capabilities` aus `composeContributions` in `dependencies` (2 Zeilen).
  - `src/main/ipc/routes/all.ts`: `RouteDependencies.capabilities?: Pick<Capabilities, 'get' | 'all' | 'add' | 'standIn'>`, `Pick` von `contributions` ohne `agentDelivery`, `capabilities: parts.capabilities` an `switchMainPlugins`.
  - `src/main/app/workflow-actors.ts`: `localMessage` fragt `parts.capabilities?.get('message-delivery')`:
    - ohne Anbieter oder `unavailable` → `reject`, wie ohne Inbox (35, Entscheidung 2);
    - `uncertain` → `unknown`;
    - Wert → `complete` mit `threadId`.
- **Renderer:**
  - `src/renderer/src/plugins/define.ts`: `agentProfiles` und `worktreeView` fallen aus `RendererPlugin` und `SlotPart`. Neu `capabilities?: { [N in RendererOffered<P>]: ImplOf<N, 'renderer'> }`, Pflicht wie im Haupt-Teil. `slotsByPlugin` gibt `{ id, slots, capabilities }`. Der Kommentar zu `ticketHints` nennt `ticket: TicketRef`.
  - `src/renderer/src/frame/plugin-slots.ts`: `agentProfiles` und `worktreeView` fallen aus `PluginSlots` und `mergeSlots`; `WorktreeViewParts` zieht nach `shared/capabilities/worktree-view.ts`; der `AgentProfile`-Import fällt.
  - `src/renderer/src/stores/plugin-slots.ts`: Weg sind `worktreeView`, `agentProfilesOf` und `agentProfiles`. `parts` und `userParts` tragen `capabilities`.
  - `src/renderer/src/plugins/index.ts`: `closePages` schließt die Ansicht eines Worktrees nur, wenn nach dem Abschalten kein Anbieter von `worktree-view` bleibt (`capabilities.get('worktree-view') === undefined`). Bisher fragte sie `'worktreeView' in part`.
  - `src/renderer/src/plugins/inbox/index.ts`: `capabilities: { 'agent-directory': inboxAgentDirectory }`.
  - `src/renderer/src/plugins/worktrees/index.ts`: `capabilities: { 'worktree-view': { top: WorktreeTop, below: WorktreeViewBelow } }`.
  - `src/renderer/src/composables/use-inbox-frame.ts`: `inboxAgentDirectory`.
    - `profiles`: `{ value: useInboxStore().profiles }`.
    - `defaults`: aus `defaultAgents` mit `m().inboxProfile.presets` und `roleSummary`, `lang` der Sprache des Fensters.
  - `src/renderer/src/stores/user-extensions.ts`: Der Store schreibt `slots.userParts = ready.map(({ manifest, module }) => userSlotsOf(manifest, module))`. Nur `user-slots.ts` baut den Eintrag; Renderer-Fähigkeiten kommen als Stellvertreter aus `user-capabilities.ts`.
  - Leser:
    - `components/workflows/inspector/WorkflowTask.vue` und `WorkflowExecution.vue`: `capabilities.get('agent-directory')?.profiles()`, Wert oder leer.
    - `components/sessions/RasterTop.vue` und `SessionOverview.vue`: `capabilities.get('worktree-view')?.top` bzw. `.below`.
  - Agenten-Vorgaben:
    - `components/sessions/DefaultAgentChoice.vue`: Die Liste kommt aus `useAgentDefaults()`, das Modell ist `string`. Mit Anbieter sind es seine `defaults()`, ohne Anbieter die Rückfall-Vorgaben des Kerns. Die Wahl steht also wie heute auch mit abgeschalteter Inbox (Kriterium 5, Offen 1).
    - `components/dialogs/NewAgentOptions.vue`, `composables/use-native-team.ts`, `components/sessions/NativeMailNew.vue`: `role` als `string`; Titel und Anweisung aus der gewählten Vorgabe.
    - `components/sessions/NativeMailPreview.vue`: Beschriftung aus dem Kern.
    - Kein Import aus `agent-inbox/profile-presets` mehr.
    - `src/shared/agent-inbox/profile-presets.ts`: `defaultAgents` wird Re-Export von `CORE_DEFAULT_AGENTS` (Richtung Inbox → Kern); `profilePresets` und `presetRights` bleiben der Inbox.
  - Hinweise an Tickets:
    - `components/workflow/BoardHints.vue`, `TicketDetails.vue` und `preview/TicketCopyPreview.vue` geben `:ticket="ticketRef(…)"`. In der Kopie ist `shown` = `<shownWorktree>/<path>`.
    - Im Modus `worktreeFile` keine Ticket-Hinweise; der Kern zeigt den Worktree selbst mit `BoardWorktreeHint` (Offen 2).
  - `components/worktrees/TicketWorktreeHint.vue`: Prop `ticket: TicketRef`. Den Worktree findet er selbst mit `shownRoot(ticket)` aus `ticket-ref.ts`: die Wurzel der gezeigten Fassung (`shown` ohne `/<path>`). Ist sie nicht der Ordner des Fensters (`sameFolder` aus `shared/path-containment.ts`, mit `/` und `\`), zeigt er `BoardWorktreeHint` mit dieser Wurzel, sonst nichts.
  - Liste der Erweiterungen:
    - `src/renderer/src/extensions/extension-view.ts`: `ExtensionState` bekommt `{ kind: 'standing-by' }`, dazu `stateWord`, `isEnabled` und `isSwitchable` (an und schaltbar).
    - `src/renderer/src/composables/use-extension-list.ts`: Ein Eintrag, der `on` ist und in `standingBy` steht, wird `standing-by`.
- **Katalog:**
  - `src/shared/i18n/{de,en}/extensions.ts`: `state.standingBy`, „steht zurück“ / „standing by“.
  - `src/shared/i18n/{de,en}/sessionDialogs.ts`: `agentRole`, `noAgentRole`, `roleDetails`, aus `inboxProfile` übernommen. Ungenutzte Schlüssel in `inboxProfile` fallen (fallow).
  - `src/shared/i18n/{de,en}/agentDefaults.ts` (neu, im Index des Katalogs): Titel, Kurztext und Anweisung von `chiefOfStaff` und `orchestrator`, aus `inboxProfile.presets` übernommen. Die Inbox liest diese beiden Texte künftig von dort (Richtung Inbox → Kern); so gibt es keine zweite Quelle und kein Duplikat für fallow.
- Erzeugt: `packages/extension-api/types/**` (`ExtensionModule.capabilities`, `ExtensionManifest.capabilities`).

Gelöscht: keine Datei. Weg sind `MainContributions.agentDelivery`, `RendererPlugin.agentProfiles`, `RendererPlugin.worktreeView`, die gleichnamigen Felder in `PluginSlots` und im Store und `inboxAgentDelivery`.

### Schritte

1. **Katalog der Fähigkeiten** (Kriterium 1).
   - `names.ts`, `define.ts`, die drei Dateien, `index.ts`, `choose.ts` und `checked.ts` wie in der Skizze.
   - Zone: `src/shared/capabilities/` ist shared ohne Node und Vue. Prüfen, ob `.fallowrc.main.jsonc` eine Grenze braucht (shared → nur shared).
2. **`TicketRef`** (Kriterium 9, Teil 1): `ticket-ref.ts` mit `ticketRef`.
3. **Daten, Manifest, Register** (Kriterien 4, 7, 8).
   - `capabilities` in `definePlugin`, Inbox und Worktrees.
   - `pluginProblem` mit `plugin-capability`; Manifest-Feld und `crossIssues`.
   - `manifestToPlugin` bildet ab.
   - `validate_manifest` geht über `readManifest` (`src/main/adapters/extension-tools/offline.ts:135`) und meldet so denselben Pfad.
4. **Haupt-Seite** (Kriterien 2, 4, 5).
   - `capabilities.ts`.
   - `define.ts` und `core-activation.ts` (19) mit Stellvertretern.
   - Inbox bietet `message-delivery` an.
   - `contribution-parts.ts`, `compose.ts`, `all.ts` und `workflow-actors.ts`.
   - `agentDelivery` aus `contributions.ts` streichen.
5. **Renderer-Seite** (Kriterien 2, 3, 4, 5, 6).
   - `plugins/define.ts`, `frame/plugin-slots.ts`, Store `plugin-slots`, neuer Store `capabilities`.
   - Inbox bietet `agent-directory`, Worktrees bieten `worktree-view`.
   - Die Leser umstellen; Katalog `sessionDialogs` und `agentDefaults`; `default-agents.ts`, `use-agent-defaults.ts`, `DefaultAgentChoice` und die übrigen Vorgaben.
   - `closePages`.
6. **„steht zurück“** (Kriterium 6): `ExtensionState`, `stateWord`, Liste und Katalog de/en.
7. **Nutzer-Erweiterungen mit Renderer-Fähigkeiten** (Kriterium 8): `lazy.ts` `part(kind, name)`, `ExtensionModule.capabilities`, `user-capabilities.ts`, die Naht `user-slots.ts` mit `userSlotsOf(manifest, module)` und `requires`; der Store `user-extensions` schreibt `userParts` nur über sie.
8. **Hinweise an Tickets** (Kriterium 9): `BoardHints.vue`, `TicketDetails.vue`, `TicketCopyPreview.vue` und `TicketWorktreeHint.vue`.
9. **Erzeugtes neu schreiben:** `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`. Die Erlaubnisliste aus 34 bekommt `src/shared/capabilities/names.ts`; `define.ts` und `agent-directory.ts` kommen dazu, wenn `ExtensionModule.capabilities` die Typen der Umsetzung nennt. Vorschlag: im Paket nur `Record<string, object>`, die Typen der Fähigkeiten folgen mit 35.
10. **Doku** (Kriterium 10), siehe unten.

### Commits in Phasen

Jede Phase ist ein eigener Commit und für sich grün (Typprüfung, betroffene Tests, `npm run check:fast`):

1. **Katalog und Regeln:** `src/shared/capabilities/` (`names`, `define`, `index`, `choose`, `checked`), `createCapabilities`, Store `capabilities`, „steht zurück“ (Schritte 1, 6; Kriterien 1, 6).
2. **`message-delivery`:** Haupt-Seite, Stellvertreter in `core-activation.ts`, `workflow-actors.ts`, `agentDelivery` fällt (Schritt 4; Kriterien 2, 4, 5).
3. **`agent-directory` und `worktree-view`:** Renderer-Seite, Rückfall-Vorgaben des Kerns, Leser, `closePages` (Schritt 5; Kriterien 2, 3, 4, 5).
4. **`TicketRef`:** `ticket-ref.ts`, Hinweise an Tickets (Schritte 2, 8; Kriterium 9).
5. **Nutzer-Fähigkeiten:** Manifest-Feld, `manifestToPlugin`, `lazy.ts` `part`, `user-slots.ts`, `user-capabilities.ts`, Typenpaket, Doku (Schritte 3, 7, 9, 10; Kriterien 7, 8, 10).

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/capabilities/catalog.test.ts` (neu) | node | Kriterium 1: Schlüssel von `capabilities` = `CAPABILITY_NAMES`. Je Eintrag Regel und Seite. Jede Methode hat Valibot-Schemas für Ein- und Ausgabe (`'~standard'`). Wer eine Seite `main` hat, ist `OFFERED_BY: 'core'` (bis 35). Typtests mit `@ts-expect-error`: `deliver` ohne `CapabilityResult`, `profiles` mit nacktem Array, ein Grund außerhalb der Menge. |
| `tests/unit/shared/capabilities/choose.test.ts` (neu) | node | Kriterium 6: Zwei Anbieter mit Regel „ein Anbieter“: der erste gilt, der zweite steht in `standingBy`. Ist der erste aus, gilt der zweite ohne Eintrag dort. Bei „viele“ gelten alle. Ohne Anbieter leer. |
| `tests/unit/shared/capabilities/checked.test.ts` (neu) | node | Ungültige Antwort, ungültige Eingabe und Wurf ergeben `unavailable`, ohne Wurf nach außen; das Protokoll nennt nur die Art. |
| `tests/unit/shared/workflow/ticket-ref.test.ts` (neu) | node | `feature`/`number` aus dem Pfad; `shown` und `shownRoot` im Hauptordner und im Worktree, auch mit `\` (Windows). |
| `tests/unit/main/ipc/plugins/capabilities.test.ts` (neu) | node | Kriterium 5 mit einer Probe-Erweiterung, die `message-delivery` anbietet (über `switchMainPlugins` bzw. `startSwitched`): mit ihr kommt die Nachricht an, ohne sie `undefined`. Abgeschaltet fällt sie ohne Neustart heraus. Vor dem ersten `deliver` lief `provides` nicht (19). Zwei Anbieter: der erste gilt, nach seinem Abschalten der zweite. Wirft die Aktivierung, ist das Ergebnis `unavailable`. Dazu die Fälle aus `probe.test.ts`, die heute `agentDelivery` prüfen. |
| `tests/unit/main/ipc/plugins/probe.test.ts` | node | `agentDelivery` fällt aus der Probe und ihren vier `expect`-Zeilen (68, 85, 93–99); alles andere bleibt (Abweichungen). |
| `tests/unit/main/app/workflow-actors.test.ts` | node | Nur `setup`: `capabilities.add('inbox', 'message-delivery', inboxMessageDelivery({ create }))` und `parts.capabilities`. Keine `expect`-Zeile ändert sich. |
| `tests/unit/main/ipc/plugins/inbox.test.ts` | node | Die Liste der Beiträge (Z. 64) ohne `agentDelivery`; neuer Fall: Die Inbox bietet `message-delivery`. |
| `tests/unit/main/ipc/plugins/core-activation.test.ts` (aus 19) | node | Auslöser `agentDelivery` → erster `deliver` über den Stellvertreter. |
| `tests/unit/shared/extension-api/manifest.test.ts` | node | Kriterium 7: `mit-faehigkeit.json` gültig; `faehigkeit-unbekannt.json` und `faehigkeit-im-haupt.json` → `invalid-manifest` mit `issues: ['capabilities']`. |
| `tests/unit/main/adapters/extension-tools/offline.test.ts` | node | `validate_manifest` mit `faehigkeit-unbekannt.json` → Pfad `capabilities`. |
| `tests/unit/shared/plugins/manifest-to-plugin.test.ts`, `register.test.ts` (aus 25) | node | `capabilities` abgebildet; eine Nutzer-Probe mit `message-delivery` (Spread) → `invalid-manifest`. |
| `tests/unit/shared/extension-api/lazy.test.ts` | node | `part('capabilities', name)` lädt einmal; unbekannt → `unknown-part`; abgeschaltet → `disposed`. |
| `tests/unit/renderer/src/extensions/user-slots.node.test.ts` (neu) | renderer-node | `userSlotsOf` mit `mit-faehigkeit.json`: `requires` aus dem Manifest ohne Laden des Bündels; `capabilities` mit Stellvertreter; `slots` leer. Fehlt der angekündigte Teil im Bündel → `load-failed`. |
| `tests/unit/renderer/src/composables/use-agent-defaults.node.test.ts` (neu) | renderer-node | Offen 1: mit Anbieter seine `defaults()`; ohne Anbieter und bei `unavailable` die Rückfall-Vorgaben `chiefOfStaff` und `orchestrator` mit Texten aus `agentDefaults` in der Sprache des Fensters; Anbieter fällt weg → Rückfall ohne Neustart. |
| `tests/unit/renderer/src/plugins/capabilities.node.test.ts` (neu) | renderer-node | Kriterium 5 im Fenster: Probe-Renderer-Teile mit `agent-directory` und `worktree-view`. Mit Anbieter liefert `get` sie, ohne `undefined`. `setEnabled(id, false)` nimmt sie ohne Neustart heraus. Kriterium 6: Zwei Anbieter, `standingBy` nennt den zweiten. |
| `tests/unit/renderer/src/plugins/user-capabilities.node.test.ts` (neu) | renderer-node | Kriterium 8: `mit-faehigkeit.json` über `manifestToPlugin` (`tests/support/user-probe.ts` aus 25) und ein Modul im Test mit `capabilities['agent-directory']`. Ohne Inbox ist die Nutzer-Erweiterung Anbieter. Vor dem Laden `unavailable`; nach dem ersten Aufruf die geprüften Profile; eine ungültige Antwort → `unavailable`. Mit Inbox steht sie zurück. |
| `tests/unit/renderer/src/composables/use-extension-list.node.test.ts` | renderer-node | Kriterium 6: Der zweite Anbieter hat den Zustand `standing-by` und das Wort „steht zurück“. |
| `tests/unit/renderer/src/plugins/{inbox,worktrees,switched-slots}.node.test.ts`, `composables/use-file-views.node.test.ts` | renderer-node | auf `capabilities` statt `agentProfiles`/`worktreeView`; `switched-slots` prüft `get('agent-directory')`/`get('worktree-view')` |
| `tests/unit/renderer/src/plugins/slots.node.test.ts` | renderer-node | unverändert in den `expect`-Zeilen (Kriterium 4) |
| `tests/unit/renderer/src/components/worktrees/TicketWorktreeHint.test.ts` (neu) | dom | Kriterium 9: `TicketRef` an allen drei Orten. `shown` unter `/repo.worktrees/alpha` → „im Worktree alpha“; im Hauptordner nichts. |
| `tests/unit/renderer/src/components/preview/TicketCopyPreview.test.ts` | dom | unverändert grün (Z. 57, 80: der Worktree aus `showTicketCopy`) |
| `tests/unit/renderer/src/components/workflow/WorkflowBoard.ssr.test.ts` | ssr | unverändert grün (Z. 214–234: der Hinweis aus `Ticket.worktree` über `TicketRef`) |
| `tests/unit/renderer/src/components/dialogs/NewAgentOptions.test.ts`, `sessions/NativeTeam.test.ts` | dom | Die Vorgaben kommen aus der Inbox als Anbieter (`mountWithApp` füllt `plugin-slots`). Neuer Fall: ohne Anbieter stehen die Rückfall-Vorgaben des Kerns zur Wahl, wie heute. |
| `tests/lint/feste-texte.test.ts`, `typenpaket.test.ts`, `zone-der-erweiterungen.test.ts` | lint | grün nach Schritt 9 |

Kein neuer Fake. Die Probe-Erweiterungen stehen im Test selbst, wie in `probe.test.ts`.

### Prüfbefehle für den Umsetzer

- Typprüfungen, inkrementell wie `npm run typecheck`:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests:
  - `npx vitest run --project node tests/unit/shared/capabilities tests/unit/shared/workflow/ticket-ref.test.ts tests/unit/shared/extension-api tests/unit/shared/plugins tests/unit/main/ipc/plugins tests/unit/main/app/workflow-actors.test.ts tests/unit/main/adapters/extension-tools`
  - `npx vitest run --project renderer-node tests/unit/renderer/src/plugins tests/unit/renderer/src/composables tests/unit/renderer/src/extensions tests/unit/renderer/src/stores`
  - `npx vitest run --project ssr tests/unit/renderer/src/components/workflow`
  - `npx vitest run --project dom tests/unit/renderer/src/components/worktrees tests/unit/renderer/src/components/preview tests/unit/renderer/src/components/dialogs tests/unit/renderer/src/components/sessions tests/unit/renderer/src/components/workflow tests/unit/renderer/src/components/workflows`
- Lint: `npx vitest run --project lint tests/lint/feste-texte.test.ts tests/lint/typenpaket.test.ts tests/lint/zone-der-erweiterungen.test.ts tests/lint/ergebnisformen.test.ts`, `npx oxlint`, `npm run quality:change`.
- Greps der Kriterien:
  - `agentDelivery|agentProfiles|worktreeView` in `src/main/ipc/plugins/contributions.ts`, `src/renderer/src/plugins/define.ts` und `src/renderer/src/frame/plugin-slots.ts` (leer)
  - `agent-inbox/profile-presets` in `src/renderer/src/components/dialogs/`, `components/sessions/` und `composables/use-native-team.ts` (leer)
  - `:ticket="{ worktree` in `src/renderer/src/` (leer)
  - „Fähigkeit“ in den vier Dokumenten
  - Testregel (Kriterium 4): `git diff <base> -U0 --diff-filter=MD -- tests/unit/main/app/workflow-actors.test.ts tests/unit/main/ipc/plugins/probe.test.ts tests/unit/renderer/src/plugins/slots.node.test.ts | grep -E '^-[^-].*\bexpect\('` ohne Treffer außer den `agentDelivery`-Zeilen 68, 85 und 93–99 in `probe.test.ts`
- E2E: `npm run build:e2e`, dann `npm run test:e2e:kern` (Kriterium 4) und `node tests/e2e/run.mjs --affected`.

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, neuer Absatz, Skizze:
  > **Fähigkeiten statt Einzel-Haken** (erweiterungen/26, Stand <Datum>):
  > - Der Kern erklärt *Fähigkeiten* in `src/shared/capabilities/`: `message-delivery` (Haupt), `agent-directory` und `worktree-view` (Renderer). Jede hat Name, Seite, Regel („ein Anbieter“ oder „viele“) und eine Schnittstelle mit Valibot-Schemas. Methoden liefern `{ value } | { reason }`; `unavailable` hat jede.
  > - Eine Erweiterung nennt in den Daten `capabilities: ['<name>']` und gibt die Umsetzung im Teil (`capabilities: { '<name>': … }`). Gilt „ein Anbieter“, gilt der erste der Liste; die übrigen stehen in der Liste der Erweiterungen mit „steht zurück“.
  > - Weg sind `MainContributions.agentDelivery` sowie `agentProfiles` und `worktreeView` in Renderer-Teil und Store `plugin-slots`. `ticketHints` bekommen `ticket: TicketRef` (`path`, `shown`, `feature`, `number`, `place`) statt `{ worktree }`.
  > - Manifest: neues Feld `capabilities`. Nutzer-Erweiterungen bieten vorerst nur `agent-directory` und `worktree-view`, im Renderer-Bündel unter `capabilities`. Ein unbekannter Name oder eine Haupt-Fähigkeit ist `invalid-manifest` mit Pfad `capabilities`, bis erweiterungen/35.
  > - Weg für bestehende Erweiterungen: keiner nötig, es kommt nur etwas hinzu.
  > - Ohne Anbieter von `agent-directory` (Inbox aus) bieten „Neue Session“ und das native Team weiter die Rückfall-Vorgaben des Kerns an (`chiefOfStaff`, `orchestrator`), wie bisher.
- `docs/howto/neue-kern-erweiterung.md`:
  - Renderer-Teil (Z. 29): `agentProfiles` und `worktreeView` fallen; `ticketHints` mit `TicketRef`.
  - Abschnitt „Dienst für den Kern“ (Z. 37) neu als **„Fähigkeiten“**:
    - Der Kern nutzt einen Dienst einer Erweiterung nur über eine Fähigkeit des Katalogs.
    - Eine neue Fähigkeit ist eine Datei in `src/shared/capabilities/`, ein Name in `names.ts` mit `OFFERED_BY` und ein Leser mit `capabilities.get`.
    - Anbieten: Daten `capabilities`, im Teil die Umsetzung. Regel, „steht zurück“, Stellvertreter beim ersten Gebrauch.
  - Tests: `catalog.test.ts`, `capabilities.test.ts` (Haupt) und `capabilities.node.test.ts` (Renderer).
- `.scratch/erweiterungen/specs/architektur.md`:
  - §3: Zeile „Verdrahtung in `compose.ts`“ um „Fähigkeiten“ ergänzen. Neue Zeile „Einzel-Haken (`agentDelivery`, `agentProfiles`, `worktreeView`) → Fähigkeiten des Kerns (`src/shared/capabilities/`), Anbieter nach Regel“, mit der Prüfung „Katalog-Test, Typtest der Ergebnisse“.
  - §5: Zeile „Fähigkeit“: Regel ein Anbieter/viele, Schemas, Ergebnisse, Nutzer erst Renderer (35).
- `docs/erweiterungs-api.md`:
  - Tabelle des Manifests: Zeile `capabilities`.
  - Neuer Abschnitt „Fähigkeiten (erweiterungen/26)“: Bündel `capabilities`, Laden beim ersten Gebrauch, `unavailable` bis geladen, Prüfung mit den Schemas, „steht zurück“.
- `docs/architecture.md`: In der Tabelle eine Zeile `src/shared/capabilities/` (Katalog, Wahl `chooseProviders`, nur shared). Unter „Abhängigkeiten und Behälter“ ein Satz zu Fähigkeiten (`createCapabilities`, Store `capabilities`) und einer zur Naht für Nutzer-Teile: `userSlotsOf(manifest, module)` in `src/renderer/src/extensions/user-slots.ts` baut den Eintrag in `userParts`, `part(kind, name)` in `lazy.ts` lädt einen Teil des Bündels; neue Behälter für Nutzer ergänzen dort ein Feld.
- `GLOSSARY.md`, neuer Eintrag nach **Kern-Erweiterung**:
  > **Fähigkeit** (_English_: capability): Ein Dienst mit fester Schnittstelle, den der Kern erklärt (`src/shared/capabilities/`) und nutzt, wenn eine Erweiterung ihn anbietet: `message-delivery`, `agent-directory`, `worktree-view`. Der Kern kennt keinen Anbieter. Anders als ein *Beitrag* (viele, addiert) folgt sie einer Regel: ein Anbieter (der erste der Liste, die übrigen „stehen zurück“) oder viele. Anders als ein *Dienst* aus `uses` gehört sie dem Kern, nicht einer Erweiterung. Nicht zu verwechseln mit `capability_profile`, den Rechten eines **Agentenprofils**.

### Gemeinsame Dateien

- **Angefasst:**
  - `src/main/ipc/routes/all.ts`: `RouteDependencies.capabilities`, `Pick` ohne `agentDelivery`, eine Option an `switchMainPlugins` (etwa 4 Zeilen).
  - `compose.ts`: 2 Zeilen (`capabilities` aus `composeContributions` in `dependencies`).
  - `src/main/ipc/plugins/contributions.ts`: `agentDelivery` und seine Typen fallen; `reviewInbox` bleibt für 27.
  - `src/renderer/src/frame/plugin-slots.ts`: zwei Felder fallen.
  - In der Datei von `rendererPlugins` (`src/renderer/src/plugins/index.ts`) nur `closePages` und `providePluginSlots`, nicht der Satz selbst.
- **Nicht angefasst:** `corePlugins`, die Sätze `mainPlugins` und `rendererPlugins` selbst (nur die Teile der Inbox und der Worktrees und die Daten unter `src/shared/plugins/<id>/`).
- **Weiter geteilt:**
  - `src/main/ipc/plugins/define.ts`, `core-activation.ts`, `switch.ts` mit 19 (nach 19);
  - `stores/plugin-slots.ts`, `stores/user-extensions.ts`, `manifest-to-plugin.ts`, `register.ts` und `define.ts` (shared) mit 25, 28 und 29;
  - die Naht `src/renderer/src/extensions/user-slots.ts` und `PartKind` in `lazy.ts`: 26 legt die Form fest, 28, 29 und 24 ergänzen je ein Feld bzw. eine Art (Folge der Lieferung 28 → 29 → 24);
  - `src/shared/capabilities/*`, `contributions.ts`, `all.ts` (Z. 373–379) mit 27;
  - `names.ts` und `capabilities.ts` (Haupt) mit 32 und 35;
  - `manifest.ts` mit 24, 28, 29 und 35;
  - Doku und `packages/extension-api/types/**` mit 19, 25, 27 und 35.

### Risiken

- **Rollenwahl ohne Inbox:** Sie steht weiter, über die Rückfall-Vorgaben des Kerns (Offen 1). „Neue Session“ hängt in `EnvironmentDialogs.vue`, also unter `EnvironmentView`, wo `providePluginSlots()` den Store füllt. Das native Team und `NativeMailNew` hängen an Sessions der Umgebung; beim Umsetzen einmal bestätigen.
- **Wurzel aus dem Pfad:** `shown` muss auf `/<path>` enden. `ticketRef` baut beides aus denselben Teilen, und der Test belegt die Trennzeichen.
- **Reaktive Stellvertreter** im Fenster: Ein Leser, der `unavailable` vor dem Laden als „leer“ zeigt, flackert einmal. Bei Kern-Anbietern gibt es keinen Stellvertreter, nur bei Nutzern.
- **Zeilen:** `all.ts` (444) und `compose.ts` (498) wachsen um 1–2 Code-Zeilen. Vorher mit `max-lines` (400 Code-Zeilen) gegen `eslint-suppressions.json` prüfen.
- **Typenpaket:** Nennt `ExtensionModule.capabilities` die Typen der Umsetzung, zieht `AgentProfile` ins Paket. Darum vorerst `Record<string, object>` (Schritt 9).

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Agentenrolle in „Neue Session“ und im nativen Team ohne Anbieter** (Inbox aus).
   - (a) Die Wahl entfällt, ohne Ersatz. Die Vorgaben gehören zur Auswahl von Agenten der Inbox (Entscheidung 1).
   - (b) Der Kern behält eigene Vorgaben als Rückfall, wenn kein Anbieter läuft. Das hieße zwei Quellen, und `profile-presets` bliebe halb im Kern.
   - **Entschieden (Nutzer, 2026-12-18):** (b), abweichend von der Empfehlung des Plans: Der Kern behält Rückfall-Vorgaben (`CORE_DEFAULT_AGENTS` in `src/shared/agent-profiles/default-agents.ts`, Texte im Kern-Katalog `agentDefaults`), die gelten, wenn kein Anbieter von `agent-directory` läuft. Kriterium 5 („wie heute“) hält damit auch für die Rollenwahl; es gibt keinen Eintrag in `breaking-changes.md` dafür. Die zwei Quellen sind keine: Die Inbox liest die beiden Vorgaben aus dem Kern, `profile-presets` re-exportiert nur. Verworfen: (a).
2. **Hinweis in der Vorschau einer Datei eines Worktrees** (`TicketCopyPreview` mit `worktreeFile`, kein Ticket).
   - (a) Keine Ticket-Hinweise dort; der Kern zeigt den Worktree selbst mit `BoardWorktreeHint`. Das sieht aus wie heute.
   - (b) `TicketRef` bekommt einen Ort `worktree-file`. Dann ist es kein Verweis auf ein Ticket mehr.
   - (c) Gar kein Hinweis.
   - **Entschieden (Nutzer, 2026-12-18):** (a). Verworfen: (b), (c).

### Abweichungen vom Ticket

- **Kriterium 4 und `probe.test.ts`:** Die Zeilen 68, 85 und 93–99 sind `expect`-Zeilen über `contributions.agentDelivery`, Zeile 99 dazu in der alten Form `{ ok: false, failure }`, die Kriterium 1 verbietet. Sie können nicht bleiben. Sie ziehen nach `capabilities.test.ts`; sonst ändert sich in `probe.test.ts` keine `expect`-Zeile. Das ist die einzige zeilengenaue Ausnahme der Testregel (Review der Pläne, 2026-12-18). Für `workflow-actors.test.ts` und `slots.node.test.ts` hält die Regel ohne Ausnahme. Die Tests von `inbox`, `worktrees`, `switched-slots` und `use-file-views` nennt das Kriterium nicht; sie ändern ihre Zeilen zu den gestrichenen Feldern.
- **Kriterium 1, Regel der Ergebnisse:** Sie gilt für *Methoden*. Die Komponenten von `worktree-view` sind Daten des Rahmens (`object`) und keine Funktionen. Methoden im Prozess (Renderer, Kern-Anbieter) dürfen synchron antworten (`sync: true`), weil `agent-directory` reaktiv gelesen wird und `trust-exemption` (32) im synchronen Lader sitzt.
- **Kriterium 9:** `TicketRef` trägt neben Pfad, Bereich, Nummer und Ort auch `shown`, den Pfad der gezeigten Fassung (Entscheidung 7: „Pfad der gezeigten Datei“). Nur so findet die Kopie ihren Worktree aus der Antwort des Hauptprozesses (`TicketCopyPreview.test.ts:78`).
- **Mehr als drei Fähigkeiten im Ablauf:** Der Mechanismus nimmt auch eine Fähigkeit mit zwei Seiten und Komponenten (27). Eine Haupt-Fähigkeit ist mit `unavailable` und Schemas schon für den Host (35) vorbereitet.
- **Kriterium 5 und die Rollenwahl:** „Ohne Anbieter wie heute ohne Inbox“ hält für Zustellung, Agenten der Workflows, Ansicht eines Worktrees und, über die Rückfall-Vorgaben des Kerns, auch für die Rollenwahl in „Neue Session“ und im nativen Team (Offen 1, entschieden b).
- **Die drei Beschriftungen der Rollenwahl** ziehen aus dem Katalog der Inbox in den Kern (`sessionDialogs`). Sonst hinge ein Kern-Dialog am Katalog einer abschaltbaren Erweiterung (Probe „Entfernen“, 22).

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag): Rückfall-Vorgaben im Kern (Offen 1 b), Offen 2 (a), die Naht `userSlotsOf(manifest, module)` und `part(kind, name)`, `review-threads` asynchron, einheitliche Testregel, Commits in Phasen, Hinweis auf `session-tools`, `visual-check` und `design-studio.tabs`.

2026-12-19, Umsetzung (Branch `erweiterungen/26-faehigkeiten`, Basis 96096a5e9). Kriterien nicht abgehakt, `stage` unverändert.

**Gebaut:**
- Katalog `src/shared/capabilities/`: `names.ts` (`CAPABILITY_NAMES`, `OFFERED_BY`: `message-delivery` nur Kern, die beiden Renderer-Fähigkeiten `any`), `define.ts` (`defineCapability`, `method`, `CapabilityResult`, `ImplOf`), je Fähigkeit eine Datei, `choose.ts` (`chooseProviders`: erster laufender der Liste, ids entdoppelt, `standingBy`), `checked.ts` (`checkedImpl` für fremde Umsetzungen).
- Hauptprozess: `createCapabilities` (`src/main/ipc/plugins/capabilities.ts`, Folge = Liste), Stellvertreter `capabilityStandIn` in `core-activation.ts`; startet beim ersten Aufruf, Fehlstart → `unavailable`. „Antwort vor dem Start“ ist eine allgemeine Regel `beforeStart` für `idle.ownSessions` und je Fähigkeit `idle['<name>']` (Hinweis aus 19, Entscheidung 5). `agentDelivery` ist weg; `localMessage` fragt `capabilities.get('message-delivery')` (ohne Anbieter und bei `unavailable` reject, `uncertain` → unbekannt). `reviewInbox` bleibt für 27.
- Fenster: Store `capabilities` (`get`, `all`, `standingBy`), Teile mit Fähigkeiten im Store `plugin-slots` (`known`; `userParts` nach `register.failed` gefiltert, Hinweis aus 25). „steht zurück“ / „standing by“ in der Liste der Erweiterungen (`withStandingBy`).
- Inbox: `capabilities: ['message-delivery', 'agent-directory']`; Worktrees: `['worktree-view']`. Nennen die Daten eine Fähigkeit, verlangt der Typ die Umsetzung im Teil (`OfferedPart` in beiden `define…Plugin`).
- Rollenwahl: `CORE_DEFAULT_AGENTS` + Katalog `agentDefaults` (Offen 1 b), `useAgentDefaults`/`useAgentProfiles`; Beschriftungen nach `sessionDialogs`. `profile-presets` liest die Vorgaben aus dem Kern; `defaultAgents`/`DefaultAgent` dort entfallen (kein Leser mehr). Der Clickdummy `Chief.vue` liest `useAgentDefaults`; sein `except` (followUp 26) in `plugin-removal.json` ist entfernt.
- `TicketRef` (`src/shared/workflow/ticket-ref.ts`) für `ticketHints` aus Board, Details und Kopie; `TicketWorktreeHint.vue` liest den Worktree selbst (`shownRoot` gegen den Ordner des Fensters). Offen 2 (a): Vorschau einer Datei eines Worktrees zeigt `BoardWorktreeHint` aus dem Kern, ohne Hinweise der Erweiterungen; dafür steht `BoardWorktreeHint.vue` nicht mehr unter den eigenen Dateien der Worktrees in `plugin-removal.json` (der Kern nutzt sie).
- Nutzer: Manifest-Feld `capabilities` (unbekannt oder Haupt → `invalid-manifest`, Pfad `capabilities`), `manifestToPlugin` reicht es durch, `lazy.ts` `part(kind, name)` mit `PartKind = 'capabilities'`, `ExtensionModule.capabilities` (Typenpaket neu geschrieben), Naht `userSlotOf` in `src/renderer/src/extensions/user-slots.ts` (Stellvertreter: `sync` → `unavailable` bis geladen, dann reaktiv; async wartet; Komponenten asynchron). Der Store `user-extensions` füllt `userParts`.
- Doku: `GLOSSARY.md` (Fähigkeit), `docs/howto/neue-kern-erweiterung.md` (Abschnitt „Fähigkeiten“), `docs/erweiterungs-api.md`, `docs/architecture.md`, Architektur §3/§5, `docs/breaking-changes.md`.

**Abweichungen:**
- Naht heißt `userSlotOf(plugin, load, { log, reactivity })` statt `userSlotsOf(manifest, module)`: Der Teil entsteht vor dem Laden aus dem `UserPlugin`; Vue (Zelle, `defineAsyncComponent`) gibt der Store, weil ein reines Modul unter `extensions/` Vue nicht importieren darf (ESLint). Eine eigene Datei `user-capabilities.ts` gibt es nicht; der Stellvertreter steht in `user-slots.ts`.
- `useAgentProfiles` steht in `use-agent-defaults.ts`.
- `profile-presets` re-exportiert `defaultAgents`/`DefaultAgent` nicht (Plan: „re-exportiert nur“): Es gibt keinen Leser mehr, fallow meldete den Export als unbenutzt. Die Inbox liest die beiden Vorgaben über `CORE_DEFAULT_AGENTS` (`satisfies readonly ProfilePreset[]`) und den Katalog `agentDefaults`.
- `TicketWorktreeHint` vergleicht die Wurzel erst exakt mit dem Ordner des Fensters, dann mit `sameFolder`.
- `all.ts`: die Optionen an `switchMainPlugins` als Variable (`max-lines` 400).
- Pfade aus `TicketRef` werden mit `sameFolder` und der Plattform des Hosts verglichen; der Test setzt den Host auf `linux`.

**Testregel, zeilengenau (Basis 96096a5e9):**
- `tests/unit/main/ipc/plugins/probe.test.ts`: Beitrag `agentDelivery` der Probe (Z. 47) weg; `expect` Z. 72–75 (Zustellung im Probe-Fall) und Z. 89 (abgeschaltet `undefined`) weg; der Fall Z. 92–104 „die Zustellung für den Kern (erweiterungen/18)…“ zieht nach `capabilities.test.ts` („zwei Anbieter: der erste gilt, dann der zweite“, ohne die alte Form `{ ok: false, failure }`). Das ist die Ausnahme des Plans (dort als Z. 68, 85, 93–99 gezählt).
- `tests/unit/main/ipc/plugins/core-activation.test.ts`: Z. 95 (`agentDelivery … toBeUndefined`) weg, Titel Z. 92 ohne `agentDelivery`; der Fall Z. 118–134 „startet die Zustellung nicht, gibt sie undefined…“ ersetzt der Fall „ein Start, der wirft, antwortet unavailable und steht als load-failed“ in `capabilities.test.ts`. Grund: Das Feld gibt es nicht mehr.
- `tests/unit/main/ipc/plugins/inbox.test.ts`: in der Liste der Beiträge (Z. 105) fällt `'agentDelivery'`, Titel ohne „Zustellung“; neuer Fall für `message-delivery`.
- `tests/unit/renderer/src/plugins/inbox.node.test.ts` Z. 21: `agentProfiles` → `capabilities?.['agent-directory']?.profiles`.
- `tests/unit/renderer/src/plugins/worktrees.node.test.ts` Z. 19, 27, 29: `worktreeView` → `capabilities['worktree-view']` (über `slotsByPlugin`).
- `switched-slots.node.test.ts` Z. 33 und `worktrees.switched.node.test.ts` Z. 29: nur der Helfer `filled()` liest den Store `capabilities`; keine `expect`-Zeile geändert.
- `use-file-views.node.test.ts`: nur die Felder des Helfers; `extension-tools.test.ts`: Manifest der Probe mit `capabilities: []`; `workflow-actors.test.ts`: nur der Aufbau (Fähigkeit statt Beitrag), keine `expect`-Zeile.
- Neue Fälle in bestehenden Dateien: `manifest.test.ts`, `lazy.test.ts`, `offline.test.ts`, `extension-view.node.test.ts`, `TicketCopyPreview.test.ts`.

**Prüfungen (HEAD; die Commits einzeln wurden nicht geprüft):**
- Typprüfungen `tsc -p tsconfig.node.json`, `vue-tsc -p tsconfig.web.json`, `tsc -p tests/e2e/tsconfig.e2e.json`: grün.
- Unit (`MINIMAP_TEST_WORKERS=2…4`): neue und betroffene Dateien in `node`, `renderer-node`, `dom` grün (u. a. `tests/unit/shared/capabilities/*`, `main/ipc/plugins/*` 211 + 3 übersprungen, `main/app/workflow-actors`, `renderer/src/plugins/*` inkl. `slots.node.test.ts`, Stores, Dialoge, Native*, TicketDetails, TicketCopyPreview, WorkflowBoard, Workflows, EnvironmentView.worktree*, Erweiterungsliste). Rot und schon auf der Basis 96096a5e9 rot: `extension-trust.test.ts` (EPERM symlink unter Windows), `components/frame/plugin-area.test.ts` (Hook-Zeitüberschreitung, auf der Basis gegengeprüft).
- Lint: `zone-der-erweiterungen`, `ergebnisformen`, `core-glieder`, `plugin-removal-list`, `typenpaket` (nach `MINIMAP_API_TYPES=write`) grün. `feste-texte` rot mit denselben 8 Funden wie auf der Basis (`core-activation.ts` Kanal/serve, `core-context.ts`, `define.ts` „läuft nicht“; auf der Basis gegengeprüft), kein neuer.
- oxlint und ESLint auf den geänderten Dateien: grün (`all.ts` mit `max-lines`, `user-slots.ts` ohne Vue).
- `npm run format`; `npm run quality:change -- --base 96096a5e9`: „No introduced issues“; 5 geerbte Komplexitätsfunde (CRAP geschätzt: `use-native-team.ts` inspect/ready/discover/launch, `inbox.test.ts` Fall „Übersicht der Startseite“, Funktionen unverändert).
- Probe „Entfernen“ (nach Commit): `system-monitor` grün; `worktrees` grün (630907c4e; davor rot nur durch den neuen `TicketWorktreeHint.test.ts`, der nun unter den eigenen Dateien der Worktrees steht); `inbox` rot, Exit 1, wie auf der Basis, aber 19 statt 24 fremde Dateien unter `src/` plus Chief.vue (22, Ergebnis): Rollenwahl, natives Team, `NativeMail*` und `Chief.vue` brechen nicht mehr. Es bleiben 4 Nutzer im Kern aus der Prüf-Domäne (`stores/review-chat.ts`, `ReviewChatComposer.vue`, `ReviewChatMessage.vue`, `ReviewWaiting.vue`), die 27 löst, und 15 Dateien mit Namen der Inbox, die noch außerhalb ihrer Liste stehen (`stores/inbox*.ts` ×5, fünf unter `components/agent-inbox/`, `agent-inbox/profiles.ts`, `main/agent-inbox/{delivery-turn,handoff,jobs,mcp-write}.ts`); die löst 27 nicht, sie gehören in die eigenen Dateien der Inbox oder in einen Umbau (Befund aus 22, offen).

**Nicht gelaufen:** `npm run check`, `npm run check:fast`, E2E (auch nicht `test:e2e:kern`; Kriterium 4 darum nur teilweise belegt), Live-Prüfung der Rollenwahl und der Ansicht eines Worktrees.

**Nacharbeit nach dem Review, Runde 1 (2026-12-19):**
- Angekündigte Fähigkeit fehlt im Bündel: `part` gibt `unknown-part`, oder `checkedImpl` gibt keine Umsetzung (Komponente fehlt). Dann markiert der Store `user-extensions` die Erweiterung als fehlgeschlagen (`load-failed`) und schreibt einen Protokolleintrag (`invalid(id, name)`), und der nächste Anbieter gilt. Lädt das Bündel nicht oder läuft die Erweiterung nicht, meldet das wie bisher `withStarted`. Das Manifest hat einen neuen Befund `capabilities`, wenn Fähigkeiten ohne `renderer` stehen (Fixture `ungueltig/faehigkeit-ohne-renderer.json`). Tests: `user-slots.node.test.ts` (meldet einmal, nicht beim Ladefehler), `user-extensions.capabilities.node.test.ts` (erste ohne Fähigkeit im Bündel → `load-failed`, die zweite liefert), `manifest.test.ts`.
- Zweiter Schutz: `register.test.ts` (Nutzer mit `message-delivery` → `invalid-manifest`), `manifest-to-plugin.test.ts` (Befund `plugin-capability`, ein Kern mit unbekanntem Namen wirft in `checkedPlugins`).
- `workflow-actors.test.ts`: Der Anbieter antwortet `unavailable` → `reject`.
- `core-activation.ts`: `idle` gibt `{ answer }` oder nichts. Die Antworten vor dem Start einer Fähigkeit entstehen höchstens einmal und erst bei einer Frage vor dem Start, nach dem Start nie (Test in `capabilities.test.ts`). Der Kopf von `beforeStart` nennt `ownSessions` und die Haupt-Fähigkeiten.
- `checkedMethod`: Eine ungültige Antwort oder ein Wurf kommt einmal je Methode und Ladung ins Protokoll.
- `worktree-view.ts`: Der Kopf beschreibt jetzt das Verhalten. Geht eine Kern-Erweiterung aus, schließt die Ansicht. Geht eine Nutzer-Erweiterung aus, bleibt sie offen als gefiltertes Raster.
- `TicketWorktreeHint.test.ts`: Die Orte `board`, `details` und `copy` sind je ein Fall. `NewAgentOptions.test.ts`: ein Fall „ohne Inbox die Rückfall-Vorgaben des Kerns“. Den Kopf in `GLOSSARY.md` habe ich auf „**Fähigkeit**“ gekürzt und die Zeilenangabe für `core-activation.test.ts` auf 118–134 berichtigt.
- Testregel: Zwei `expect`-Zeilen in bestehenden Dateien sind geändert, beide in Dateien aus Runde 1 dieses Tickets:
  - `user-slots.node.test.ts`: Im Fall „eine Antwort, die nicht zum Schema passt“ ist `expect(log.error).toHaveBeenCalled()` jetzt `toHaveBeenCalledOnce()`, mit einem zweiten Aufruf davor. Das ist die verlangte strengere Prüfung.
  - `capabilities.node.test.ts`: Die Manifeste der Proben tragen `renderer`, weil sie ohne `renderer` jetzt ungültig sind. Keine `expect`-Zeile ist geändert.

- 2026-12-21, Abhaken: Kriterien 1–10 angehakt, `stage: verify`. Belege auf fa5c27469: `tests/unit/shared/capabilities/catalog.test.ts` (mit `@ts-expect-error`), Greps nach `agentDelivery`/`agentProfiles`/`worktreeView`, `agent-inbox/profile-presets` und `:ticket="{ worktree` ohne Treffer; die drei genannten Tests vorhanden, entfernt sind nur die erlaubten `agentDelivery`-Zeilen in `probe.test.ts`; mit/ohne Anbieter in `main/ipc/plugins/capabilities.test.ts`, `stores/capabilities.node.test.ts`, `worktrees.switched.node.test.ts`; zwei Anbieter und Nutzer-Anbieter in `capabilities.node.test.ts`, Wort in de/en; Pfad `capabilities` in `manifest.test.ts` und `offline.test.ts`; `TicketWorktreeHint.test.ts`; „Fähigkeit“ in den vier Dateien, `capability_profile` im Glossar-Eintrag. CI-Lauf 50871030690 (Versuch 2): Unit-Tests, CI grün und E2E (Linux, ganze Suite statt nur Kern) grün. Offen: nichts.
