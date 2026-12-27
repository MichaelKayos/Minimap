/**
 * Der Dev-Browser aus der Session (agent-driven-interactions/61, E13): `open_dev_browser` öffnet den registrierten
 * Prototyp der Session im Fenster ihrer Umgebung oder bringt die Ansicht zurück, die diese Bindung schon hat;
 * `dev_status` nennt die eigenen Ansichten, `dev_close` beendet den eigenen Zugriff.
 *
 * Eine Bindung ist Grant (die Identität der Session über ihre Verbindung, `tool-gateway.ts`) plus Prototyp-ID, nie
 * ein Name: Gleichnamige Prototypen zweier Sessions bleiben getrennt. Zwei Aufrufe derselben Bindung, auch zugleich,
 * öffnen genau eine Ansicht: Die Reservierung steht vor dem ersten `await` nach dem Ziel.
 *
 * Öffnen gibt keine Prüffreigabe (die wählt der Nutzer im Fenster, design-studio/20) und startet, weckt oder
 * ersetzt keine Session: kein zweiter Schreiber. Schließen und Verbindungsende nehmen nur die eigenen Bindungen und
 * die Freigabe dieser Identität; die Ansicht des Nutzers, sein Entwurf und seine Position bleiben bei ihm. Schließen
 * beendet dazu den Prüftab dieser Identität (agent-driven-interactions/62).
 *
 * `dev_feedback` (agent-driven-interactions/63) liest die gesendeten Hinweise einer eigenen Ansicht, ohne Prüffreigabe:
 * Der Abruf ist von der Bedienfreigabe getrennt. Endet eine Bindung, enden ihr Cursor und ihre Fassungen mit ihr, und
 * das Fenster gibt die Nutzeransicht wieder frei (`released`).
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ApprovalEnd, CheckScope } from '../../shared/studio/check-tab'
import { devViewId, type DevCall, type DevInput, type DevTool, type DevView } from '../../shared/studio/dev-browser'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import type { DevFeedback } from './dev-feedback'
import { versionKey, type DevVersions } from './dev-versions'
import type { DevTarget, StudioSources } from './sources'
import type { ToolGrant } from './tool-gateway'

type Answer = { ok: true; result?: unknown } | { reason: StudioRefusal }
type Bound = ToolGrant & { session: SessionId }

/** Öffnet die Ansicht `view` im Fenster der Umgebung oder bringt sie zurück; sonst ein Grund. */
export type DevShow = (
  environment: AbsolutePath,
  target: DevTarget,
  view: string
) => Promise<{ ok: true } | { reason: StudioRefusal }>

interface DevBrowserParts {
  sources: Pick<StudioSources, 'sessionTarget'>
  show: DevShow
  approvals: {
    approval(id: string): { scope: CheckScope; expiresAt: number; state: 'active' | 'ended' } | undefined
    endApproval(id: string, end: ApprovalEnd): void
  }
  /** Beendet die Freigabe dieser Identität und schließt ihren Prüftab (agent-driven-interactions/62). */
  closeCheck?: ((grantId: string) => void) | undefined
  /** Die gesendeten Hinweise je Bindung (agent-driven-interactions/63). */
  feedback?: Pick<DevFeedback, 'page' | 'drop'> | undefined
  versions?: Pick<DevVersions, 'drop' | 'checked'> | undefined
  /** Eine Bindung endete: Das Fenster der Umgebung hält die Nutzeransicht dieses Prototyps nicht mehr. */
  released?: ((environment: AbsolutePath, prototypeId: string, view: string) => void) | undefined
}

interface Binding {
  view: string
  grantId: string
  prototypeId: string
  environment: AbsolutePath
}

export function createDevBrowser(parts: DevBrowserParts) {
  let counter = 0
  /** Die Bindungen nach Grant und Prototyp. */
  const bindings = new Map<string, Binding>()
  /** Was gerade öffnet, nach demselben Schlüssel. */
  const opening = new Map<string, Promise<Answer>>()
  /** Zählt je Grant das Ende des Zugriffs: Ein Öffnen, das davor begann, bindet danach nichts mehr. */
  const endings = new Map<string, number>()

  const keyOf = (grantId: string, prototypeId: string): string => `${grantId}\u0000${prototypeId}`
  const ownOf = (grantId: string): [string, Binding][] =>
    [...bindings].filter(([, binding]) => binding.grantId === grantId)

  function viewOf(binding: Binding): DevView {
    const approval = parts.approvals.approval(binding.grantId)
    const active = approval?.state === 'active' ? approval : undefined
    return {
      view: binding.view,
      prototype: binding.prototypeId,
      scope: active?.scope ?? 'none',
      ...(active && { expiresAt: new Date(active.expiresAt).toISOString() })
    }
  }

  /** Eine Bindung endet mit Cursor und Fassungen; das Fenster gibt die Nutzeransicht frei. */
  function release(key: string, binding: Binding): void {
    bindings.delete(key)
    parts.feedback?.drop(binding.grantId, binding.prototypeId)
    parts.versions?.drop(versionKey(binding.grantId, binding.prototypeId))
    parts.released?.(binding.environment, binding.prototypeId, binding.view)
  }

  function drop(grantId: string): number {
    endings.set(grantId, (endings.get(grantId) ?? 0) + 1)
    const own = ownOf(grantId)
    for (const [key, binding] of own) release(key, binding)
    return own.length
  }

  /** `dev_feedback`: die eigene Ansicht (bei mehreren die genannte) und ihre Seite nach `after`. */
  async function feedback(grant: Bound, input: DevInput<'dev_feedback'>): Promise<Answer> {
    const own = ownOf(grant.id).filter(([, binding]) => input.view === undefined || binding.view === input.view)
    if (!own.length) return { reason: 'no-view' }
    if (own.length > 1) return { reason: 'invalid' }
    const [, binding] = own[0]!
    if (!parts.feedback) return { ok: true, result: { view: binding.view, feedback: [], more: false } }
    const page = await parts.feedback.page(grant, binding, input.after)
    return { ok: true, result: { view: binding.view, ...page } }
  }

  /** `dev_close`: eine eigene Ansicht oder alle; mit ihr endet die Prüffreigabe dieser Identität, sonst nichts. */
  function close(grantId: string, view: string | undefined): number {
    let closed: number
    if (view === undefined) closed = drop(grantId)
    else {
      const own = ownOf(grantId).filter(([, binding]) => binding.view === view)
      for (const [key, binding] of own) release(key, binding)
      closed = own.length
    }
    // Die Freigabe gehört der Identität, nicht einer Ansicht: Sie endet mit der letzten eigenen, und mit ihr der
    // Prüftab dieser Identität (Werkzeugmatrix: „Schließen entzieht den Zugriff und beendet den Prüftab“).
    if (closed && !ownOf(grantId).length) {
      const active = parts.approvals.approval(grantId)?.state === 'active'
      parts.approvals.endApproval(grantId, 'revoked')
      // Nur ein Prüftab, den diese Identität gerade bedient; einen schon widerrufenen hat der Nutzer.
      if (active) parts.closeCheck?.(grantId)
    }
    return closed
  }

  /** Ob das Ende des Zugriffs seit `ending` kam. */
  const endedSince = (grantId: string, ending: number): boolean => (endings.get(grantId) ?? 0) !== ending

  /** Gezeigt, aber der Zugriff endete inzwischen: Hält keine andere Bindung den Prototyp, gibt das Fenster ihn frei. */
  function shownTooLate(binding: Binding): void {
    const held = [...bindings.values()].some(
      (other) => other.prototypeId === binding.prototypeId && other.environment === binding.environment
    )
    if (!held) parts.released?.(binding.environment, binding.prototypeId, binding.view)
  }

  async function open(grant: Bound, input: DevInput<'open_dev_browser'>): Promise<Answer> {
    // Vor dem ersten `await`: Ein Ende, das während der Suche nach dem Ziel kommt, zählt schon.
    const ending = endings.get(grant.id) ?? 0
    const target = await parts.sources.sessionTarget(grant.environment, grant.session, input.prototype)
    if ('reason' in target) return { reason: target.reason }
    if (endedSince(grant.id, ending)) return { reason: 'revoked' }
    const key = keyOf(grant.id, target.prototypeId)
    const running = opening.get(key)
    if (running) return running
    const known = bindings.get(key)
    const binding = known ?? {
      view: devViewId(++counter),
      grantId: grant.id,
      prototypeId: target.prototypeId,
      environment: grant.environment
    }
    const next = parts
      .show(grant.environment, target, binding.view)
      .then((shown): Answer => {
        if ('reason' in shown) return shown
        if (endedSince(grant.id, ending)) {
          // Eine schon bekannte Bindung gab das Ende selbst frei; eine neue hielt das Fenster eben erst.
          if (!known) shownTooLate(binding)
          return { reason: 'revoked' }
        }
        bindings.set(key, binding)
        return { ok: true, result: { ...viewOf(binding), reused: !!known } }
      })
      .finally(() => opening.delete(key))
    opening.set(key, next)
    return next
  }

  return {
    /** Ein Werkzeug des Dev-Browsers nach allen Prüfungen der Identität am Gateway. */
    call(grant: Bound, tool: DevTool, input: DevInput<DevTool>): Promise<Answer> {
      // Das Gateway prüfte die Eingabe gegen das Schema genau dieses Werkzeugs: Werkzeug und Eingabe gehören zusammen.
      const call = { tool, input } as DevCall
      switch (call.tool) {
        case 'open_dev_browser':
          return open(grant, call.input)
        case 'dev_feedback':
          return feedback(grant, call.input)
        case 'dev_status':
          return Promise.resolve({ ok: true, result: { views: ownOf(grant.id).map(([, binding]) => viewOf(binding)) } })
        case 'dev_close':
          return Promise.resolve({ ok: true, result: { closed: close(grant.id, call.input.view) } })
      }
    },
    /**
     * Die zuletzt gültig geprüfte Fassung des Prototyps unter diesem Grant, nur mit Bindung: Ohne `open_dev_browser`
     * bleibt `report_result` beim „nicht geprüft“ aus design-studio/20 (agent-driven-interactions/62).
     */
    checkedVersion(grantId: string, prototypeId: string): number | undefined {
      if (!bindings.has(keyOf(grantId, prototypeId))) return undefined
      return parts.versions?.checked(versionKey(grantId, prototypeId)).version ?? 1
    },
    /** Ob eine Bindung die Ansicht `view` hält. */
    holds(view: string): boolean {
      return [...bindings.values()].some((binding) => binding.view === view)
    },
    /** Die Verbindung dieser Identität ist zu: Ihre Bindungen enden, sonst keine. */
    ended(grant: Pick<ToolGrant, 'id'>): void {
      drop(grant.id)
    }
  }
}
