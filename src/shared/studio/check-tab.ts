/**
 * Der Prüftab (design-studio/20, Q19, S4, S10, N15, Konzept §8): Umfang und
 * Dauer der Freigabe, die Werkzeuge des Servers „studio“ für den Prüftab mit
 * ihren Eingaben, die App-geprüften Belege und die Fähigkeit je Anbieter. Rein,
 * ohne Electron und ohne Zeit (die kommt von außen).
 *
 * „Nur beobachten“ erlaubt Ausschnitt, Erwartung und Aufnahme der Prüfseite;
 * „Lesen und testen“ dazu Routen derselben Herkunft, Klicks, einfache Textfelder,
 * Auswahllisten, Scrollen und die Breite des Prüftabs (agent-driven-interactions/62).
 * Ein anderer Umfang ist eine neue Freigabe.
 */
import * as v from 'valibot'
import type { ViewportSize } from '../browser'
import { isStudioId } from './ids'

const CHECK_SCOPES = ['observe', 'test'] as const
export type CheckScope = (typeof CHECK_SCOPES)[number]
export const checkScopeSchema = v.picklist(CHECK_SCOPES)

/** So lange gilt eine Freigabe höchstens (Konzept §8, S10). */
export const APPROVAL_MAX_MS = 15 * 60_000

/** Die Werkzeuge des Prüftabs und der Umfang, den jedes braucht. */
const CHECK_TOOLS = {
  check_snapshot: 'observe',
  check_expect: 'observe',
  check_capture: 'observe',
  check_open: 'test',
  check_click: 'test',
  check_fill: 'test',
  check_select: 'test',
  check_scroll: 'test',
  dev_resize: 'test',
  // Eine neue Fassung im Prüftab (agent-driven-interactions/63): nur mit „Lesen und testen“.
  dev_refresh: 'test'
} as const satisfies Record<string, CheckScope>
export type CheckTool = keyof typeof CHECK_TOOLS
export const CHECK_TOOL_NAMES = Object.keys(CHECK_TOOLS) as CheckTool[]

export const isCheckTool = (name: string): name is CheckTool => Object.hasOwn(CHECK_TOOLS, name)

/** Ob die Freigabe `scope` das Werkzeug trägt: „Lesen und testen“ schließt „Nur beobachten“ ein. */
export const scopeAllows = (scope: CheckScope, tool: CheckTool): boolean =>
  scope === 'test' || CHECK_TOOLS[tool] === 'observe'

/** So viele Elemente nennt ein Ausschnitt höchstens; so lang ist ein Name darin. */
export const MAX_SNAPSHOT_ELEMENTS = 200
export const MAX_SNAPSHOT_NAME = 120

/**
 * Die Grenzen der Eingaben in den Prüftab (agent-driven-interactions/62, Werkzeugmatrix in dev-browser.md):
 * Text für ein einfaches Feld, der sichtbare Name einer Option, die Verschiebung beim Scrollen und die Breite.
 */
const MAX_FILL_TEXT = 2000
const MAX_OPTION_LABEL = 200
const MAX_SCROLL_PIXELS = 2000
const RESIZE_WIDTH = { min: 320, max: 1920 } as const

/** Eine kurzlebige Referenz aus dem Ausschnitt: Dokumentgeneration und Knoten, `<epoch>:<node>`. */
const CHECK_REF = /^(\d{1,9}):(\d{1,12})$/
export const checkRef = (documentEpoch: number, node: number): string => `${documentEpoch}:${node}`
export function readCheckRef(ref: string): { documentEpoch: number; node: number } | undefined {
  const match = CHECK_REF.exec(ref)
  return match ? { documentEpoch: Number(match[1]), node: Number(match[2]) } : undefined
}

const route = v.pipe(
  v.string(),
  v.maxLength(2048),
  v.check((text) => text.startsWith('/') && !text.startsWith('//'))
)
const name = v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_SNAPSHOT_NAME))
const ref = v.pipe(v.string(), v.regex(CHECK_REF))
const whole = (min: number, max: number) => v.pipe(v.number(), v.safeInteger(), v.minValue(min), v.maxValue(max))
/** Was jedes Werkzeug mitbringen darf: die eigene Session (nur abgeglichen) und der Auftrag. */
const common = {
  sessionId: v.optional(v.pipe(v.string(), v.maxLength(200))),
  task: v.optional(
    v.pipe(
      v.string(),
      v.check((value) => isStudioId('ho', value))
    )
  )
}

export const checkInputSchemas = {
  check_snapshot: v.object(common),
  check_capture: v.object(common),
  check_expect: v.variant('kind', [
    v.object({ ...common, kind: v.literal('visible'), role: v.optional(v.pipe(v.string(), v.maxLength(64))), name }),
    v.object({ ...common, kind: v.literal('route'), route })
  ]),
  check_open: v.object({ ...common, route }),
  check_click: v.object({ ...common, ref }),
  // Die Eingaben aus 62 sind streng: Ein Selektor, eine Adresse oder ein Tab ist `invalid`.
  check_fill: v.strictObject({ ...common, ref, text: v.pipe(v.string(), v.maxLength(MAX_FILL_TEXT)) }),
  check_select: v.strictObject({
    ...common,
    ref,
    label: v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_OPTION_LABEL))
  }),
  check_scroll: v.strictObject({ ...common, ref, pixels: whole(-MAX_SCROLL_PIXELS, MAX_SCROLL_PIXELS) }),
  dev_resize: v.strictObject({ ...common, width: whole(RESIZE_WIDTH.min, RESIZE_WIDTH.max) }),
  // `expect`: die Fassung, von der der Agent ausgeht; eine andere geprüfte ist ein Versionswechsel.
  dev_refresh: v.strictObject({ ...common, expect: v.optional(whole(1, 999_999_999)) })
} satisfies Record<CheckTool, v.GenericSchema>
export type CheckInput<T extends CheckTool> = v.InferOutput<(typeof checkInputSchemas)[T]>
/** Ein Aufruf als Paar aus Werkzeug und seiner geprüften Eingabe: `switch (call.tool)` engt die Eingabe ein. */
export type CheckCall = { [T in CheckTool]: { tool: T; input: CheckInput<T> } }[CheckTool]

const own = {
  sessionId: { type: 'string', description: 'Your own session ID, if you know it. Only compared, never trusted.' },
  task: { type: 'string', description: 'The request ID (ho-…) this check belongs to.' }
}

/** Die Werkzeuge für `tools/list`, von Hand wie `checkInputSchemas`. */
export const checkToolList = [
  {
    name: 'check_snapshot',
    description:
      'Reads the approved Minimap check tab: route, title, viewport and the named elements with a short-lived ref each.',
    inputSchema: { type: 'object', properties: own, additionalProperties: false }
  },
  {
    name: 'check_expect',
    description:
      'Checks an expectation in the check tab: an element with this role and name is visible, or the route equals.',
    inputSchema: {
      type: 'object',
      properties: {
        ...own,
        kind: { type: 'string', enum: ['visible', 'route'] },
        role: { type: 'string', description: 'For kind visible: the role, like button.' },
        name: { type: 'string', description: 'For kind visible: the accessible name.' },
        route: { type: 'string', description: 'For kind route: the expected path, like /customers.' }
      },
      required: ['kind'],
      additionalProperties: false
    }
  },
  {
    name: 'check_capture',
    description: 'Captures the visible check tab as evidence for the request.',
    inputSchema: { type: 'object', properties: own, additionalProperties: false }
  },
  {
    name: 'check_open',
    description: 'Opens a route of the same origin in the check tab. Needs the scope "read and test".',
    inputSchema: {
      type: 'object',
      properties: { ...own, route: { type: 'string', description: 'A path starting with /.' } },
      required: ['route'],
      additionalProperties: false
    }
  },
  {
    name: 'check_click',
    description: 'Clicks an element by its ref from check_snapshot. Needs the scope "read and test".',
    inputSchema: {
      type: 'object',
      properties: { ...own, ref: { type: 'string', description: 'The ref from check_snapshot.' } },
      required: ['ref'],
      additionalProperties: false
    }
  },
  {
    name: 'check_fill',
    description:
      'Types text into a simple text field by its ref from check_snapshot. No password or payment fields. Needs the scope "read and test".',
    inputSchema: {
      type: 'object',
      properties: {
        ...own,
        ref: { type: 'string', description: 'The ref from check_snapshot.' },
        text: { type: 'string', maxLength: MAX_FILL_TEXT, description: 'The text for the field.' }
      },
      required: ['ref', 'text'],
      additionalProperties: false
    }
  },
  {
    name: 'check_select',
    description:
      'Chooses one option of a select list by its ref from check_snapshot and the visible option name. Needs the scope "read and test".',
    inputSchema: {
      type: 'object',
      properties: {
        ...own,
        ref: { type: 'string', description: 'The ref from check_snapshot.' },
        label: {
          type: 'string',
          minLength: 1,
          maxLength: MAX_OPTION_LABEL,
          description: 'The visible name of exactly one option.'
        }
      },
      required: ['ref', 'label'],
      additionalProperties: false
    }
  },
  {
    name: 'check_scroll',
    description:
      'Scrolls at an element by its ref from check_snapshot, positive down, negative up. Needs the scope "read and test".',
    inputSchema: {
      type: 'object',
      properties: {
        ...own,
        ref: { type: 'string', description: 'The ref from check_snapshot.' },
        pixels: { type: 'integer', minimum: -MAX_SCROLL_PIXELS, maximum: MAX_SCROLL_PIXELS }
      },
      required: ['ref', 'pixels'],
      additionalProperties: false
    }
  },
  {
    name: 'dev_resize',
    description: 'Sets the width of the check tab only; the user view keeps its size. Needs the scope "read and test".',
    inputSchema: {
      type: 'object',
      properties: { ...own, width: { type: 'integer', minimum: RESIZE_WIDTH.min, maximum: RESIZE_WIDTH.max } },
      required: ['width'],
      additionalProperties: false
    }
  },
  {
    name: 'dev_refresh',
    description:
      'Loads the current source in the check tab as a new version after you edited the files. The user view keeps its version until the user adopts the new one. Old refs end. Needs the scope "read and test".',
    inputSchema: {
      type: 'object',
      properties: {
        ...own,
        expect: { type: 'integer', minimum: 1, description: 'The checked version you expect before this one.' }
      },
      additionalProperties: false
    }
  }
] as const

/** Was die App im Prüftab selbst geprüft hat (N4): sichtbar, Route oder eine Aufnahme. */
export type CheckFinding =
  | { kind: 'visible'; role: string; name: string }
  | { kind: 'route'; route: string }
  | { kind: 'capture'; capture: string }

/** Ein App-geprüfter Beleg: was, ob erfüllt, Herkunft, Zeit (ISO) und Viewport. */
export interface CheckEvidence {
  finding: CheckFinding
  passed: boolean
  origin: string
  at: string
  viewport: ViewportSize
  /** Die Fassung im Prüftab, in der der Beleg entstand (agent-driven-interactions/63); fehlt bei älteren. */
  version?: number | undefined
}

/** So viele Belege merkt sich ein Auftrag höchstens, der jüngste zuletzt. */
export const MAX_CHECKS = 20

const short = (max: number) => v.pipe(v.string(), v.maxLength(max))
const size = v.pipe(v.number(), v.minValue(0), v.maxValue(100_000))
export const checkEvidenceSchema = v.object({
  finding: v.variant('kind', [
    v.object({ kind: v.literal('visible'), role: short(64), name: short(MAX_SNAPSHOT_NAME) }),
    v.object({ kind: v.literal('route'), route: short(2048) }),
    v.object({ kind: v.literal('capture'), capture: short(128) })
  ]),
  passed: v.boolean(),
  origin: short(2048),
  at: short(64),
  viewport: v.object({ width: size, height: size }),
  version: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
}) satisfies v.GenericSchema<CheckEvidence>

/**
 * Wie eine Freigabe endete: Nutzer (`revoked`), Ablauf (`expired`), Ende der
 * Identität (`identity`: Crash, Umgebungswechsel, neuer Start) oder der
 * Prüftab ist zu oder abgestürzt (`tab`).
 */
export const APPROVAL_ENDS = ['revoked', 'expired', 'identity', 'tab'] as const
export type ApprovalEnd = (typeof APPROVAL_ENDS)[number]

/** Die Anbieter, wie der Prüftab sie unterscheidet (N15, Spike 06 §7). */
type CheckProvider = 'claude-terminal' | 'claude-native' | 'codex' | 'antigravity'

/**
 * Warum „Prüftab freigeben“ aus ist: nicht aus dem Studio gestartet (dann
 * „Neue Session …“), Werkzeug in diesem Build nicht verfügbar, Anbieter folgt
 * noch (Claude nativ, Codex nach PR 34), Anbieter ohne MCP (Antigravity bis zur
 * Live-Prüfung).
 */
export const CHECK_OFF_REASONS = ['not-studio-started', 'unavailable', 'provider-pending', 'no-mcp'] as const
type CheckCapability = { on: true } | { on: false; reason: (typeof CHECK_OFF_REASONS)[number] }

/** Die Fähigkeit „MCP“ je Anbieter und, im Terminal, je Session (wie ihr Ergebnis zurückkommt). */
export function checkCapability(
  provider: CheckProvider,
  via: { kind: 'tool' } | { kind: 'file'; reason: 'not-studio-started' | 'unavailable' } | undefined
): CheckCapability {
  if (provider === 'antigravity') return { on: false, reason: 'no-mcp' }
  if (provider !== 'claude-terminal') return { on: false, reason: 'provider-pending' }
  if (via?.kind === 'tool') return { on: true }
  return { on: false, reason: via?.reason ?? 'not-studio-started' }
}

/** Die Freigabe des Prüftabs eines Fensters, wie die Oberfläche sie zeigt; `expiresAt` in ms seit 1970. */
export interface CheckTabState {
  session: string
  tabId: string
  scope: CheckScope
  state: 'active' | 'ended'
  expiresAt: number
  end?: ApprovalEnd | undefined
}

/** Warum „Freigeben“ nicht ging: kein Prüftab dieses Fensters, keine gebundene Identität der Session. */
export const APPROVE_REASONS = ['no-check-tab', 'no-identity'] as const
export type ApproveReason = (typeof APPROVE_REASONS)[number]
