/** `agenten`: die Agentenprofile unter `.minimap/agents/`, nach derselben Regel wie in der Inbox der App. */
import { agentProfileDir } from '../../../src/shared/agent-profiles/files'
import type { AgentProfile } from '../../../src/shared/agent-profiles/model'
import { listProfiles } from '../../../src/shared/agent-profiles/read'
import type { Command, Need } from '../command'
import type { ProblemReason } from '../files'
import { folderFiles } from '../folder'
import { listLine } from '../text'

const RIGHTS: Need = {
  what: 'agent-rights',
  name: 'Rechte und mitgelieferte Agenten',
  why: 'gezeigt sind nur die Profile im Projekt'
}

/** Wann der Agent arbeitet, wie es die App auf Deutsch nennt (ein Test vergleicht). */
export const ACTIVATION_WORDS: Readonly<Record<AgentProfile['activation'], string>> = {
  addressed: 'bei Adressierung',
  manual: 'manuell',
  disabled: 'deaktiviert'
}

export const agentsCommand: Command = {
  name: 'agenten',
  usage: '',
  purpose: 'Agentenprofile mit Anbieter, Modell und Aktivierung',
  arguments: [0, 0],
  options: {},
  run(_call, { files }) {
    const { found, problems } = folderFiles(files, agentProfileDir, '.md')
    const byName = new Map(found.map((file) => [file.name, file]))
    const listed = listProfiles<{ reason: ProblemReason }>(
      [...byName.keys()],
      (name) => byName.get(name) ?? { reason: 'missing' }
    )
    const agents = []
    for (const entry of listed) {
      const path = `${agentProfileDir}/${entry.file}`
      if ('reason' in entry) problems.push({ file: path, reason: entry.reason })
      else {
        const { id, name, description, provider, model, effort, activation } = entry.profile
        agents.push({ id, name, description, provider, model, effort, activation, path })
      }
    }
    return {
      data: { agents },
      text: [
        `# Agenten (${agents.length})`,
        '',
        ...agents.map(({ id, name, provider, model, activation }) =>
          listLine(name, id, provider, `Modell ${model}`, `Aktivierung ${ACTIVATION_WORDS[activation]}`)
        )
      ].join('\n'),
      problems,
      needsMinimap: [RIGHTS]
    }
  }
}
