/** Was die Handler über das fragende Fenster wissen müssen. */
import type { WebContents } from 'electron'
import { sessions } from '../../../shared/contract/sessions'
import { Failed } from '../../../shared/failure'
import type { SessionProgress } from '../../../shared/session-progress'
import { messages } from '../../../shared/i18n/current'
import { environmentOf } from '../../windows'
import { publish } from '../publish'

export function environmentPathOf(contents: WebContents): string {
  const environment = environmentOf(contents)
  if (!environment) throw new Failed('gone', messages().failures.common.noEnvironment)
  return environment.path
}

export function reportSessionProgress(window: WebContents, progress: SessionProgress): void {
  if (Number.isSafeInteger(progress.requestId) && !window.isDestroyed()) {
    publish(window, sessions.progress, progress)
  }
}
