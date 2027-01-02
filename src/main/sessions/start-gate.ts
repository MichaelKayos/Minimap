/**
 * Ob in einem Ordner etwas starten darf: die Rechte der Umgebung und die Kontoauswahl des Projekts
 * (mehrere-konten/18, D19). `startNewSession` fragt es vor dem Start und nach jedem Warten, denn beides kann sich
 * inzwischen geändert haben.
 */
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import type { AbsolutePath } from '../../shared/brands'
import { refusalFailure } from '../../shared/cli-calls/refusal'
import type { Failure } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { ClaudeCli, StartInput } from '../ports/claude-cli'

interface Gate {
  terminalAllowed?: ((root: string, cwd: string, model?: string, providerId?: string) => boolean) | undefined
  cli: Pick<ClaudeCli, 'accountStop'>
}

/** Warum der Start nicht darf, sonst nichts. Ohne Konto zählt das erste seines Anbieters. */
export function startRefusal(
  { cli, terminalAllowed }: Gate,
  root: AbsolutePath,
  { account, model, providerId }: StartInput,
  cwd: string
): { failure: Failure } | undefined {
  if (terminalAllowed && !terminalAllowed(root, cwd, model, providerId))
    return { failure: { kind: 'invalid-input', message: messages().failures.common.executionDenied } }
  const off = cli.accountStop?.(root, account ?? providerId ?? DEFAULT_PROVIDER_ID, cwd)
  return off && { failure: refusalFailure(off) }
}

/** Fehler vor dem Start und beim Bestätigen der Reservierung. */
export function preparationFailure(reason: 'storage' | 'busy'): { failure: Failure } {
  return reason === 'busy'
    ? { failure: { kind: 'busy', message: messages().nativeChat.writer.busy } }
    : { failure: { kind: 'not-started', message: messages().failures.newSession.storage } }
}
