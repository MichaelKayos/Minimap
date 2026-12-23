/**
 * Der Schritt jedes Starts, bevor der Prompt an die CLI geht (cli-aufrufe/36):
 * setzt Worktree, Branch, Basis, Projekt, Umgebung, Datum, Sprache, Anbieter
 * und Modell ein (`fillStartPlaceholders`) und gibt denselben Kontext dem Aufruf
 * für Zusatzargumente und Zusatzvariablen mit (cli-aufrufe/35). Außerhalb eines
 * Worktrees liest er Branch und Basis über den Git-Port im Startordner, nur wenn
 * der Prompt oder die gespeicherten Zusatzargumente des Anbieters sie nennen.
 */
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import type { AgentWorktree } from '../../shared/git/worktree-agent'
import { processLanguage } from '../../shared/i18n/current'
import { isoDay } from '../../shared/template-variables/app'
import { environmentContext } from '../../shared/template-variables/environment'
import { fillStartPlaceholders, startNeedsGit } from '../../shared/template-variables/start'
import type { TemplateContext } from '../../shared/template-variables/types'
import { overridesNeedGit } from '../../shared/cli-calls/template'
import type { PathOverrides } from '../../shared/cli-calls/types'
import { readBranchAndBase } from './branch-and-base'
import type { BranchReads } from '../ports/git-reads'
import type { StartInput } from '../ports/claude-cli'

interface StartPlace {
  environmentPath: string
  cwd: string
  worktree: AgentWorktree | undefined
}

interface StartDependencies {
  gitCli?: BranchReads | undefined
  literalPrompt?: boolean | undefined
  /** Die gespeicherten Abweichungen je Weg (cli-aufrufe/08): Nennen sie Branch oder Basis, liest der Start Git. */
  callOverrides?: { of(path: string): PathOverrides } | undefined
}

/**
 * Die Wege, die ein Start einer Session je Anbieter nimmt und die ihren Kontext nur von hier bekommen: Der Befehl für
 * die PTY wartet nicht auf Git (`claude.terminal`, `antigravity.terminal`); `claude --bg` liest es sonst der Startdienst.
 */
const START_PATHS: Readonly<Record<string, readonly string[]>> = {
  claude: ['claude.background', 'claude.autopilot', 'claude.terminal'],
  gemini: ['antigravity.terminal']
}

/** Braucht der Start Git: außerhalb eines Worktrees, wenn der Prompt oder die Zusatzargumente des Anbieters es nennen. */
function needsGit(dependencies: StartDependencies, prompt: string | undefined, provider: string): boolean {
  const { callOverrides } = dependencies
  if (prompt !== undefined && startNeedsGit(prompt)) return true
  return !!callOverrides && (START_PATHS[provider] ?? []).some((path) => overridesNeedGit(callOverrides.of(path)))
}

/**
 * Setzt die Variablen des Starts in den Prompt und gibt ihren Kontext dem Aufruf mit (`template`, cli-aufrufe/35).
 * Ein wörtlicher Prompt (Übergabe an ein Terminal) und ein Start ohne Prompt behalten ihren Text.
 */
export async function fillStartInput(
  dependencies: StartDependencies,
  input: StartInput,
  place: StartPlace,
  now = new Date()
): Promise<StartInput> {
  const prompt = dependencies.literalPrompt ? undefined : input.prompt
  const { environmentPath, cwd, worktree } = place
  const provider = input.providerId ?? DEFAULT_PROVIDER_ID
  const git =
    !worktree && dependencies.gitCli && needsGit(dependencies, prompt, provider)
      ? await readBranchAndBase(dependencies.gitCli, cwd).catch(() => undefined)
      : undefined
  const context: TemplateContext = {
    worktree,
    git,
    environment: environmentContext(environmentPath),
    date: isoDay(now),
    language: processLanguage(),
    provider,
    model: input.model
  }
  return {
    ...input,
    ...(prompt !== undefined && { prompt: fillStartPlaceholders(prompt, context) }),
    template: context
  }
}
