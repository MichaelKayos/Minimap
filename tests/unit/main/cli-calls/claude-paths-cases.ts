/**
 * Wie die Aufzeichnung der übrigen Claude-Wege (cli-aufrufe/03) die Adapter über einer Ersatz-Plattform baut: seit der
 * Migration über den Startdienst (`cliCallsOn`). Nur dieser Teil folgte ihr; Fälle und Aufzeichnungen blieben.
 */
import { claudeCli } from '@src/main/adapters/claude-cli'
import { checkAccess, probeLogin } from '@src/main/adapters/claude-native/access'
import { probeClaude } from '@src/main/adapters/claude-native/protocol'
import { claudeProvider } from '@src/main/adapters/claude-provider'
import { createBackgroundTurns } from '@src/main/adapters/claude-provider/background-turns'
import { claudeTurns } from '@src/main/adapters/claude-provider/turns'
import { claudeQuota } from '@src/main/adapters/quota/claude'
import { createCommitSuggest } from '@src/main/git/commit-suggest'
import type { AttachId, ClaudeProcess, StartInput } from '@src/main/ports/claude-cli'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { attachCall, terminalCall } from '@src/shared/claude/claude-cli'
import { fakeClaudeData } from '@tests/fakes/claude-data'
import { cliCallsOn as callsOn, terminalCommand } from '@tests/fakes/cli-calls'
import { safeStored } from '@tests/fakes/safe-mode'
import { accountCalls } from '@src/main/adapters/claude-account'
import type { AccountGate } from '@src/main/ports/agent-cli'

/** Ein festgehaltener Start an der Plattform. */
export interface Recorded {
  launcher: 'print' | 'run' | 'terminal'
  args: string[]
  env?: Record<string, string>
  stdin?: string
  cwd?: string | null
}

type Platform = Required<ClaudeProcess>

let access: ReturnType<AccountGate['accessOf']> = { folder: '/home/nutzer/.claude', inherited: true }
/** Führt `run` in einem weiteren Konto aus (mehrere-konten/04), sonst gilt das erste. */
export async function inAccount(folder: string, run: () => Promise<unknown>): Promise<void> {
  const first = access
  access = { folder, inherited: false }
  try {
    await run()
  } finally {
    access = first
  }
}
const gate: AccountGate = {
  accessOf: () => access,
  admit: () => undefined,
  readable: () => true,
  reachable: async () => true
}
const cliCallsOn: typeof callsOn = (...parts) => {
  // Hier zählt nur der Aufruf: Was vor dem Start gegen das Konto spricht, prüft `claude-account`.
  const { checkStart: _check, ...calls } = accountCalls(callsOn(...parts), gate, 'konto')
  return calls
}
const signal = () => new AbortController().signal
const policy = {
  available: async () => true,
  managedMcpCommand: async () => '/opt/Minimap/bin/minimap-inbox',
  permissions: async () => ({ allow: ['Read'], deny: ['Bash'] }),
  savedBackgroundOptions: async () => ({ value: { stopped: true } })
}

export const claudeCase = {
  async turn(platform: Platform, input: TurnInput) {
    for await (const _event of claudeTurns(cliCallsOn(platform), policy).startTurn(input, signal()));
  },
  backgroundTurns: (platform: Platform) => createBackgroundTurns(cliCallsOn(platform), policy),
  cli: (platform: Platform) => claudeCli(cliCallsOn(platform)),
  terminal: (platform: Platform, input: StartInput) => {
    const call = terminalCall(input)
    return 'reason' in call ? call : terminalCommand(cliCallsOn(platform), call)
  },
  disclaimer: (platform: Platform) => terminalCommand(cliCallsOn(platform), terminalCall('bypass-disclaimer')),
  attach: (platform: Platform, attachId: AttachId) => terminalCommand(cliCallsOn(platform), attachCall(attachId)),
  runAuth: (platform: Platform) =>
    claudeProvider(
      cliCallsOn({ runClaude: platform.runClaude, claudeTerminal: platform.claudeTerminal }),
      claudeCli(cliCallsOn(platform)),
      fakeClaudeData().data
    ).authStatus(),
  access: (platform: Platform, cwd?: string, safeMode = false) =>
    checkAccess(cliCallsOn(platform, safeMode ? safeStored : undefined), async () => true, signal(), cwd),
  printAuth: (platform: Platform) =>
    probeLogin(cliCallsOn(platform), {
      cwd: '/projekt',
      deadline: Date.now() + 1000,
      signal: signal()
    }),
  probe: (platform: Platform, safeMode: boolean) =>
    probeClaude(cliCallsOn(platform, safeMode ? safeStored : undefined), async () => true, signal()),
  quota: (platform: Platform, safeMode = false) =>
    claudeQuota(cliCallsOn(platform, safeMode ? safeStored : undefined), signal()),
  commit: (platform: Platform, parts: Omit<Parameters<typeof createCommitSuggest>[0], 'calls'>) =>
    createCommitSuggest({ ...parts, calls: () => cliCallsOn(platform) }).suggest(absolutePath('/repo'), 1, 1)
}
