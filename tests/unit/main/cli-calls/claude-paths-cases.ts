/**
 * Wie die Aufzeichnung der übrigen Claude-Wege (cli-aufrufe/03) die Adapter über einer Ersatz-Plattform baut: seit der
 * Migration über den Startdienst (`cliCallsOn`). Nur dieser Teil folgte ihr; Fälle und Aufzeichnungen blieben.
 */
import { attachCommand, claudeCli } from '@src/main/adapters/claude-cli'
import { checkAccess } from '@src/main/adapters/claude-native/access'
import { probeClaude } from '@src/main/adapters/claude-native/protocol'
import { claudeProvider } from '@src/main/adapters/claude-provider'
import { createBackgroundTurns } from '@src/main/adapters/claude-provider/background-turns'
import { claudePrintAuth, claudeTurns } from '@src/main/adapters/claude-provider/turns'
import { claudeQuota } from '@src/main/adapters/quota/claude'
import { createCommitSuggest } from '@src/main/git/commit-suggest'
import type { AttachId, ClaudeProcess, StartInput } from '@src/main/ports/claude-cli'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { terminalCall } from '@src/shared/claude/claude-cli'
import { fakeClaudeData } from '@tests/fakes/claude-data'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { CLAUDE_SAFE_MODE } from '@src/shared/cli-calls/claude'
import { CLAUDE_SAFE_MODE_PATHS } from '@src/shared/cli-calls/safe-mode'
import type { StoredOverrides } from '@src/shared/cli-calls/types'

/** Ein festgehaltener Start an der Plattform. */
export interface Recorded {
  launcher: 'print' | 'run' | 'terminal'
  args: string[]
  env?: Record<string, string>
  stdin?: string
  cwd?: string | null
}

type Platform = Required<ClaudeProcess>
const signal = () => new AbortController().signal
const policy = {
  available: async () => true,
  managedMcpCommand: async () => '/opt/Minimap/bin/minimap-inbox',
  permissions: async () => ({ allow: ['Read'], deny: ['Bash'] }),
  savedBackgroundOptions: async () => true
}

/** Der abgesicherte Modus, wie ihn der Schalter in `cli-calls.json` schreibt: `safe-mode` auf allen vier Wegen (Q29). */
const safeStored: StoredOverrides = (path) => (CLAUDE_SAFE_MODE_PATHS.includes(path) ? CLAUDE_SAFE_MODE : {})

export const claudeCase = {
  async turn(platform: Platform, input: TurnInput) {
    for await (const _event of claudeTurns(cliCallsOn(platform), policy).startTurn(input, signal()));
  },
  backgroundTurns: (platform: Platform) => createBackgroundTurns(cliCallsOn(platform), policy),
  cli: (platform: Platform) => claudeCli(cliCallsOn(platform)),
  terminal: (platform: Platform, input: StartInput) => {
    const call = terminalCall(input)
    return 'reason' in call ? call : cliCallsOn(platform).terminal('claude.terminal', call)
  },
  disclaimer: (platform: Platform) =>
    cliCallsOn(platform).terminal('claude.terminal', terminalCall('bypass-disclaimer')),
  attach: (platform: Platform, attachId: AttachId) => attachCommand(cliCallsOn(platform), attachId),
  runAuth: (platform: Platform) =>
    claudeProvider(
      cliCallsOn({ runClaude: platform.runClaude, claudeTerminal: platform.claudeTerminal }),
      claudeCli(cliCallsOn(platform)),
      fakeClaudeData().data
    ).authStatus(),
  access: (platform: Platform, cwd?: string, safeMode = false) =>
    checkAccess(cliCallsOn(platform, safeMode ? safeStored : undefined), async () => true, signal(), cwd),
  printAuth: (platform: Platform) =>
    claudePrintAuth(cliCallsOn(platform), {
      cwd: '/projekt',
      deadline: Date.now() + 1000,
      signal: signal()
    }),
  probe: (platform: Platform, safeMode: boolean) =>
    probeClaude(cliCallsOn(platform, safeMode ? safeStored : undefined), async () => true, signal(), false, safeMode),
  quota: (platform: Platform, safeMode = false) =>
    claudeQuota(cliCallsOn(platform, safeMode ? safeStored : undefined), signal()),
  commit: (platform: Platform, parts: Omit<Parameters<typeof createCommitSuggest>[0], 'calls'>) =>
    createCommitSuggest({ ...parts, calls: cliCallsOn(platform) }).suggest(absolutePath('/repo'), 1, 1)
}
