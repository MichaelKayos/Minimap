/**
 * Das Gateway des Studio-Werkzeugs (design-studio/24, S10, Spike 06 §3): Token
 * je Start mit Grant (Umgebung, Arbeitsordner, Session, Einlösefrist), einmal
 * eingelöst über eine Verbindung der Pipe; danach ist diese Verbindung die
 * Autorität. Widerruf (`revoked`, `superseded`) beendet sie. Jede Abweisung hat
 * einen Grund aus `STUDIO_REFUSALS`. Die Zeit und das Token kommen von außen.
 *
 * Die Prüftab-Freigabe (design-studio/20, Spike 06 §3.5) hängt an einem
 * eingelösten Grant mit offener Verbindung: Umfang und Ablauf (höchstens 15
 * Minuten), erneuerbar ohne Neustart. Prüftab-Werkzeuge brauchen sie,
 * `report_result` nicht. Jede Freigabe hat eine eigene Nummer (`serial`): Ein
 * Schritt bleibt an die Freigabe gebunden, unter der er begann, und erbt keine
 * neue (agent-driven-interactions/62). Endet die Identität (Widerruf, neuer Start, die
 * Verbindung bricht ab), endet die Freigabe mit ihr.
 *
 * Die Werkzeuge des Dev-Browsers (agent-driven-interactions/61) brauchen dieselbe Identität, aber keine
 * Freigabe: Öffnen gibt keine. Bricht die letzte Verbindung eines Grants ab, erfährt es `connectionEnded`.
 *
 * Eine `sessionId` in der Eingabe wird nur abgeglichen. Die `ppid`, die der
 * MCP-Prozess meldet, prüft das Gateway einmal gegen die PID der Session
 * (Plausibilität, denn die Angabe stammt vom Prozess selbst).
 */
import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { containsPath, type PathPlatform } from '../../shared/path-containment'
import {
  fileInside,
  pipeRequestSchema,
  REDEEM_WINDOW_MS,
  REPORT_RESULT,
  reportResultSchema,
  type PipeReply,
  type ReportResultInput
} from '../../shared/studio/studio-tool'
import {
  APPROVAL_MAX_MS,
  checkInputSchemas,
  isCheckTool,
  scopeAllows,
  type ApprovalEnd,
  type CheckScope,
  type CheckTool
} from '../../shared/studio/check-tab'
import { devInputSchemas, isDevTool, type DevInput, type DevTool } from '../../shared/studio/dev-browser'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import type { StudioPipePeer } from '../ports/studio-tool'

/** Ein Start: wem das Token gehört und wie weit es ist. */
export interface ToolGrant {
  id: string
  /** Der feste Schlüssel der Konfigurationsdatei dieser Session. */
  key: string
  /** Der Ordner des Fensters: Journal und Rückmeldungen. */
  environment: AbsolutePath
  /** Der Arbeitsordner der Session (Umgebung oder Worktree): `cwd` und Dateien. */
  root: AbsolutePath
  /** Bei `claude --bg` erst nach dem Start bekannt. */
  session?: SessionId | undefined
  expiresAt: number
  state: 'issued' | 'bound' | 'revoked' | 'superseded'
  /** Was der MCP-Prozess beim Einlösen meldete. */
  ppid?: number | undefined
  /** Ergebnis der einmaligen Prüfung der `ppid`. */
  plausible?: boolean | undefined
}

type Answer = { ok: true; result?: unknown } | { reason: StudioRefusal }

/** Eine Prüftab-Freigabe auf einem Grant; eine beendete bleibt mit ihrem Ende stehen. */
interface ToolApproval {
  /** Die Nummer dieser Freigabe; eine neue Freigabe desselben Grants hat eine andere. */
  serial: number
  scope: CheckScope
  expiresAt: number
  state: 'active' | 'ended'
  end?: ApprovalEnd | undefined
}

export interface ToolGatewayParts {
  now(): number
  /** Ein neues Token: 32 zufällige Bytes. */
  token(): string
  platform: PathPlatform
  /** Die PID der Session laut `claude agents`; `undefined`, wenn sie nicht zu lesen ist. */
  pidOf(session: SessionId): Promise<number | undefined>
  /** `report_result` nach allen Prüfungen der Identität. */
  report(grant: ToolGrant & { session: SessionId }, input: ReportResultInput): Promise<Answer>
  /** Ein Prüftab-Werkzeug nach allen Prüfungen von Identität und Freigabe. */
  check?:
    | ((grant: ToolGrant & { session: SessionId }, tool: CheckTool, input: unknown, serial: number) => Promise<Answer>)
    | undefined
  /** Ein Werkzeug des Dev-Browsers nach allen Prüfungen der Identität; ohne Freigabe (61). */
  dev?:
    | ((grant: ToolGrant & { session: SessionId }, tool: DevTool, input: DevInput<DevTool>) => Promise<Answer>)
    | undefined
  /** Die letzte Verbindung eines eingelösten Grants ist zu (Crash, Ende der Session), oder die Identität endete. */
  connectionEnded?: ((grant: ToolGrant) => void) | undefined
  /** Eine Freigabe endete (Ablauf wird erst beim nächsten Blick darauf bemerkt). */
  approvalEnded?: ((grant: ToolGrant, end: ApprovalEnd) => void) | undefined
  /** Ein Grant wurde eingelöst (etwa: Token aus der Datei nehmen). */
  redeemed?: ((grant: ToolGrant) => void) | undefined
  /** Für den Verlauf: eine Abweisung, mit Grant, wenn einer bekannt ist, und dem genannten Auftrag. */
  refused?: ((reason: StudioRefusal, grant: ToolGrant | undefined, task: unknown) => void) | undefined
}

export function createToolGateway(parts: ToolGatewayParts) {
  const byToken = new Map<string, ToolGrant>()
  const byId = new Map<string, ToolGrant>()
  /** Offene Verbindungen je eingelöstem Grant. */
  const open = new Map<string, number>()
  /** Die Prüftab-Freigabe je Grant. */
  const approvals = new Map<string, ToolApproval>()
  let counter = 0
  let serials = 0

  function endApproval(grant: ToolGrant, end: ApprovalEnd): void {
    const approval = approvals.get(grant.id)
    if (approval?.state !== 'active') return
    approval.state = 'ended'
    approval.end = end
    parts.approvalEnded?.(grant, end)
  }

  /** Die Freigabe jetzt; eine abgelaufene endet hier als `expired`. */
  function approvalOf(grant: ToolGrant): ToolApproval | undefined {
    const approval = approvals.get(grant.id)
    if (approval?.state === 'active' && parts.now() > approval.expiresAt) endApproval(grant, 'expired')
    return approval
  }

  function revoke(grant: ToolGrant, why: 'revoked' | 'superseded'): void {
    if (grant.state !== 'revoked' && grant.state !== 'superseded') grant.state = why
    endApproval(grant, 'identity')
    // Eine beendete Identität bindet nichts mehr, auch wenn ihre Verbindung noch offen ist.
    parts.connectionEnded?.(grant)
  }

  /** Was die Freigabe zu diesem Werkzeug sagt: nichts, wenn sie es trägt. */
  function approvalRefusal(grant: ToolGrant, tool: CheckTool): StudioRefusal | undefined {
    const approval = approvalOf(grant)
    if (!approval) return 'no-approval'
    if (approval.state === 'ended') return approval.end === 'expired' ? 'approval-expired' : 'approval-revoked'
    return scopeAllows(approval.scope, tool) ? undefined : 'outside-scope'
  }

  /** Was gegen einen Schritt unter der Freigabe `serial` spricht: Identität, Freigabe, Umfang, eine neuere Freigabe. */
  function stepRefusal(grant: ToolGrant, tool: CheckTool, serial: number): StudioRefusal | undefined {
    const refused = check(grant) ?? approvalRefusal(grant, tool)
    if (refused) return refused
    return approvals.get(grant.id)?.serial === serial ? undefined : 'approval-revoked'
  }

  function check(grant: ToolGrant): StudioRefusal | undefined {
    if (grant.state === 'revoked' || grant.state === 'superseded') return grant.state
    if (grant.state === 'issued' && parts.now() > grant.expiresAt) return 'expired'
    return undefined
  }

  function redeem(
    message: { token: string; ppid: number; cwd: string },
    bound: ToolGrant | undefined
  ): { grant?: ToolGrant; answer: Answer } {
    if (bound) return { answer: { reason: 'already-bound' } }
    if (!message.token) return { answer: { reason: 'no-token' } }
    const grant = byToken.get(message.token)
    if (!grant) return { answer: { reason: 'unknown-token' } }
    const refused = grant.state === 'bound' ? 'replay' : check(grant)
    if (refused) return { grant, answer: { reason: refused } }
    if (!containsPath(grant.root, message.cwd, parts.platform))
      return { grant, answer: { reason: 'wrong-environment' } }
    grant.state = 'bound'
    grant.ppid = message.ppid
    parts.redeemed?.(grant)
    return { grant, answer: { ok: true, result: { bound: true } } }
  }

  /** Die `ppid` gegen die PID der Session, einmal je Grant; ohne lesbare PID gilt sie. */
  async function plausible(grant: ToolGrant, session: SessionId): Promise<boolean> {
    if (grant.plausible === undefined) {
      const pid = await parts.pidOf(session).catch(() => undefined)
      grant.plausible = pid === undefined || grant.ppid === undefined || pid === grant.ppid
    }
    return grant.plausible
  }

  async function call(tool: string, input: unknown, grant: ToolGrant | undefined): Promise<Answer> {
    if (!grant) return { reason: 'not-bound' }
    const revoked = check(grant)
    if (revoked) return { reason: revoked }
    if (isCheckTool(tool)) return callCheck(tool, input, grant)
    if (isDevTool(tool)) return callDev(tool, input, grant)
    if (tool !== REPORT_RESULT) return { reason: 'unknown-tool' }
    const read = v.safeParse(reportResultSchema, input)
    if (!read.success) return { reason: 'invalid' }
    const { sessionId, files = [] } = read.output
    const { session } = grant
    if (!session || (sessionId !== undefined && sessionId !== session)) return { reason: 'foreign-session' }
    if (!(await plausible(grant, session))) return { reason: 'foreign-session' }
    if (!files.every((file) => fileInside(grant.root, file, parts.platform))) return { reason: 'outside-environment' }
    return parts.report({ ...grant, session }, read.output)
  }

  /** Die Session des Grants, wenn die genannte (nur abgeglichen) und die `ppid` zu ihr passen; sonst nichts. */
  async function sessionOf(grant: ToolGrant, claimed: string | undefined): Promise<SessionId | undefined> {
    const { session } = grant
    if (!session || (claimed !== undefined && claimed !== session)) return undefined
    return (await plausible(grant, session)) ? session : undefined
  }

  /** Ein Prüftab-Werkzeug: Freigabe, Umfang, Eingabe, Session; dann der Prüftab selbst. */
  async function callCheck(tool: CheckTool, input: unknown, grant: ToolGrant): Promise<Answer> {
    const refused = approvalRefusal(grant, tool)
    if (refused) return { reason: refused }
    // Die Freigabe, unter der dieser Schritt beginnt; eine spätere trägt ihn nicht.
    const serial = approvals.get(grant.id)?.serial ?? 0
    const read = v.safeParse(checkInputSchemas[tool], input)
    if (!read.success) return { reason: 'invalid' }
    const session = await sessionOf(grant, read.output.sessionId)
    if (!session) return { reason: 'foreign-session' }
    const late = stepRefusal(grant, tool, serial)
    if (late) return { reason: late }
    if (!parts.check) return { reason: 'no-check-tab' }
    return parts.check({ ...grant, session }, tool, read.output, serial)
  }

  /** Ein Werkzeug des Dev-Browsers: Eingabe und Session wie beim Prüftab, aber ohne Freigabe. */
  async function callDev(tool: DevTool, input: unknown, grant: ToolGrant): Promise<Answer> {
    const read = v.safeParse(devInputSchemas[tool], input)
    if (!read.success) return { reason: 'invalid' }
    const session = await sessionOf(grant, read.output.sessionId)
    if (!session) return { reason: 'foreign-session' }
    if (!parts.dev) return { reason: 'unknown-tool' }
    return parts.dev({ ...grant, session }, tool, read.output)
  }

  /** Eine Verbindung an der Pipe: erst einlösen, dann aufrufen. */
  function connect(): StudioPipePeer {
    let bound: ToolGrant | undefined
    return {
      async receive(message) {
        const read = v.safeParse(pipeRequestSchema, message)
        const id = read.success ? read.output.id : null
        let answer: Answer
        let grant = bound
        if (!read.success) answer = { reason: 'invalid' }
        else if (read.output.op === 'redeem') {
          const redeemed = redeem(read.output, bound)
          answer = redeemed.answer
          grant ??= redeemed.grant
          if ('ok' in answer && redeemed.grant) {
            bound = redeemed.grant
            open.set(bound.id, (open.get(bound.id) ?? 0) + 1)
          }
        } else answer = await call(read.output.tool, read.output.input, bound)
        if ('reason' in answer) {
          const task = read.success && read.output.op === 'call' ? read.output.input : undefined
          parts.refused?.(answer.reason, grant, task)
        }
        return { id, ...answer } satisfies PipeReply
      },
      closed() {
        if (bound) {
          const left = (open.get(bound.id) ?? 1) - 1
          open.set(bound.id, left)
          // Die Verbindung ist die Autorität: Bricht sie ab (Crash, Ende der Session), endet die Freigabe.
          if (left <= 0) {
            endApproval(bound, 'identity')
            parts.connectionEnded?.(bound)
          }
        }
        bound = undefined
      }
    }
  }

  return {
    /** Ein neuer Start: ein Token, das bis zur Einlösefrist einmal gilt. */
    issue(grant: Pick<ToolGrant, 'key' | 'environment' | 'root' | 'session'>): { token: string; grant: ToolGrant } {
      const token = parts.token()
      counter += 1
      const issued: ToolGrant = {
        ...grant,
        id: `g${counter}`,
        expiresAt: parts.now() + REDEEM_WINDOW_MS,
        state: 'issued'
      }
      byToken.set(token, issued)
      byId.set(issued.id, issued)
      return { token, grant: issued }
    },
    /** Trägt die Session nach, sobald `claude agents` sie nennt. */
    bind(id: string, session: SessionId): void {
      const grant = byId.get(id)
      if (grant) grant.session = session
    },
    /** Beendet die Identität: `revoked` (Nutzer, gescheiterter Start), `superseded` (neuer Start, neues Token). */
    revoke(id: string, why: 'revoked' | 'superseded'): void {
      const grant = byId.get(id)
      if (grant) revoke(grant, why)
    },
    /**
     * Eine neue Prüftab-Freigabe auf einer gebundenen Identität (eingelöst, mit
     * Session und offener Verbindung); sie ersetzt die bisherige, auch mit
     * anderem Umfang. Höchstens 15 Minuten.
     */
    approve(id: string, scope: CheckScope, duration = APPROVAL_MAX_MS): ToolApproval | { reason: StudioRefusal } {
      const grant = byId.get(id)
      if (!grant) return { reason: 'not-bound' }
      const refused = check(grant)
      if (refused) return { reason: refused }
      if (grant.state !== 'bound' || !grant.session || (open.get(id) ?? 0) <= 0) return { reason: 'not-bound' }
      const approval: ToolApproval = {
        serial: ++serials,
        scope,
        expiresAt: parts.now() + Math.min(Math.max(duration, 0), APPROVAL_MAX_MS),
        state: 'active'
      }
      approvals.set(id, approval)
      return { ...approval }
    },
    /** Beendet die Freigabe (Nutzer, Prüftab zu); die Identität bleibt. */
    endApproval(id: string, end: ApprovalEnd): void {
      const grant = byId.get(id)
      if (grant) endApproval(grant, end)
    },
    /** Die Freigabe jetzt, als Kopie; eine abgelaufene als beendet. */
    approval(id: string): ToolApproval | undefined {
      const grant = byId.get(id)
      const approval = grant && approvalOf(grant)
      return approval && { ...approval }
    },
    /** Direkt vor jeder Eingabe in den Prüftab: trägt die Freigabe dieses Werkzeug noch (mit `serial`: genau diese)? */
    allows(id: string, tool: CheckTool, serial?: number): boolean {
      const grant = byId.get(id)
      if (!grant) return false
      if (serial !== undefined) return stepRefusal(grant, tool, serial) === undefined
      return !check(grant) && approvalRefusal(grant, tool) === undefined
    },
    /** Warum ein Schritt unter der Freigabe `serial` nicht mehr gilt, vor Eingabe und vor Rückgabe; sonst nichts. */
    stepRefusal(id: string, tool: CheckTool, serial: number): StudioRefusal | undefined {
      const grant = byId.get(id)
      return grant ? stepRefusal(grant, tool, serial) : 'not-bound'
    },
    /**
     * Ob der Grant jetzt trägt: ausgegeben und in der Frist, oder eingelöst mit
     * offener Verbindung. Sonst hilft nur ein neues Token (Wecken) oder die Datei.
     */
    live(id: string): boolean {
      const grant = byId.get(id)
      if (!grant || check(grant)) return false
      return grant.state === 'issued' || (open.get(id) ?? 0) > 0
    },
    /** `report_result` ohne Pipe, für eine Session im Prozess (ollama-integration/10): dieselben Prüfungen. */
    async report(id: string, input: unknown): Promise<Answer> {
      const grant = byId.get(id)
      const answer = await call(REPORT_RESULT, input, grant)
      if ('reason' in answer) parts.refused?.(answer.reason, grant, input)
      return answer
    },
    connect
  }
}
