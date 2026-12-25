/** `workflows`: die Dateien unter `.minimap/workflows/`, gelesen wie in der App. Ob ein Workflow starten darf, prüft das Kit nicht. */
import { createHash } from 'node:crypto'
import { childEntry, ROOT_ENTRY } from '../../../src/shared/brands'
import { readWorkflowFile, workflowSummary } from '../../../src/shared/workflows/file'
import type { Command, Need } from '../command'
import type { Problem } from '../files'
import { folderFiles } from '../folder'
import { listLine } from '../text'

const FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'workflows')

const RUNS: Need = {
  what: 'workflow-runs',
  name: 'Läufe von Workflows',
  why: 'ihr Zustand liegt nicht im Projektordner'
}

const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex')

const stateWords = { draft: 'Entwurf', published: 'veröffentlicht', archived: 'archiviert' } as const

interface WorkflowInfo {
  id: string
  name: string
  /** `null` für einen Entwurf. */
  version: string | null
  state: keyof typeof stateWords
  path: string
}

export const workflowsCommand: Command = {
  name: 'workflows',
  usage: '',
  purpose: 'Workflows mit Fassung und Zustand',
  arguments: [0, 0],
  options: {},
  run(_call, { files }) {
    const { found, problems } = folderFiles(files, FOLDER, '.bpmn')
    const workflows: WorkflowInfo[] = []
    const refuse = (file: string, { reason }: Pick<Problem, 'reason'>) => void problems.push({ file, reason })
    for (const file of found) {
      if ('reason' in file) {
        refuse(file.path, file)
        continue
      }
      const read = readWorkflowFile(file.name, file.text, sha256)
      if ('reason' in read) {
        refuse(file.path, read)
        continue
      }
      const { id, name, version, archived } = workflowSummary({ ...read, revision: sha256(file.text) })
      const state = archived ? 'archived' : version === undefined ? 'draft' : 'published'
      workflows.push({ id, name, version: version ?? null, state, path: file.path })
    }
    return {
      data: { workflows },
      text: [
        `# Workflows (${workflows.length})`,
        '',
        ...workflows.map(({ id, name, version, state, path }) =>
          listLine(name || id, version !== null && `Fassung ${version}`, stateWords[state], id, path)
        )
      ].join('\n'),
      problems,
      needsMinimap: [RUNS]
    }
  }
}
