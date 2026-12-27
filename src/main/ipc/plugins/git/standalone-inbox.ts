/**
 * Die Inbox ohne laufende App (`app/inbox-stdio.ts`, ADR 0020): die Gruppe `inbox` des Ports `Git` über ein eigenes
 * `git`. Eine eigene Datei neben `service.ts`, damit der Einstieg der stdio-Inbox nicht die Worktrees, Workflows und
 * Prüfungen mitbündelt (architecture/134).
 */
import { gitInbox } from '../../../git/port-commands'
import type { GitInbox } from '../../../ports/git'
import type { GitCli } from '../../../ports/git-cli'

export const createInboxReader = (cli: Pick<GitCli, 'trackedInbox' | 'listWorktrees'>): GitInbox => gitInbox(cli)
