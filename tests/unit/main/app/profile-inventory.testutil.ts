/**
 * Was ein Profil enthält, je Bestand und Eintrag (release/09): gelesen über die Ports, die auch die App nimmt, nicht aus
 * den Dateien. Was die App wegen eines strengen Schemas nicht mehr liest, fehlt darum hier, auch wenn es noch auf der
 * Platte steht. Die Umzugsprobe vergleicht diesen Stand mit dem, was die ältere Fassung las (`gelesen.json`).
 */
import { join } from 'node:path'
import * as v from 'valibot'
import { createAppData } from '@src/main/adapters/app-data'
import { chatHistory } from '@src/main/adapters/app-data/chat-history'
import { withNativeDrafts } from '@src/main/adapters/app-data/native-drafts'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import type { NativeHistory } from '@src/main/ports/native-history'
import { contentOf } from '@src/main/ports/stored-content'
import { absolutePath } from '@src/shared/brands'
import { folderKey } from '@src/shared/path-containment'
import { targets } from '@src/shared/provider-settings'
import { workflowDefaults } from '@src/main/workflow'
import { chatFilesIn } from '../adapters/app-data/chat-files.testutil'
import { laterInventory, type StoredProfile } from './profile-inventory-later.testutil'
import { A, label, paths, perRoot, ROOTS, valueOf, type Entries, type Inventory } from './profile-migration.testutil'

type Root = typeof A

/** Die Namen `[Ordner, …]` aus einer Datei, deren Schlüssel solche Listen sind. */
function tuples(data: AppData, file: Parameters<AppData['read']>[0]): [root: Root, name: string][] {
  const keys = Object.keys(contentOf(data.read(file)) ?? {})
  return keys.flatMap((key) => {
    const parts = v.safeParse(v.pipe(v.string(), v.parseJson(), v.tuple([v.string(), v.string()])), key)
    return parts.success ? [[absolutePath(parts.output[0]) as Root, parts.output[1]] as [Root, string]] : []
  })
}

function chats(history: NativeHistory): Entries {
  return Object.fromEntries(
    valueOf(history.load()).map((entry) => {
      const { snapshot, history: turns } = entry.conversation
      return [
        snapshot.sessionId,
        {
          title: entry.title,
          cwd: entry.cwd,
          phase: snapshot.phase,
          sequence: snapshot.sequence,
          provider: [snapshot.providerId, snapshot.accountId, snapshot.threadId],
          profile: snapshot.lastRun?.config.profile,
          draft: entry.draft?.text,
          queue: entry.draft?.items.map(({ text }) => text),
          parent: entry.parentLink?.sessionId,
          refusals: entry.refusals?.length,
          archived: entry.archived,
          allowsAll: entry.allowsAll,
          allowedBy: entry.allowedBy,
          ownerOptions: entry.ownerOptions,
          branch: entry.branch,
          idea: entry.idea,
          contextUsed: snapshot.contextUsage?.used,
          turns: turns.map(({ prompt, references, events }) => ({
            prompt,
            references: references?.length,
            // Der Text einer fertigen Antwort steht in der Datei in weniger Stücken (remote-control/371).
            text: events.map((event) => (event.kind === 'text-delta' ? event.text : '')).join(''),
            tools: events.flatMap((event) => (event.kind === 'tool' ? [event.tool.target] : []))
          }))
        }
      ]
    })
  )
}

function sessions(profile: StoredProfile, history: NativeHistory): Inventory {
  const { origins, bindings, sessionChoices, automations } = profile
  return {
    herkunft: { ...origins.startedFrom.pairs() },
    automatisch: Object.fromEntries([...origins.automatic.ids()].map((id) => [id, true])),
    codexGespraeche: Object.fromEntries(valueOf(bindings.load())),
    neueSession: perRoot((root) => valueOf(sessionChoices.load(root))),
    chats: chats(history),
    chatAuftraege: Object.fromEntries(valueOf(automations.read()).map((row) => [row.job.id, row]))
  }
}

function editor({ editor: port, recents }: StoredProfile, data: AppData): Inventory {
  return {
    umgebungen: Object.fromEntries(valueOf(recents.environments.list()).map(({ path, openedAt }) => [path, openedAt])),
    zuletzt: perRoot((root) => recents.items.list(root)),
    dateiEntwuerfe: Object.fromEntries(
      tuples(data, APP_FILES.markdownDrafts).map(([root, path]) => [label(root, path), port.readDraft(root, path)])
    ),
    dateiVersionen: perRoot((root) => {
      const { read, load } = port.history(root)
      return read()?.map((entry) => ({ ...entry, text: load(entry.id) }))
    }),
    pruefAbschluesse: Object.fromEntries(
      tuples(data, APP_FILES.reviewCompletions).map(([root, id]) => {
        const stored = contentOf(data.read(APP_FILES.reviewCompletions))?.[JSON.stringify([root, id])]
        const { version } = v.parse(v.object({ version: v.string() }), stored)
        return [label(root, id), port.confirmations(root)?.(id, version)]
      })
    )
  }
}

const windows = ({ windows: port }: StoredProfile): Inventory => ({
  fenster: perRoot((root) => port.bounds.read(root)),
  anordnungen: perRoot((root) => port.layouts.read(root)),
  arbeitsstaende: perRoot((root) => port.library.read(root)),
  browserTabs: perRoot((root) => port.tabs.read(root))
})

function work(profile: StoredProfile): Inventory {
  const { providers, boardConfig, worktrees, autopilot, workflows } = profile
  const documents = {
    laeufe: valueOf(workflows.runs.read())?.runs ?? [],
    freigaben: valueOf(workflows.policy.read())?.projects ?? [],
    ausloeser: valueOf(workflows.triggers.read())?.entries ?? []
  }
  return {
    ordnerregeln: Object.fromEntries(providers.rules() ?? []),
    anbieter: perRoot((root) => providers.load(root, () => targets.background)),
    board: perRoot((root) => valueOf(boardConfig.read(root, workflowDefaults('de'))).columns),
    worktrees: { ...worktrees.load() },
    vorbereitung: perRoot((root) => worktrees.approvals(folderKey(root, paths))),
    autopilot: perRoot((root) => ({ config: autopilot.store.config(root), memory: autopilot.store.memory(root) })),
    autopilotLaeufe: perRoot((root) => autopilot.runs.runs(root)),
    workflowLaeufe: Object.fromEntries(
      documents.laeufe.map(({ environment, run }) => [
        label(environment, run.runId),
        { definition: run.definition.name, points: run.checkpoints.map(({ kind, state }) => [kind, state.status]) }
      ])
    ),
    workflowFreigaben: Object.fromEntries(documents.freigaben.map((project) => [project.environment, project])),
    workflowAusloeser: Object.fromEntries(documents.ausloeser.map((entry) => [entry.id, entry])),
    workflowOrdner: { ...valueOf(workflows.workspaces.read())?.slots }
  }
}

const studio = ({ studio: port }: StoredProfile): Inventory => ({
  prototypen: perRoot((root) => port.assignments.of(root)),
  studioAuftraege: perRoot((root) => port.journal.of(root)),
  studioWerkzeug: port.sessions()
})

async function inbox({ inbox: port }: StoredProfile, data: AppData, target: string): Promise<Inventory> {
  const ids = Object.keys(contentOf(data.read(APP_FILES.inboxBackground)) ?? {})
  const each = (read: (id: string) => unknown): Entries => Object.fromEntries(ids.map((id) => [id, read(id)]))
  const file = (...parts: string[]) => absolutePath(join(target, ...parts))
  const deliveries: Entries = {}
  for (const [name, root] of Object.entries(ROOTS)) {
    const journal = await loadDeliveryJournal(inboxJournal(file), root)
    if ('reason' in journal) throw new Error(`Journal nicht lesbar: ${journal.reason}`)
    deliveries[name] = {
      rows: [...journal.deliveries.values()].map(({ id, status }) => [id, status]),
      seeds: [...journal.seeds.keys()],
      settings: journal.settings,
      paused: [journal.pausedAgents, journal.pausedThreads]
    }
    await journal.close()
  }
  return {
    inboxAnsicht: perRoot((root) => port.view(root)),
    inboxZurueckgestellt: perRoot((root) => port.deferrals(root)),
    inboxEntwuerfe: Object.fromEntries(
      tuples(data, APP_FILES.inboxDrafts).map(([root, id]) => [label(root, id), port.draft(root, id)])
    ),
    inboxVorlagen: Object.fromEntries((port.templates() ?? []).map((one) => [one.id, one])),
    inboxHintergrund: each((id) => port.background(id)),
    inboxZugang: each((id) => port.access(id)),
    inboxRollen: each((id) => ['pruefer', 'schreiber'].map((agent) => port.role(id, agent))),
    inboxEinrichtung: each((id) => port.setup(id)),
    inboxZustellungen: deliveries
  }
}

/** Der ganze Bestand des Profils in `target`. */
export async function inventoryOf(target: string): Promise<Inventory> {
  const data = createAppData((name) => join(target, name))
  const fail = (event: string, detail: unknown) => {
    throw new Error(`${event}: ${String(detail)}`)
  }
  const profile = jsonProfile(data, { error: fail }, paths)
  const found = {
    ...sessions(profile, withNativeDrafts(chatHistory(data, chatFilesIn(target), { error: fail }), data)),
    ...editor(profile, data),
    ...windows(profile),
    ...work(profile),
    ...studio(profile),
    ...(await inbox(profile, data, target)),
    ...(await laterInventory(profile, data, target))
  }
  return JSON.parse(JSON.stringify(found)) as Inventory
}
