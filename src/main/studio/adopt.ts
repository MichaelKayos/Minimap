/**
 * Die Quelle eines Prototyps aus „Prototyp erstellen“ (Q7, Q8): Er entsteht
 * ohne Quelle, seine Session baut den Clickdummy erst danach, und Bereich und
 * Thema erfragt sie beim Nutzer; den Pfad kennt beim Anlegen also niemand.
 * Darum übernimmt das Studio den Clickdummy, der im Arbeitsordner der
 * zugeordneten Session (S12: Worktree, sonst Ordner des Fensters) neu
 * erscheint, als Quelle dieses Prototyps. Was beim ersten Blick schon lag,
 * zählt nicht, auch nicht seine Kopie in einem Worktree, der erst danach als
 * Ordner der Session bekannt wird (eine eben gestartete Session steht oft noch
 * nicht in der Liste); ist nicht eindeutig, wem ein neuer gehört (zwei neue, zwei
 * Prototypen am selben Ort), übernimmt es nichts. Der erste Blick lebt nur im
 * Speicher: Was entsteht, während die App zu ist, bleibt „nicht eingerichtet“.
 * Geschrieben wird nur die Prototyp-Datei in der Ablage des Fensters (S2, S8).
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import type { StudioEntry } from '../../shared/studio/model'
import type { EnvironmentFiles } from '../ports/environment-files'
import { findClickdummies } from './read'
import type { StudioSources } from './sources'
import { changePrototype } from './write'

type Editable = Extract<StudioEntry, { kind: 'editable' }>

/** Der Arbeitsordner einer Session kommt aus ihren gespeicherten Angaben (`Session.worktree`). */
const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))

interface AdoptionParts {
  files: EnvironmentFiles
  sources: Pick<StudioSources, 'fileRoot'>
}

/** Je Prototyp ohne Quelle mit Session: der Ordner, in dem er sucht, und die Clickdummies, die dort schon lagen. */
interface Seen {
  root: string
  paths: Set<string>
}

interface Adoption {
  /** Übernimmt neue Clickdummies als Quelle; `true`, wenn eine Datei geändert wurde. */
  adopt(environment: AbsolutePath, prototypes: readonly StudioEntry[]): Promise<boolean>
  /** Die Ordner außerhalb des Fensters, deren `.scratch/` das Studio dafür beobachtet. */
  roots(environment: AbsolutePath): string[]
  /** Eine andere Umgebung: alles vergessen. */
  forget(): void
}

export function createAdoption({ files, sources }: AdoptionParts): Adoption {
  const seen = new Map<string, Seen>()

  /** Die neuen Clickdummies des Prototyps seit dem ersten Blick; ab jetzt gelten auch sie als gesehen. */
  async function freshOf(environment: AbsolutePath, entry: Editable, taken: Set<string>): Promise<Seen> {
    const { root } = await sources.fileRoot(environment, entry.id)
    const folder = v.safeParse(rootSchema, root)
    const found = folder.success ? (await findClickdummies(files, folder.output)).map(({ path }) => path) : []
    const paths = found.filter((path) => !taken.has(path))
    const before = seen.get(entry.id)
    if (!before) {
      seen.set(entry.id, { root, paths: new Set(paths) })
      return { root, paths: new Set() }
    }
    before.root = root
    const fresh = paths.filter((path) => !before.paths.has(path))
    for (const path of fresh) before.paths.add(path)
    return { root, paths: new Set(fresh) }
  }

  return {
    async adopt(environment, prototypes) {
      const editable = prototypes.flatMap((entry) => (entry.kind === 'editable' ? [entry] : []))
      const taken = new Set(editable.flatMap(({ source }) => (source?.kind === 'file' ? [source.path] : [])))
      const waiting = editable.filter((entry) => entry.source === null && entry.session !== undefined)
      for (const id of seen.keys()) if (!waiting.some((entry) => entry.id === id)) seen.delete(id)
      const fresh = new Map<Editable, Seen>()
      for (const entry of waiting) fresh.set(entry, await freshOf(environment, entry, taken))
      // Eindeutig: genau ein neuer Clickdummy, und an seinem Ort kein zweiter Prototyp, der wartet.
      const rootsOf = [...seen.values()].map(({ root }) => root)
      let changed = false
      for (const [entry, { root, paths }] of fresh) {
        const [path, ...more] = paths
        if (!path || more.length || rootsOf.filter((one) => one === root).length > 1) continue
        const written = await changePrototype(files, environment, entry.id, entry.version, {
          source: { kind: 'file', path }
        })
        // Nicht geschrieben (etwa eben geändert): Beim nächsten Lesen ist er wieder neu.
        if ('ok' in written) changed = true
        else seen.get(entry.id)?.paths.delete(path)
      }
      return changed
    },
    roots(environment) {
      return [...new Set([...seen.values()].map(({ root }) => root))].filter((root) => root !== environment)
    },
    forget() {
      seen.clear()
    }
  }
}
