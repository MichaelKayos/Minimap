/**
 * Aufbau für den Austausch mit dem Studio (agent-driven-interactions/20): der echte Zusammenbau der Entscheidungen mit
 * Gateway, Veröffentlichungsprüfung, Datei- und Netzfreigaben, eine Ausgangsfrage mit Dateien und Netzaufruf, eine
 * eingelöste Bindung der Session und die Dateien der Umgebung im Speicher.
 */
import { vi } from 'vitest'
import type { AppFiles } from '@src/main/host'
import { createLiveGrants } from '@src/main/interaction-frame/live-grants'
import { createStudioExchange } from '@src/main/interaction-frame/studio-exchange'
import { composeInteractions } from '@src/main/ipc/plugins/interactions/parts'
import { Scope } from '@src/main/lifecycle'
import { createPrototype, prototypeEntry } from '@src/main/studio'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { FrozenSnapshots, InteractionFileCopies } from '@src/main/ports/interaction-packages'
import { absolutePath, type EntryPath, type SessionId } from '@src/shared/brands'
import { interactionIdFrom } from '@src/shared/interactions/ids'
import type { Interaction } from '@src/shared/interactions/interaction'
import { studioId } from '@src/shared/studio/ids'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { fakeNetworkTransport } from '@tests/fakes/network-transport'
import { fakePackageDrafts } from '@tests/fakes/package-drafts'
import { sid } from '@tests/fakes/session-id'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

export const ENV = absolutePath('/projekt')
export const SESSION = sid('11111111-1111-4111-8111-111111111111')
const encode = (text: string) => new TextEncoder().encode(text)
const words = () => ({
  question: 'Diesen Stand übernehmen?',
  adopt: 'Übernehmen',
  discard: 'Verwerfen',
  untitled: 'Ohne Titel'
})

/** Die Dateien der Umgebung im Speicher, nur was der Austausch braucht; Ordner sind eigene Einträge. */
export function projectFiles(initial: Record<string, string> = {}) {
  const files = new Map<string, Uint8Array>(Object.entries(initial).map(([path, text]) => [path, encode(text)]))
  const folders = new Set<string>()
  const port: Pick<EnvironmentFiles, 'makeFolder' | 'createExclusive' | 'remove' | 'readText'> = {
    makeFolder: async (_env, entry) => {
      if (folders.has(entry)) return 'exists'
      folders.add(entry)
      return 'created'
    },
    createExclusive: async (_env, entry, data) => {
      if (files.has(entry)) return { reason: 'exists' }
      files.set(entry, typeof data === 'string' ? encode(data) : data)
      return { version: `v-${entry}` }
    },
    remove: async (_env, entry) => {
      for (const path of [...files.keys()]) if (path.startsWith(`${entry}/`)) files.delete(path)
      folders.delete(entry)
      return 'removed'
    },
    readText: async (_env, entry) => {
      const data = files.get(entry)
      return data ? { text: new TextDecoder().decode(data), version: `v-${entry}` } : { reason: 'missing' }
    }
  }
  const text = (path: string) => new TextDecoder().decode(files.get(path))
  return { port, files, folders, text }
}

/** Ein Prototyp in der Ablage, auf Wunsch mit anderen Feldern, etwa einer gefälschten Herkunft. */
export function prototypeFile(
  project: ReturnType<typeof projectFiles>,
  id: string,
  extra: Record<string, unknown> = {}
): void {
  const file = {
    schema_version: 1,
    id,
    name: 'Entwurf',
    created_at: '2026-12-20T08:00:00Z',
    source: { kind: 'file', path: 'design/entwurf/index.html' },
    ...extra
  }
  project.files.set(`.minimap/studio/prototypes/${id}.json`, encode(JSON.stringify(file)))
}

/** Kopien je Gast ohne Dateien: Jede Datei liegt im Arbeitsordner. */
const copies: InteractionFileCopies = {
  locate: async (_workdir, path) => `/projekt/${path}#1`,
  copy: async ({ instance }) => ({ root: `/kopien/${instance}` }),
  read: async () => ({ reason: 'missing' }),
  drop: async () => undefined
}

/** Die Ausgangsfrage: eine Custom-Seite mit einer Datei und einem Netzaufruf, die Freigaben brauchen. */
const page = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'wahl',
    options: [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B' }
    ]
  },
  files: [{ id: 'plan', path: 'docs/plan.json', purpose: 'Plan zeigen' }],
  network: [
    {
      id: 'stand',
      purpose: 'Stand zeigen',
      method: 'GET',
      url: 'https://api.example.com/stand',
      headers: { accept: 'application/json' }
    }
  ]
}

/** `packages`: weitere Paketordner der Entwürfe, auch nach dem Aufbau ergänzbar (etwa eine Kopie unter `imports/`). */
export async function exchangeSetup(
  options: { snapshot?: FrozenSnapshots; packages?: Record<string, Record<string, string>> } = {}
) {
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  const drafts = fakePackageDrafts(
    Object.assign(options.packages ?? {}, {
      fragen: { 'index.html': "<h1>Fassung</h1><script>minimap.select('wahl', ['a'])</script>" },
      // Ein Prototyp ruft `minimap.select` nicht: Die Option wählt der Rahmen.
      'design/entwurf': { 'index.html': '<h1>Studio</h1>' }
    })
  )
  const net = fakeNetworkTransport()
  const core = composeInteractions(
    {
      platform: { id: 'linux' },
      canonicalPath: async (path) => path,
      interactionPackages: () => ({ ...fakeInteractionPackages(), read: vi.fn(), ...drafts }),
      interactionFileCopies: () => copies,
      networkTransport: () => net.transport
    },
    {
      profile: interactionProfileOf(memoryAppData().appData),
      appFiles: {} as AppFiles,
      log,
      own: new Scope(log).own,
      places: () => ({ environments: [], rootsOf: () => [] })
    }
  )
  const run = { environmentId: ENV, root: ENV, principal: 'claude', sessionId: SESSION, runId: 'r1' }
  // Ein Lauf bekommt den Server nur in einer Umgebung, die an ist (Ticket 10); das Gateway prüft es bei jedem Aufruf.
  core.settings.setEnabled(ENV, true)
  const { token } = core.gateway.issue(run)
  const peer = core.gateway.connect()
  await peer.receive({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: '/projekt' })
  const input = { requestKey: 'k1', title: 'Layout', content: page }
  const created = await peer.receive({ id: 2, op: 'call', tool: 'create_interaction', input })
  if (!('value' in created)) throw new Error(JSON.stringify(created))
  const sourceId = interactionIdFrom((created as { value: { interactionId: string } }).value.interactionId)!
  const project = projectFiles()
  const assigned = new Map<string, SessionId>()
  const live = createLiveGrants()
  const snapshot: FrozenSnapshots = options.snapshot ?? {
    files: async (id, version) =>
      id === sourceId && version === 1
        ? new Map([['index.html' as EntryPath, encode('<h1>Fassung 1</h1>')]])
        : { reason: 'missing' }
  }
  let tick = Date.parse('2026-12-20T09:00:00Z')
  let random = 0
  const exchange = createStudioExchange({
    now: () => tick++,
    random: (bytes) => new Uint8Array(bytes).fill(++random),
    files: project.port,
    snapshots: snapshot,
    versions: (id) => core.controller.versions(id),
    sessionOf: (_env, id) => assigned.get(id),
    boundCaller: (env, session) => core.gateway.boundCaller(env, session),
    create: (caller, request) =>
      (core.publication ?? core.controller).call(caller, request, new AbortController().signal),
    words,
    studio: { createPrototype, prototypeEntry }
  })
  const source = (): Interaction => core.controller.book().interactions[sourceId]!
  /** Datei, Netzaufruf und ein Live-Feld der Ausgangsfrage freigeben. */
  async function grantAll(): Promise<void> {
    await core.fileGrants!.decide(source(), 1, 'plan', 'interaction')
    core.networkGrants!.decide(source(), 1, 'stand', 'interaction')
    live.release(source(), ['wahl'])
  }
  /** Die ID, die die nächste Kopie zuerst versucht. */
  const nextRandom = () => studioId('pr', tick, new Uint8Array(5).fill(random + 1))
  return { core, peer, exchange, project, assigned, live, drafts, source, sourceId, grantAll, nextRandom }
}
