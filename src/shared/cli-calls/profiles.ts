/**
 * Die Abbildung der Berechtigungsprofile im Aufrufkatalog (cli-aufrufe/28, ADR 0045, Q10 und Q16): was jedes Profil je
 * Anbieter und Weg setzt, als Einträge mit `profile`. Die Wege nehmen ihre Tabelle als `profiles`; die Zusammensetzung
 * legt die Werte des gewählten Profils vor die Werte je Aufruf, und die Prüfungen der Adapter (Modus im `init`,
 * Werkzeuge, Rückmeldung von Codex) lesen dieselben Werte. Das Ergebnis ist Argument für Argument aufgezeichnet
 * (`fixtures/cli-aufrufe/`). Einträge, die in `read-only` Schreiben sperren, sind `protocol` (Q16: nicht einstellbar);
 * die übrigen sind `policy` und lassen sich je Weg in `cli-calls.json` ändern (`profile-overrides.ts`, cli-aufrufe/29).
 */
import { protectedRules } from '../local-agent/protected-entries'
import type {
  CallValue,
  CallValues,
  ChosenProfile,
  ProfileEntry,
  ProfileId,
  ProfileSource,
  UnattendedRule
} from './types'
import { jsonValue as json, listValue, textValue } from './values'

type Value = CallValue | ProfileSource
const text = (value: string): CallValue => ({ value })
const absent = 'absent'

/** Die Einträge eines Profils in der Folge der Werte; `read-only` ist immer `protocol`. */
function rows(profile: ProfileId, values: Readonly<Record<string, Value>>, shell?: true): ProfileEntry[] {
  const role = profile === 'read-only' ? 'protocol' : 'policy'
  return Object.entries(values).map(([entry, value]) => ({ profile, entry, role, value, ...(shell && { shell }) }))
}

/** Diese Einträge sind in jedem Profil fest: Die Prüfung beim `init` erwartet sie (Q47, Werkzeuge des Chats). */
const fixedEntries = (entries: readonly string[], table: readonly ProfileEntry[]): ProfileEntry[] =>
  table.map((row) => (entries.includes(row.entry) ? { ...row, role: 'protocol' } : row))

const readTools = 'Read,Glob,Grep,AskUserQuestion'
const write = ['Edit', 'Write']
const all = [...write, 'Bash']

/**
 * Claude-Chat (`claude.chat`): Modus, Werkzeuge, gesperrte Werkzeuge und die Regeln in `--settings`. Modus und
 * Werkzeuge müssen im `init` zurückkommen, `tools` ist darum fest (Q47); `full` belegt dazu `--allow-dangerously-skip-permissions` und nimmt `--restricted` weg
 * (`dropWith` im Weg). Mit der Unterwahl `shell` fragt `approval` auch vor Befehlen.
 */
export const CLAUDE_CHAT_PROFILES: readonly ProfileEntry[] = fixedEntries(
  ['tools'],
  [
    ...rows('read-only', {
      tools: text(readTools),
      'disallowed-tools': text('Bash,Edit,Write'),
      'permission-mode': text('default'),
      'permissions-ask': json([]),
      'permissions-deny': json(['Bash', ...write])
    }),
    ...rows('approval', {
      tools: text([readTools, ...write].join(',')),
      'disallowed-tools': text('Bash'),
      'permission-mode': text('default'),
      'permissions-ask': json(write),
      'permissions-deny': json(['Bash'])
    }),
    ...rows(
      'approval',
      {
        tools: text([readTools, ...all].join(',')),
        'disallowed-tools': absent,
        'permissions-ask': json(all),
        'permissions-deny': json([])
      },
      true
    ),
    ...rows('workspace', {
      tools: text([readTools, ...write].join(',')),
      'disallowed-tools': text('Bash'),
      'permission-mode': text('acceptEdits'),
      'permissions-ask': json([]),
      'permissions-allow': json(write),
      'permissions-deny': json(['Bash'])
    }),
    ...rows('full', {
      tools: text([readTools, ...all].join(',')),
      'permission-mode': text('bypassPermissions'),
      'allow-dangerously-skip-permissions': 'present',
      'permissions-ask': json([]),
      'permissions-allow': json(all),
      'permissions-deny': json([])
    })
  ]
)

/** Nur Arbeitsordner, in jedem Profil außer Turn-`full`. */
const insideOnly = { blockReadsOutsideWorkingDirectories: true, blockWritesOutsideWorkingDirectories: true }
const ownFolder = json(insideOnly)
/** `workspace` im Turn: dazu die Einträge, die niemand ohne Aufsicht ändert; `hooks`: die aus `core.hooksPath`. */
export const workspacePermissions = (hooks: readonly string[] = []): CallValue =>
  json({ ...insideOnly, deny: protectedRules(hooks) })

/**
 * Agenten-Turn Claude (`claude.turn`): `read-only`, `workspace`, `full` (niemand fragt im Turn). `full` nimmt die
 * Regeln aus `settings.json` des Nutzers zur Laufzeit, als Wert mit Quelle „Nutzerregeln“, und kein `--tools`.
 */
export const CLAUDE_TURN_PROFILES: readonly ProfileEntry[] = [
  ...rows('read-only', { 'permission-mode': text('plan'), permissions: ownFolder, tools: text('Read,Glob,Grep') }),
  ...rows('workspace', {
    'permission-mode': text('acceptEdits'),
    permissions: workspacePermissions(),
    tools: text('Read,Glob,Grep,Edit,Write')
  }),
  ...rows('full', { 'permission-mode': text('dontAsk'), permissions: { source: 'user-rules' } })
]

/** Werte, die das Protokoll prüft oder die nur lesend gezeigt werden: in jedem Profil fest (cli-aufrufe/29, Q16). */
const fixed = (table: readonly ProfileEntry[]): ProfileEntry[] => table.map((row) => ({ ...row, role: 'protocol' }))

/**
 * `claude --bg` im Dialog „Neue Session“ in der PTY (`claude.terminal`, Q16). Claudes übrige Modi (`auto`, `dontAsk`)
 * sind Werte, auf die eine Abbildung dort geändert werden kann (cli-aufrufe/29), keine eigenen Profile.
 */
export const CLAUDE_BACKGROUND_PROFILES: readonly ProfileEntry[] = [
  ...rows('read-only', { 'permission-mode': text('plan') }),
  ...rows('approval', { 'permission-mode': text('manual') }),
  ...rows('workspace', { 'permission-mode': text('acceptEdits') }),
  ...rows('full', { 'permission-mode': text('bypassPermissions') })
]

/**
 * Dieselbe Abbildung für `claude --bg` über Pipes (`claude.background`), dort fest (Q28): keine eigene Abweichung.
 * Die Werte kommen mit den Abweichungen aus `claude.terminal` (`profilesFrom`, Q44), damit jeder Dialogstart, über
 * Pipes wie im Terminal, denselben Modus nimmt. Eine Antwort an die Session
 * übernimmt ihn, wie Claude ihn gespeichert hat (agent-inbox/62).
 */
export const CLAUDE_BACKGROUND_START_PROFILES: readonly ProfileEntry[] = fixed(CLAUDE_BACKGROUND_PROFILES)

/**
 * `claude --bg` des Autopiloten (`claude.autopilot`, Q45): eine eigene Abbildung, damit die Vorgabe `workspace` wie
 * vorher `auto` setzt. Kein `full`: Der Autopilot startet nie mit „Alles erlauben“ (always-on-agents Q15), und ohne
 * Klick fragt niemand nach (Q11).
 */
export const CLAUDE_AUTOPILOT_PROFILES: readonly ProfileEntry[] = [
  ...rows('read-only', { 'permission-mode': text('plan') }),
  ...rows('approval', { 'permission-mode': text('manual') }),
  ...rows('workspace', { 'permission-mode': text('auto') })
]

/**
 * Die Modi zur Wahl je Weg, Feld `modes` neben der Abbildung (Q41): Claude im Chat und im Turn, `claude --bg` mit
 * `manual` statt `default` (Q16), `agy` mit eigenen Namen. Jeder Modus der Abbildung steht darin.
 */
export const CLAUDE_MODES = ['plan', 'default', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions'] as const
export const CLAUDE_BACKGROUND_MODES = [
  'plan',
  'manual',
  'acceptEdits',
  'auto',
  'dontAsk',
  'bypassPermissions'
] as const
/** Der Autopilot ohne `bypassPermissions` (always-on-agents Q15). */
export const CLAUDE_AUTOPILOT_MODES = CLAUDE_BACKGROUND_MODES.filter((mode) => mode !== 'bypassPermissions')
/**
 * Der Start ohne Klick nie mit `bypassPermissions`, auch nicht aus einer Abweichung; blendet die Claude-Konfiguration
 * `auto` aus, „Änderungen annehmen“ (always-on-agents Q15).
 */
export const CLAUDE_UNATTENDED: UnattendedRule = {
  entry: 'permission-mode',
  never: { bypassPermissions: 'auto' },
  hidden: { auto: 'acceptEdits' }
}
export const ANTIGRAVITY_MODES = ['plan', 'accept-edits', 'auto'] as const

/** `agy --mode` im Turn und mit `-i` (Q16): `read-only`, `workspace`, `full`. */
export const ANTIGRAVITY_PROFILES: readonly ProfileEntry[] = [
  ...rows('read-only', { mode: text('plan') }),
  ...rows('workspace', { mode: text('accept-edits') }),
  ...rows('full', { mode: text('auto') })
]

const readOnlySandbox = { type: 'readOnly', networkAccess: false }
/** Mit Shell stellt Codex Anfragen auch im Leseprofil, und Minimap lehnt sie dort stets ab; der Thread wie der Turn (Q43). */
const askWithShell = (profile: ProfileId) =>
  rows(profile, { 'thread-approval-policy': json('untrusted'), 'turn-approval-policy': json('untrusted') }, true)
const readOnlyTurn = (profile: ProfileId) => [
  ...rows(profile, {
    'thread-sandbox': json('read-only'),
    'thread-approval-policy': json('never'),
    'turn-approval-policy': json('never'),
    'turn-sandbox-policy': json(readOnlySandbox)
  }),
  ...askWithShell(profile)
]

/** Schreiben nur im Arbeitsordner, ohne Netz; `writableRoots` setzt der Turn (`codexTurnPolicy`). */
const writeSandbox = {
  type: 'workspaceWrite',
  writableRoots: [],
  networkAccess: false,
  excludeTmpdirEnvVar: true,
  excludeSlashTmp: true
}
const workspaceTurn = (profile: ProfileId) =>
  rows(profile, {
    'thread-sandbox': json('workspace-write'),
    'thread-approval-policy': json('never'),
    'turn-approval-policy': json('never'),
    'turn-sandbox-policy': json(writeSandbox)
  })

/**
 * Codex-Chat (`codex.chat`): `sandbox` und `approvalPolicy` des Threads (Q43) und `approvalPolicy` und `sandboxPolicy`
 * je Turn, Art `rpc`, nur lesend (Q7). `workspace` und `full` („Ohne Rückfragen“, Q31) schreiben nur im Arbeitsordner
 * und fragen nie, auch mit Shell. `approval` liest nur und fragt nur mit Shell. Die Laufzeit
 * bietet `full` nicht an (`adapters/codex/runtime.ts`); die Zeile gilt für die Vorschau. Fest, weil Codex die Werte
 * zurückmelden muss (`runtime.ts`).
 */
export const CODEX_CHAT_PROFILES: readonly ProfileEntry[] = fixed([
  ...readOnlyTurn('read-only'),
  ...readOnlyTurn('approval'),
  ...workspaceTurn('workspace'),
  ...workspaceTurn('full')
])

/**
 * `read-only` und `workspace` ohne Shell (agent-inbox/17): Erlaubnisregeln des Nutzers führten Befehle außerhalb der
 * Sandbox aus, und die Sandbox von Codex begrenzt das Lesen nicht. Lesen, Finden und Suchen gibt stattdessen der
 * MCP-Server „folder“, nur im Ordner. Auch ab, was Claude in diesen Profilen nicht hat: Unteragenten, Ziele, Bilder
 * erzeugen, Skills (sie liegen außerhalb des Ordners). Auch in `workspace` schreibt nur dieser Server: Die Sandbox ließe
 * Codex mit `apply_patch` Dateien ändern, die später Code ausführen, und kennt dafür keine eigene Grenze (agent-inbox/61).
 */
const folderToolsOnly = (profile: ProfileId) =>
  rows(
    profile,
    Object.fromEntries(
      [
        'features.shell_tool',
        'features.view_image',
        'features.image_generation',
        'features.goals',
        'agents.enabled',
        'skills.include_instructions',
        'skills.bundled.enabled'
      ].map((name) => ['config.' + name, json(false)])
    )
  )

/** Der Thread liest immer nur: Öffnet er schreibend, trägt Codex den Ordner beim Nutzer als vertraut ein (gemessen). */
const inboxSandbox = (profile: ProfileId, turn: object) =>
  rows(profile, {
    'thread-sandbox': json('read-only'),
    'thread-approval-policy': json('on-request'),
    'turn-approval-policy': json('on-request'),
    'turn-sandbox-policy': json(turn)
  })

/**
 * Agenten-Turn Codex (`codex.turn`, agent-inbox/17): `read-only`, `workspace`, `full`, stets ohne Netz und mit
 * Sandbox. Codex fragt, sobald es die Sandbox verlassen will; niemand antwortet, darum lehnt Minimap ab und der Turn
 * endet mit `permission-required`. `full` hat die Shell und die Regeln des Nutzers aus Codex, wie `full` bei Claude die
 * aus dessen Einstellungen; eine Stufe ohne Sandbox gibt es für Turns ohne Aufsicht nicht. Fest, weil Codex die Werte
 * zurückmelden muss.
 */
export const CODEX_TURN_PROFILES: readonly ProfileEntry[] = fixed([
  ...inboxSandbox('read-only', readOnlySandbox),
  ...folderToolsOnly('read-only'),
  ...inboxSandbox('workspace', readOnlySandbox),
  ...folderToolsOnly('workspace'),
  ...inboxSandbox('full', writeSandbox)
])

/**
 * Ollama (Q16): welche Werkzeuge angeboten werden, nach ihrer Freigabe (`none`, `required`), ohne Weg mit Prozess.
 * `read-only` bietet nur die ohne Freigabe, `approval` alle; Shell und die übrigen Profile gibt es nicht. Nur lesend.
 */
export const OLLAMA_PROFILES: readonly ProfileEntry[] = fixed([
  ...rows('read-only', { tools: { value: ['none'] } }),
  ...rows('approval', { tools: { value: ['none', 'required'] } })
])

/**
 * Agenten-Turn über Ollama (agent-inbox/61): die Ordnerwerkzeuge, in `workspace` auch schreibend, nie eine Shell. `full`
 * folgt bei den anderen den Regeln des Nutzers in deren Programm; Ollama hat keine, darum gibt es das Profil nicht.
 */
export const OLLAMA_TURN_PROFILES: readonly ProfileEntry[] = fixed([
  ...rows('read-only', { tools: { value: ['read'] } }),
  ...rows('workspace', { tools: { value: ['read', 'write'] } })
])

/** Die Profile, die eine Abbildung anbietet, in ihrer Folge. */
export const offeredProfiles = (table: readonly ProfileEntry[]): ProfileId[] => [
  ...new Set(table.map((row) => row.profile))
]

/** Die Einträge des Profils: erst die ohne, dann die mit Shell; ohne Einträge bietet der Weg das Profil nicht an. */
function chosenRows(table: readonly ProfileEntry[], chosen: Pick<ChosenProfile, 'id' | 'shell'>) {
  const own = table.filter((row) => row.profile === chosen.id)
  return [...own.filter((row) => !row.shell), ...own.filter((row) => row.shell && chosen.shell)]
}

/**
 * Die Werte eines Profils, die geprüften Abweichungen darüber (cli-aufrufe/29): `changed` für die Zeilen ohne Shell,
 * `shellChanged` für die mit (Q42). `undefined` für ein Profil, das der Weg nicht anbietet, oder fehlende Nutzerregeln,
 * die keine Abweichung ersetzt.
 */
export function profileValues(
  table: readonly ProfileEntry[],
  chosen: ChosenProfile,
  changed: CallValues = {},
  shellChanged: CallValues = {}
): CallValues | undefined {
  const chosenOnes = chosenRows(table, chosen)
  if (!chosenOnes.length) return undefined
  const values: Record<string, CallValue> = {}
  for (const { entry, value, shell } of chosenOnes) {
    const own = (shell ? shellChanged : changed)[entry]
    if (own !== undefined) values[entry] = own
    else if (typeof value === 'string' || !('source' in value)) values[entry] = value
    else if (chosen.userRules === undefined) return undefined
    else values[entry] = { value: chosen.userRules }
  }
  return values
}

/** Der Text eines Eintrags im Profil, für Prüfungen der Adapter; `undefined` ohne Wert oder ohne das Profil. */
export function profileText(
  table: readonly ProfileEntry[],
  chosen: Pick<ChosenProfile, 'id' | 'shell'>,
  entry: string
): string | undefined {
  return textValue(chosenRows(table, chosen).findLast((row) => row.entry === entry)?.value)
}

/** Die Liste eines Eintrags im Profil; `undefined` ohne Liste oder ohne das Profil. */
export function profileList(
  table: readonly ProfileEntry[],
  id: ProfileId,
  entry: string
): readonly string[] | undefined {
  return listValue(chosenRows(table, { id }).findLast((row) => row.entry === entry)?.value)
}
