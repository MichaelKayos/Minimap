/**
 * Der Dev-Browser aus der Session (agent-driven-interactions/61, E13): die drei Werkzeuge des Servers „studio“
 * `open_dev_browser`, `dev_status` und `dev_close` mit ihren Eingaben, der Stand einer Bindung, wie der Agent ihn
 * sieht, und die Fähigkeit je Anbieter. Rein, ohne Electron und ohne Zeit.
 *
 * Kein Werkzeug nimmt eine Adresse oder einen Pfad: Das Ziel ist ein registrierter Prototyp der Session, bei genau
 * einem ohne Angabe. Unbekannte Felder (etwa `url`, `path`) sind `invalid`. Öffnen gibt keine Prüffreigabe (die
 * wählt der Nutzer, 62); der Stand nennt nur Kennung, Prototyp, Umfang und Frist, nie Eingaben oder Inhalte.
 */
import { providerOfInstance } from '../accounts/instance'
import * as v from 'valibot'
import { checkCapability, type CheckScope } from './check-tab'
import type { Session } from '../session'
import type { ResultWay } from './handoff'
import { isStudioId } from './ids'

// `dev_feedback` (agent-driven-interactions/63): Abruf der gesendeten Hinweise, ohne Prüffreigabe.
export const DEV_TOOL_NAMES = ['open_dev_browser', 'dev_status', 'dev_close', 'dev_feedback'] as const
export type DevTool = (typeof DEV_TOOL_NAMES)[number]

export const isDevTool = (name: string): name is DevTool => (DEV_TOOL_NAMES as readonly string[]).includes(name)

/** Die Kennung einer Ansicht: `dv-` und eine kurze Zahl je Lauf der App. */
const VIEW_ID = /^dv-\d{1,9}$/
export const devViewId = (counter: number): string => `dv-${counter}`

const sessionId = v.optional(v.pipe(v.string(), v.maxLength(200)))
const prototype = v.pipe(
  v.string(),
  v.check((value) => isStudioId('pr', value))
)

export const devInputSchemas = {
  open_dev_browser: v.strictObject({ sessionId, prototype: v.optional(prototype) }),
  dev_status: v.strictObject({ sessionId }),
  dev_close: v.strictObject({ sessionId, view: v.optional(v.pipe(v.string(), v.regex(VIEW_ID))) }),
  dev_feedback: v.strictObject({
    sessionId,
    view: v.optional(v.pipe(v.string(), v.regex(VIEW_ID))),
    after: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(999_999_999)), 0)
  })
} satisfies Record<DevTool, v.GenericSchema>
export type DevInput<T extends DevTool> = v.InferOutput<(typeof devInputSchemas)[T]>
/** Ein Aufruf als Paar aus Werkzeug und seiner geprüften Eingabe: `switch (call.tool)` engt die Eingabe ein. */
export type DevCall = { [T in DevTool]: { tool: T; input: DevInput<T> } }[DevTool]

const own = {
  sessionId: { type: 'string', description: 'Your own session ID, if you know it. Only compared, never trusted.' }
}

/** Die Werkzeuge für `tools/list`, von Hand wie `devInputSchemas`. */
export const devToolList = [
  {
    name: 'open_dev_browser',
    description:
      'Opens the Minimap prototype assigned to your session in the dev browser, or brings back the view it already has. No URL or path: with several assigned prototypes, name one by its ID (pr-…). Opening grants no check access; the user chooses that.',
    inputSchema: {
      type: 'object',
      properties: { ...own, prototype: { type: 'string', description: 'The prototype ID (pr-…) to open.' } },
      additionalProperties: false
    }
  },
  {
    name: 'dev_status',
    description: 'Lists your open dev browser views: view ID, prototype, check scope and deadline.',
    inputSchema: { type: 'object', properties: own, additionalProperties: false }
  },
  {
    name: 'dev_close',
    description:
      'Ends your access to the dev browser: your check access ends, the user keeps their own view. Without view, all of yours.',
    inputSchema: {
      type: 'object',
      properties: { ...own, view: { type: 'string', description: 'The view ID (dv-…) from open_dev_browser.' } },
      additionalProperties: false
    }
  },
  {
    name: 'dev_feedback',
    description:
      'Lists the notes the user explicitly sent to your session for this prototype, oldest first, at most 20. Pass after as the last ID you processed; IDs stay the same on repeated calls.',
    inputSchema: {
      type: 'object',
      properties: {
        ...own,
        view: { type: 'string', description: 'The view ID (dv-…); needed with several views.' },
        after: { type: 'integer', minimum: 0, description: 'The last note ID you processed, 0 at first.' }
      },
      additionalProperties: false
    }
  }
] as const

/**
 * Eine Ansicht, wie `open_dev_browser` und `dev_status` sie nennen: Kennung, Prototyp, Umfang der Prüffreigabe
 * (`none` ohne aktive) und ihre Frist (ISO), sonst nichts.
 */
export interface DevView {
  view: string
  prototype: string
  scope: CheckScope | 'none'
  expiresAt?: string | undefined
}

/** Warum der Einstieg des Nutzers (Terminal, Interaktionsrahmen) kein Ziel hat. */
export const DEV_TARGET_REASONS = ['no-prototype', 'ambiguous-prototype', 'foreign-session', 'no-environment'] as const
export type DevTargetProblem = (typeof DEV_TARGET_REASONS)[number]

/**
 * Ob der Agent der Session den Dev-Browser über den Server „studio“ bedienen kann, nach seinem Anbieter: dieselbe
 * Fähigkeit „MCP“ wie der Prüftab (N15), mit demselben Grund. `via` sagt, ob die Session das Werkzeug hat (aus dem
 * Studio gestartet, Grant dieses Laufs); ohne Angabe zählt nur der Anbieter. Claude nativ bedient ihn noch nicht, und
 * eine native Session bekommt keinen Prototyp zugeordnet (`receivesStudioFeedback`).
 */
export function devProviderCapability(session: Partial<Pick<Session, 'kind' | 'providerId'>>, via?: ResultWay) {
  const instance = providerOfInstance(session.providerId ?? 'claude')
  const provider =
    instance === 'antigravity'
      ? 'antigravity'
      : session.kind === 'native'
        ? 'claude-native'
        : instance === 'claude'
          ? 'claude-terminal'
          : 'codex'
  return checkCapability(provider, via ?? { kind: 'tool' })
}
