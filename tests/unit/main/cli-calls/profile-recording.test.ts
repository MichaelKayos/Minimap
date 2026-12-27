/**
 * Aufzeichnung der Abbildung der Berechtigungsprofile (cli-aufrufe/28) je Weg und Modus, aufgezeichnet vor dem Umzug
 * der Abbildung in den Aufrufkatalog unter `fixtures/cli-aufrufe/<weg>/modus-<modus>.json` und seither damit
 * verglichen: `claude --bg` über Pipes und in der PTY mit jedem Modus des Dialogs, `agy -i` mit jedem Modus und die
 * Turn-Parameter von Codex je Profil, mit und ohne Shell, dazu die Thread-Parameter je Profil (Q43, seit 31). Chat, Agenten-Turn und `agy`-Turn je Profil stehen in den
 * Aufzeichnungen ihrer Wege. Dazu der Vergleich: Ein Profil aus der Abbildung des Katalogs ergibt denselben Aufruf
 * wie das Wort der CLI, das ihm nach der Spec (Q16) entspricht. Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'
import { terminalCall } from '@src/shared/claude/claude-cli'
import { AUTOPILOT_PATH, DEFAULT_AUTOPILOT_PROFILE } from '@src/shared/autopilot/autopilot-profile'
import { antigravityTerminalCall, antigravityTerminalInput } from '@src/shared/cli-calls/antigravity'
import { backgroundStartCall } from '@src/shared/cli-calls/claude-runs'
import { codexThreadPolicy, codexTurnPolicy } from '@src/shared/cli-calls/codex'
import { composeCall } from '@src/shared/cli-calls/compose'
import { ANTIGRAVITY_MODES } from '@src/shared/cli-calls/profiles'
import { profileOfMode } from '@src/shared/cli-calls/start-profiles'
import type { PathOverrides, PerCall, ProfileId } from '@src/shared/cli-calls/types'
import { permissionModes } from '@src/shared/new-session'

const ROOT = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe')

function expectRecorded(name: string, value: unknown) {
  const file = join(ROOT, name + '.json')
  const bytes = JSON.stringify(value, null, 2) + '\n'
  if (process.env['UPDATE_GOLDEN'] === '1') {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  expect(bytes, 'Aufzeichnung ' + name).toBe(readFileSync(file, 'utf8'))
}

const start = { folder: '/projekt', prompt: 'Text' }

function args(path: string, call: ReturnType<typeof terminalCall> | PerCall, overrides: PathOverrides = {}) {
  if ('reason' in call) return call
  const plan = composeCall(path, overrides, call)
  return 'reason' in plan ? plan : plan.args
}

/**
 * Seit cli-aufrufe/31 setzt der Dialog ein Profil statt des Worts, ein Wort ohne Profil der Vorgabe (`auto`,
 * `dontAsk`) über eine Abweichung des Terminalprofils; die nimmt `claude --bg` über Pipes mit (Q44). Beides ergibt
 * den aufgezeichneten Aufruf.
 */
const startWith = (mode: (typeof permissionModes)[number]) => {
  const profile = profileOfMode('claude', mode)
  if (profile) return { input: { ...start, profile }, overrides: {} }
  const overrides = { profiles: { workspace: { 'permission-mode': { value: mode } } } }
  return { input: { ...start, profile: 'workspace' as const }, overrides }
}

it.each(permissionModes)('claude --bg mit Modus %s wie aufgezeichnet', (mode) => {
  const { input, overrides } = startWith(mode)
  expectRecorded('claude-background/modus-' + mode, {
    args: args('claude.background', backgroundStartCall(input), overrides)
  })
})

it.each(permissionModes)('claude --bg in der PTY mit Modus %s wie aufgezeichnet', (mode) => {
  const { input, overrides } = startWith(mode)
  expectRecorded('claude-terminal/modus-' + mode, { args: args('claude.terminal', terminalCall(input), overrides) })
})

it('der Autopilot startet ab Werk wie vorher mit auto (Q45)', () => {
  const call = backgroundStartCall({ ...start, profile: DEFAULT_AUTOPILOT_PROFILE })
  expect(args(AUTOPILOT_PATH, call)).toEqual(recorded('claude-background/modus-auto').args)
})

it.each(ANTIGRAVITY_MODES)('agy -i mit Modus %s wie aufgezeichnet', (mode) => {
  const input = antigravityTerminalInput('Text')
  if ('reason' in input) throw new Error(input.reason)
  expectRecorded('antigravity-terminal/modus-' + mode, {
    args: args('antigravity.terminal', {
      ...antigravityTerminalCall({ profile: profileOfMode('gemini', mode) }),
      input
    })
  })
})

const codexProfiles = ['read-only', 'approval', 'workspace', 'full'] as const
it.each(codexProfiles.flatMap((profile) => [false, true].map((shell) => [profile, shell] as const)))(
  'Codex-Turn mit Profil %s, Shell %s wie aufgezeichnet',
  (profile, shell) => {
    const policy = codexTurnPolicy({ profile, cwd: 'C:\\repo' }, shell)
    expectRecorded('codex-chat/profil-' + profile + (shell ? '-shell' : ''), JSON.stringify(policy))
  }
)

it.each(codexProfiles.flatMap((profile) => [false, true].map((shell) => [profile, shell] as const)))(
  'Codex-Thread mit Profil %s, Shell %s wie aufgezeichnet (Q43)',
  (profile, shell) => {
    const policy = codexThreadPolicy(profile, shell)
    expectRecorded('codex-chat/thread-' + profile + (shell ? '-shell' : ''), JSON.stringify(policy))
  }
)

/** Die Vorgabe der Abbildung (Spec, Q16): je Profil der Modus, den der Dialog heute als Wort der CLI setzt. */
const backgroundModes = { 'read-only': 'plan', approval: 'manual', workspace: 'acceptEdits', full: 'bypassPermissions' }
const agyModes = { 'read-only': 'plan', workspace: 'accept-edits', full: 'auto' }
const recorded = (name: string) => JSON.parse(readFileSync(join(ROOT, name + '.json'), 'utf8')) as { args: unknown }

it.each(Object.entries(backgroundModes))('claude --bg mit Profil %s wie mit Modus %s', (profile, mode) => {
  const chosen = { id: profile as ProfileId }
  const background = backgroundStartCall(start)
  const terminal = terminalCall(start)
  if ('reason' in background || 'reason' in terminal) throw new Error('too-large')
  expect(args('claude.background', { ...background, profile: chosen })).toEqual(
    recorded('claude-background/modus-' + mode).args
  )
  expect(args('claude.terminal', { ...terminal, profile: chosen })).toEqual(
    recorded('claude-terminal/modus-' + mode).args
  )
})

it.each(Object.entries(agyModes))('agy -i mit Profil %s wie mit Modus %s', (profile, mode) => {
  const input = antigravityTerminalInput('Text')
  if ('reason' in input) throw new Error(input.reason)
  const chosen = { id: profile as ProfileId }
  expect(args('antigravity.terminal', { values: {}, input, profile: chosen })).toEqual(
    recorded('antigravity-terminal/modus-' + mode).args
  )
})

it('agy -i bietet approval nicht an', () => {
  const input = { kind: 'argument', value: '' } as const
  expect(composeCall('antigravity.terminal', {}, { values: {}, input, profile: { id: 'approval' } })).toEqual({
    reason: 'value-invalid'
  })
})
