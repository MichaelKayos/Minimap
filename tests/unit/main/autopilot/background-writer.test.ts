import { it, expect, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import { pendingBackground } from '@src/main/sessions/background-writer'
import { startCause } from '@src/shared/autopilot/unattended-start'
import { pathPlatformFor } from '@src/shared/path-containment'
import { Failed } from '@src/shared/failure'
import { startDependencies, environment, TICKET, worktree, useStartWorld } from './start-ticket-world'

useStartWorld()

it('gibt die Arbeitskopie nach belegter Startverweigerung einmal frei und versucht nichts erneut', async () => {
  const dispose = vi.fn()
  const cli = vi.fn(async () => {
    throw new Failed('not-started', 'Nicht gestartet')
  })
  const { deps } = startDependencies(cli)
  deps.claimAutomationFolder = async () => ({ dispose })
  deps.holdBackground = vi.fn()
  expect(await startTicketUnattended(deps, environment, TICKET)).toMatchObject({
    reason: 'start-failed',
    failure: 'not-started'
  })
  expect(dispose).toHaveBeenCalledExactlyOnceWith()
  expect(deps.holdBackground).not.toHaveBeenCalled()
  expect(cli).toHaveBeenCalledOnce()
})

it.each(['Kennung fehlt', 'Antwort unlesbar', 'Kanal verloren', 'abgelehnt'])(
  'hält die Belegung nach unklarem Start ohne Klick (%s)',
  async (scenario) => {
    const dispose = vi.fn()
    const background = pendingBackground(pathPlatformFor(process.platform))
    const holdBackground = vi.fn(background.hold)
    const cli = vi.fn(async () => {
      if (scenario === 'Kanal verloren') throw new Error('Verbindung weg')
      return {
        stdout: scenario === 'Kennung fehlt' ? 'backgrounded · unbekannt1' : '?',
        stderr: '',
        exitCode: scenario === 'abgelehnt' ? 1 : 0
      }
    })
    const { deps } = startDependencies(cli)
    deps.claimAutomationFolder = async () => ({ dispose })
    deps.holdBackground = holdBackground
    const outcome = await startTicketUnattended(deps, environment, TICKET)
    expect(outcome).toMatchObject({ reason: 'start-failed' })
    if (scenario === 'abgelehnt') {
      expect(dispose).toHaveBeenCalledOnce()
      expect(holdBackground).not.toHaveBeenCalled()
      return
    }
    expect(dispose).not.toHaveBeenCalled()
    expect(holdBackground).toHaveBeenCalledOnce()
    await background.begin()(new Map(), async () => [])
    expect(dispose).not.toHaveBeenCalled()
    expect(cli).toHaveBeenCalledOnce()
  }
)
it('nennt die belegte Arbeitskopie als Grund und startet keinen Prozess', async () => {
  const cli = vi.fn()
  const { deps } = startDependencies(cli)
  deps.claimAutomationFolder = async () => undefined
  const outcome = await startTicketUnattended(deps, environment, TICKET)
  expect(outcome).toMatchObject({ reason: 'start-failed', failure: 'busy', worktree })
  expect(startCause({ reason: 'start-failed', failure: 'busy' })).toBe('checkout-busy')
  expect(cli).not.toHaveBeenCalled()
})
