/** Die Befehle des Projekt-Kits in der Reihenfolge der Hilfe; ein neuer Befehl ist ein Modul und eine Zeile hier. */
import type { Command } from '../command'
import { agentsCommand } from './agents'
import { helpCommand, versionCommand } from './about'
import { blockersCommand } from './blockers'
import { boardCommand } from './board'
import { environmentCommand } from './environment'
import { pullRequestCommand, pullRequestsCommand } from './pull-requests'
import { statusCommand } from './status'
import { ticketCommand } from './ticket'
import { ticketsCommand } from './tickets'
import { traceCommand } from './trace'
import { workflowsCommand } from './workflows'

export const commands: readonly Command[] = [
  statusCommand,
  boardCommand,
  ticketsCommand,
  ticketCommand,
  blockersCommand,
  pullRequestsCommand,
  pullRequestCommand,
  workflowsCommand,
  agentsCommand,
  traceCommand,
  environmentCommand,
  versionCommand,
  helpCommand
]
