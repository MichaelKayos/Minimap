import * as v from 'valibot'
import { childEntry, type AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { ecsObjectSchema } from '../../shared/studio/ecs-identity'
import type { createEcsRegistry } from '../../shared/studio/ecs-registry'
import { checkEcsChanges, ecsEditSchema, ecsExpectedSchema, ecsHistorySchema } from '../../shared/studio/ecs-revisions'
import type { EnvironmentFiles } from '../ports/environment-files'
import { STUDIO_FOLDER } from '../../shared/studio/folder'

const folder = childEntry(STUDIO_FOLDER, 'ecs')
const maxBytes = 1_000_000
type Files = Pick<EnvironmentFiles, 'readText' | 'update' | 'hash' | 'makeFolder'>
type Target = v.InferOutput<typeof ecsObjectSchema>
type History = v.InferOutput<typeof ecsHistorySchema>
type Expected = v.InferOutput<typeof ecsExpectedSchema>
type Edit = v.InferOutput<typeof ecsEditSchema>
type Command = Edit | { expected: Expected; direction: 'undo' | 'redo' }
interface Local {
  version: string
  selection: string[]
  undo: Frame[]
  redo: Frame[]
}
interface Frame {
  revision: number
  selection: string[]
}
interface Loaded {
  history: History
  version: string
}

function initial({ type, id }: Target): History {
  return { type, id, schema_version: 1, generation: 0, head: 0, revisions: [] }
}

function matches(expected: Expected | null, loaded: Loaded) {
  if (!expected) return loaded.history.head === 0
  return expected.revision === loaded.history.head && expected.version === loaded.version
}

function plan(
  history: History,
  local: Local,
  command: Command
): { history: History; local: Local } | Refused<'no-history'> {
  const { head, revisions } = history
  const here = { revision: head, selection: local.selection }
  const generation = history.generation + 1
  if ('direction' in command) {
    const from = command.direction
    const to = from === 'undo' ? 'redo' : 'undo'
    const frame = local[from].at(-1)
    if (!frame) return { reason: 'no-history' } as const
    return {
      history: { ...history, generation, head: frame.revision },
      local: { ...local, selection: frame.selection, [from]: local[from].slice(0, -1), [to]: [...local[to], here] }
    }
  }
  const revision = revisions.length + 1
  const added = { revision, parent: head || null, graph: command.graph, origin: command.origin }
  return {
    history: { ...history, generation, head: revision, revisions: [...revisions, added] },
    local: { ...local, selection: command.selection, undo: head ? [...local.undo, here] : [], redo: [] }
  }
}

/** Ein Bearbeitungskontext je Ziel. Die Datei enthält weder den absoluten
 * Umgebungspfad noch persönliche Auswahl oder Rücknahmestapel. */
export function createEcsRevisions(
  files: Files,
  environment: AbsolutePath,
  target: Target,
  registry: ReturnType<typeof createEcsRegistry>
) {
  const object = { ...target }
  const entry = childEntry(folder, files.hash.sha256OfText(JSON.stringify([object.type, object.id])) + '.json')
  let local: Local | undefined
  const context = (version: string): Local =>
    local?.version === version ? local : { version, selection: [], undo: [], redo: [] }

  async function load(): Promise<Loaded | Refused | Refused<'wrong-environment' | 'invalid-format'>> {
    if (!entry || !v.is(ecsObjectSchema, object) || object.environment !== environment)
      return { reason: 'wrong-environment' }
    const read = await files.readText(environment, entry, { maxBytes })
    if ('reason' in read) return read.reason === 'missing' ? { history: initial(object), version: '' } : read
    const parsed = v.safeParse(ecsHistorySchema, read.text)
    if (!parsed.success || parsed.output.id !== object.id || parsed.output.type !== object.type)
      return { reason: 'invalid-format' }
    return { history: parsed.output, version: read.version }
  }

  function view({ history, version }: Loaded) {
    const { head, revisions } = history
    const snapshot = revisions[head - 1]
    if (!snapshot) return { reason: 'missing' } as const
    return {
      object: { ...object },
      expected: { revision: head, version },
      head: snapshot,
      revisions,
      selection: [...context(version).selection]
    }
  }

  async function read() {
    const loaded = await load()
    return 'reason' in loaded ? loaded : view(loaded)
  }

  async function save(text: string, expected: Expected | null) {
    if (!entry) return { reason: 'invalid-format' } as const
    if (Buffer.byteLength(text) > maxBytes) return { reason: 'too-large' } as const
    if (!expected) {
      const created = await files.makeFolder(environment, folder, { parents: true })
      if (typeof created !== 'string') return created
    }
    return files.update(environment, entry, () => text, {
      expect: expected ? { version: expected.version } : 'absent',
      maxBytes
    })
  }

  function encode(history: History, next: History) {
    const after = next.revisions[next.head - 1]
    if (!after) return { reason: 'invalid-format' } as const
    const invalid = checkEcsChanges(registry, history.revisions[history.head - 1]?.graph, after.graph)
    if (invalid) return invalid
    const text = JSON.stringify(next)
    return v.is(ecsHistorySchema, text) ? text : ({ reason: 'invalid-format' } as const)
  }

  async function apply(proposed: Command) {
    const loaded = await load()
    if ('reason' in loaded) return loaded
    const { history, version } = loaded
    if (!matches(proposed.expected, loaded)) return { reason: 'conflict', current: view(loaded), proposed } as const
    const next = plan(history, context(version), proposed)
    if ('reason' in next) return next
    const text = encode(history, next.history)
    if (typeof text !== 'string') return text
    const saved = await save(text, proposed.expected)
    if ('reason' in saved) {
      if (saved.reason === 'changed' || saved.reason === 'exists')
        return { reason: 'conflict', current: await read(), proposed } as const
      return saved
    }
    local = { ...next.local, version: saved.version }
    return view({ history: next.history, version: saved.version })
  }

  async function move(direction: 'undo' | 'redo', input: Expected) {
    const parsed = v.safeParse(ecsExpectedSchema, input)
    if (!parsed.success) return { reason: 'invalid-command' } as const
    return apply({ direction, expected: parsed.output })
  }
  return {
    read,
    async edit(input: Edit) {
      const parsed = v.safeParse(ecsEditSchema, input)
      if (!parsed.success) return { reason: 'invalid-command' } as const
      return apply(parsed.output)
    },
    undo: (expected: Expected) => move('undo', expected),
    redo: (expected: Expected) => move('redo', expected)
  }
}
