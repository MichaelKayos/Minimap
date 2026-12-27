/**
 * Der Schritt jedes Starts, bevor der Prompt an die CLI geht (cli-aufrufe/36):
 * setzt Worktree, Branch, Basis, Projekt, Umgebung, Datum, Sprache, Anbieter
 * und Modell ein (`fillStartPlaceholders`) und gibt denselben Kontext dem Aufruf
 * für Zusatzargumente und Zusatzvariablen mit (cli-aufrufe/35). Außerhalb eines
 * Worktrees liest er Branch und Basis über den Git-Port im Startordner, nur wenn
 * der Prompt sie nennt; für die Zusätze liest sie der Startdienst selbst.
 */
import { DEFAULT_PROVIDER_ID } from '../../shared/agent-provider'
import type { AgentWorktree } from '../../shared/git/worktree-agent'
import { processLanguage } from '../../shared/i18n/current'
import { isoDay } from '../../shared/template-variables/app'
import { environmentContext } from '../../shared/template-variables/environment'
import { fillStartPlaceholders, startNeedsGit } from '../../shared/template-variables/start'
import type { TemplateContext } from '../../shared/template-variables/types'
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
    !worktree && dependencies.gitCli && prompt !== undefined && startNeedsGit(prompt)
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
