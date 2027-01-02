/** Die Frage des Tors (`./gate.ts`), ob der Zugriff eines Aufrufers auf ein Ziel gilt. */
import type { AccessVerdict } from '../../shared/agent-api/access'
import { hasHolder, type Caller } from '../../shared/agent-api/caller'
import type { AgentApiReason, AgentOperation } from '../../shared/agent-api/define-operation'
import type { AbsolutePath } from '../../shared/brands'
import type { AccessRegister } from './access-register'

/** Worauf eine Operation zielt, so wie `accessFor` es braucht. */
export interface AccessScope<Environment extends AbsolutePath | undefined = AbsolutePath> {
  environment: Environment
  /** „Seite mitsenden“ des Fensters (Q2); ohne Fenster `true`. */
  pageIncluded: boolean
  userActive?: boolean
}

/** Eine Frage an das Register: `check`, das eine Anfrage anlegt, oder `peek`, ohne Wirkung. */
export type AskAccess = (
  ...question: Parameters<AccessRegister['check']>
) => AccessVerdict | { readonly reason: 'operation-failed' }

/**
 * Warum der Zugriff auf dieses Ziel nicht gilt; `undefined`, wenn er gilt. `ask` ist `check` oder, ohne Wirkung, `peek`.
 * Für ein Fenster (`owner`) fragt niemand das Register, auch „Seite mitsenden“ und die Eingabe des Nutzers zählen nicht:
 * Es ist der Nutzer selbst (E86). Auch eine Erweiterung (`plugin`) hat dort keinen Halter; ihr Recht ist `calls`. Die
 * Umgebungen vergleicht es genau, wie `windowFor`; das irrt nur zur sicheren Seite.
 */
export function denied(
  ask: AskAccess,
  { access }: AgentOperation,
  caller: Caller,
  scope: AccessScope<AbsolutePath | undefined>
): AgentApiReason | undefined {
  if (caller.kind === 'starter') return 'no-access'
  const { environment } = scope
  if (!hasHolder(caller)) return caller.environment === environment ? undefined : 'outside-scope'
  if (environment === undefined) return 'outside-scope'
  // Aufrufer und Stufe zuletzt: Ein Feld gleichen Namens im Ziel eines Handlers senkte sonst die verlangte Stufe.
  const verdict = ask({ ...scope, environment, caller, required: access })
  return 'reason' in verdict ? verdict.reason : undefined
}

/** Eine höhere Stufe für einzelne Felder des Stroms prüfen, ohne eine Anfrage anzulegen. */
export function mayControl(peek: AskAccess, caller: Caller, scope: AccessScope<AbsolutePath | undefined>) {
  const { environment } = scope
  if (!hasHolder(caller) || !environment) return false
  const verdict = peek({ ...scope, environment, caller, required: 'control' })
  return 'ok' in verdict && verdict.level === 'control'
}
