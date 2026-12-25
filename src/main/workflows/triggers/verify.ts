/**
 * Ob eine Aktivierung noch gilt (workflows/74, 76): Fassung, Zuständigkeit, Rechte und Anbieter, geprüft vor jedem Start.
 * Drei Antworten:
 * - Sie gilt, mit Definition und Plan.
 * - `paused` mit einem Grund: Es bleibt so, bis ein Mensch neu einschaltet. Einen Grund gibt es immer.
 * - `wait`: Gerade lässt es sich nicht sagen, etwa weil der Anbieter noch geprüft wird, eine Datei gesperrt ist oder das
 *   Fenster der Umgebung fehlt. Das Wartende bleibt, und der nächste Takt fragt wieder.
 */
import type { CalledWorkflow, RunReason } from '../../../shared/contract/workflow-runs'
import type { EffectPlan } from '../../../shared/workflows/effects'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { newestPublished } from '../../../shared/workflows/newest-version'
import { triggerOf } from '../../../shared/workflows/triggers'
import type { WindowConnection } from '../../ports/connection'
import type { createWorkflowLibrary } from '../library'
import type { Refusal } from '../monitor/consent'
import type { createWorkflowPolicy } from '../policy'
import { startsAgents, startsAlone, withCalls } from '../with-calls'
import { circular } from './cycles'
import { valuesBefore } from './event-inputs'
import type { Activation, createActivations } from './storage'

type Library = Pick<ReturnType<typeof createWorkflowLibrary>, 'version' | 'list'>
type Target = { id: string; version: string }
type PauseReason = NonNullable<Activation['reason']>
interface Wait {
  wait: true
}
type Doubt = { paused: PauseReason } | Wait
interface Verified {
  definition: WorkflowDefinition
  plan: EffectPlan
}

export interface Checks {
  library: Library
  policy: Pick<ReturnType<typeof createWorkflowPolicy>, 'granted' | 'readable'>
  preview: (target: Target & { file: string }) => Promise<{ plan: EffectPlan; calls: CalledWorkflow[] } | Refusal>
  /** Ob jeder Agentenschritt der Fassung ohne Menschen starten kann (workflows/74); fehlt es, startet keiner. */
  unattended?: ((definitions: readonly WorkflowDefinition[]) => boolean) | undefined
  /** Ob noch offen ist, welche Anbieter starten können: Nach dem Start der App prüft Minimap sie erst. */
  checking?: (() => boolean) | undefined
  /** Ob das Fenster die Umgebung noch zeigt; ohne Angabe ja. */
  owns?: ((page: WindowConnection | undefined) => boolean) | undefined
}

const WAIT: Wait = { wait: true }
/** Dateigründe, die sich ohne Zutun wieder legen. */
const PASSING: readonly string[] = ['locked', 'changed', 'denied', 'failed']

export function assigned(doc: WorkflowDefinition, actor: string | undefined) {
  const trigger = triggerOf(doc)
  return !!trigger && (!trigger.owner || trigger.owner === actor)
}

export const allOf = (own: WorkflowDefinition, calls: readonly CalledWorkflow[]) => [
  own,
  ...calls.map((call) => call.definition)
]

/** Was ein Grund bedeutet; bei jedem anderen stimmen die Rechte nicht. */
const DOUBTS: Partial<Record<RunReason, Doubt>> = {
  unavailable: WAIT,
  corrupt: WAIT,
  conflict: WAIT,
  denied: { paused: 'provider' },
  sensitive: { paused: 'sensitive' },
  unattended: { paused: 'unattended' },
  inputs: { paused: 'event-inputs' },
  changed: { paused: 'missing' },
  missing: { paused: 'missing' },
  invalidDefinition: { paused: 'missing' }
}

/** Womit eine Aktivierung aussetzt, wenn ihr Start aus `reason` scheitert. */
export function doubtOf(reason: RunReason): Doubt {
  return DOUBTS[reason] ?? { paused: 'rights' }
}

export function createVerifier(checks: Checks, storage: Pick<ReturnType<typeof createActivations>, 'read'>) {
  const { library, policy } = checks
  /** Geprüfte Fassungen: Sie ändern sich nicht, und was nur wartet, braucht keine zweite Prüfung je Takt. */
  const known = new Map<string, WorkflowDefinition>()
  const keyOf = ({ id, version, file }: Activation) => JSON.stringify([id, version, file])

  /** Fehlt eine Fassung wirklich, oder ist nur gerade etwas im Ordner nicht lesbar? */
  async function absent(): Promise<Doubt> {
    const listing = await library.list()
    if ('reason' in listing) return WAIT
    return listing.problems.some(({ reason }) => PASSING.includes(reason)) ? WAIT : { paused: 'missing' }
  }

  /** Ob es eine neuere veröffentlichte Fassung gibt: Für sie hat noch niemand zugestimmt (workflows/76). */
  async function outdated({ id, version }: Target): Promise<boolean | undefined> {
    const listing = await library.list()
    if ('reason' in listing) return undefined
    const newest = newestPublished(listing.items, id)
    return !!newest && newest.version !== version
  }

  /** Ob die Fassung mit den übrigen aktiven keinen Kreis bildet. */
  async function acyclic(definition: WorkflowDefinition, rows: readonly Activation[]) {
    const others: WorkflowDefinition[] = []
    for (const entry of rows) {
      if (entry.status === 'paused' || entry.id === definition.id) continue
      const doc = await library.version({ id: entry.id, version: entry.version })
      if ('reason' in doc || doc.file !== entry.file) continue
      others.push(doc.definition)
    }
    return !circular(definition, others)
  }

  /** Die Definition der Aktivierung, ohne ihre Rechte zu prüfen. */
  async function read(row: Activation): Promise<{ definition: WorkflowDefinition } | Doubt> {
    const cached = known.get(keyOf(row))
    if (cached) return { definition: cached }
    const doc = await library.version({ id: row.id, version: row.version })
    if ('reason' in doc) return absent()
    return doc.file === row.file ? { definition: doc.definition } : { paused: 'version' }
  }

  /**
   * Ob eine Aktivierung von vor workflows/74 Agenten startet: Damals fragten sie vor dem Schreiben, und niemand stimmte
   * zu, dass sie es nicht mehr tun. `undefined`: Ein aufgerufener Workflow ist nicht lesbar.
   */
  async function unconsented(row: Activation, own?: WorkflowDefinition): Promise<boolean | undefined> {
    if (row.unattended) return false
    const doc = own ? { definition: own } : await read(row)
    const all = 'definition' in doc ? await withCalls(doc.definition, library) : undefined
    return all && startsAgents(all)
  }

  /** Rechte und Anbieter; was eine Ablehnung bedeutet, entscheidet `verify`. */
  async function permitted(row: Activation, definition: WorkflowDefinition): Promise<{ plan: EffectPlan } | Doubt> {
    const result = await checks.preview({ id: row.id, version: row.version, file: row.file })
    if ('reason' in result) return result.reason === 'changed' ? absent() : doubtOf(result.reason)
    const { plan, calls } = result
    if (plan.file !== row.file) return { paused: 'version' }
    if (!policy.readable()) return WAIT
    if (calls.some((item) => !item.granted)) return { paused: 'rights' }
    if (!startsAlone(allOf(definition, calls), checks.unattended)) return { paused: 'unattended' }
    const agreed = plan.permissions.length && plan.permissions.every(({ key }) => row.keys.includes(key))
    return agreed && policy.granted(plan) ? { plan } : { paused: 'rights' }
  }

  /** Ohne Fenster erteilt niemand ein Recht: Eine Ablehnung sagt dann nichts, ebenso, solange Anbieter geprüft werden. */
  async function verify(row: Activation, page?: WindowConnection): Promise<Verified | Doubt> {
    const doc = await library.version({ id: row.id, version: row.version })
    if ('reason' in doc) return absent()
    const { definition } = doc
    if (doc.file !== row.file) return { paused: 'version' }
    if (!assigned(definition, row.actor)) return { paused: 'unassigned' }
    const missing = await unconsented(row, definition)
    if (missing === undefined) return absent()
    if (missing) return { paused: 'rights' }
    const old = await outdated(row)
    if (old === undefined) return WAIT
    if (old) return { paused: 'version' }
    const state = storage.read()
    if (!state) return WAIT
    if (!(await acyclic(definition, state.entries))) return { paused: 'cycle' }
    const early = checks.checking?.()
    const allowed = await permitted(row, definition)
    if (!('plan' in allowed)) return early || checks.checking?.() || checks.owns?.(page) === false ? WAIT : allowed
    if (!valuesBefore(definition)) return { paused: 'event-inputs' }
    known.set(keyOf(row), definition)
    return { definition, plan: allowed.plan }
  }

  return { verify, read, unconsented, outdated, acyclic, known: (row: Activation) => known.get(keyOf(row)) }
}
