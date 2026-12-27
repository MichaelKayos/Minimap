/**
 * Die Daten und Aktionen des Reiters „Umgebung“ einer nativen Session (native-agent-sessions/57): Ordner, Branch und
 * Worktrees aus Environment-, Git-Branch- und Worktree-Store, Repository und Gedächtnis vom Hauptprozess
 * (`native.folderFacts`), die Anweisungen im Ordner und die Dateien aus derselben Abfrage wie der Umfang „Session“ der
 * Änderungsprüfung. Schreibt nichts; „Hinzufügen“ öffnet eine neue `AGENTS.md`, die erst beim Speichern entsteht.
 */
import { computed, inject, onMounted, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { NativeChangeSet } from '../../../shared/sessions/native-changes'
import type { NativeFolderFacts } from '../../../shared/sessions/native-folder-facts'
import { entryInside, pathPlatformFor } from '../../../shared/path-containment'
import { api } from '../app/api'
import { folderParts, joinEntry, otherTrees, producedFiles, type ProducedFile } from '../sessions/native-environment'
import { folderName } from '../terminal/shell-facts'
import { useEditingStore } from '../stores/editing'
import { useEnvironmentStore } from '../stores/environment'
import { useExplorerStore } from '../stores/explorer'
import { useGitBarStore } from '../stores/git-bar'
import { useGitBranchStore } from '../stores/git-branch'
import { useViewTabsStore } from '../stores/view-tabs'
import { useWorktreesStore } from '../stores/worktrees'
import { deskKey } from './use-native-desk'
import { useOpenFile } from './use-open-file'
import { useSessionBranch } from './use-session-branch'

const INSTRUCTIONS = ['AGENTS.md', 'CLAUDE.md'] as const

/** `active`: Der Reiter ist zu sehen; verborgen liest er nichts, beim Zurückkommen alles neu. */
type Inputs = { snapshot: NativeSnapshot; cwd?: string | undefined; active?: boolean }

/**
 * Die Zeile „Anweisungen“: `open` die Datei im Ordner der Session, `add` keine da („Hinzufügen“), `outside` außerhalb
 * der Umgebung (ohne Aktion); keine Zeile, solange unbekannt.
 */
type InstructionsRow = { kind: 'open'; name: string } | { kind: 'add' } | { kind: 'outside' }

/** Der Ordner der Session: der des laufenden oder letzten Auftrags, sonst der beim Öffnen. */
function folderOf(props: Inputs): string | undefined {
  const { snapshot } = props
  const config = snapshot.phase === 'active' ? snapshot.config : snapshot.lastRun?.config
  return config?.cwd ?? props.cwd
}

/** Der Wert einer Antwort des Hauptprozesses; `undefined` bei einem Grund oder wenn die Abfrage scheiterte. */
async function valueOf<T>(reply: Promise<{ value: T } | { reason: string }>): Promise<T | undefined> {
  const settled = await reply.catch(() => undefined)
  return settled && 'value' in settled ? settled.value : undefined
}

export function useNativeEnvironment(props: Inputs) {
  const platform = pathPlatformFor(api.host.id)
  const environment = useEnvironmentStore()
  const git = useGitBranchStore()
  const worktrees = useWorktreesStore()
  const explorer = useExplorerStore()
  const edits = useEditingStore()
  const openFile = useOpenFile()
  const desk = inject(deskKey, undefined)
  onScopeDispose(git.watch())

  const root = computed(() => environment.environment?.path)
  const folder = computed(() => folderOf(props))
  /** Relativ zur Umgebung, `undefined` außerhalb; die Umgebung selbst ist `''`. */
  const inside = (path: string | undefined) =>
    path === undefined || root.value === undefined ? undefined : entryInside(root.value, path, platform)
  const sessionEntry = computed(() => inside(folder.value))
  const branch = useSessionBranch(() => folder.value)
  const trees = computed(() =>
    folder.value
      ? otherTrees(worktrees.worktrees, { folder: folder.value, root: root.value, rootBranch: git.branch }, platform)
      : []
  )

  const folderFacts = shallowRef<NativeFolderFacts>()
  /** Der Eintrag der Anweisungen, `null`: keine da; `undefined`: unbekannt (außerhalb, noch nicht oder nicht gelesen). */
  const instructions = ref<string | null>()
  const changes = shallowRef<NativeChangeSet>()
  const memoryFailed = ref(false)
  const files = computed(() => producedFiles(changes.value, root.value, platform))

  /** Die Anweisungen im Ordner der Session; scheitert die Abfrage, bleibt der vorige Stand (kein falsches „Hinzufügen“). */
  async function readInstructions(): Promise<string | null | undefined> {
    const base = sessionEntry.value
    if (base === undefined) return undefined
    const candidates = INSTRUCTIONS.map((name) => joinEntry(base, name))
    const found = await api.explorer.existingFiles(candidates).catch(() => undefined)
    if (!found) return instructions.value
    return found.find((entry) => entry !== null) ?? null
  }
  /** Zählt die Ladevorgänge: Nur der jüngste schreibt, eine späte Antwort überschreibt keine neuere. */
  let latest = 0
  async function load() {
    const run = ++latest
    const sessionId = props.snapshot.sessionId
    const [facts, changed, found] = await Promise.all([
      valueOf(api.native.folderFacts(sessionId)),
      valueOf(api.native.changes({ sessionId, scope: 'session' })),
      readInstructions()
    ])
    if (run !== latest) return
    folderFacts.value = facts
    changes.value = changed
    instructions.value = found
  }
  /** Nur die Anweisungen; ein inzwischen begonnenes `load` hat Vorrang. */
  async function loadInstructions() {
    const run = latest
    const found = await readInstructions()
    if (run === latest) instructions.value = found
  }
  // Verborgen (`v-show`) liest der Reiter nichts: Beim Zurückkommen lädt er ohnehin alles neu.
  const shown = () => props.active !== false
  onMounted(() => {
    if (shown()) void load()
  })
  // Nach jedem Auftrag stimmt die Liste wieder mit der Änderungsprüfung überein. Getrennte Quellen: Ein gestreamter
  // Stand derselben Phase löst nichts aus.
  watch([() => props.snapshot.phase, folder, root], () => {
    if (shown()) void load()
  })
  // Wer zurückkommt, sieht etwa, was in „Änderungen“ zurückgenommen wurde.
  watch(
    () => props.active,
    (active, before) => {
      if (active && before === false) void load()
    }
  )
  /** Die neue `AGENTS.md` aus „Hinzufügen“, solange sie im Editor auf ihr erstes Speichern wartet. */
  const added = ref<string>()
  // Verlässt sie den Zustand „neu“ (gespeichert oder ihr Feld zu), zeigt die Zeile wieder, was auf der Platte steht.
  watch(
    () => added.value !== undefined && edits.isNewFile(added.value),
    (pending, before) => {
      if (pending || !before) return
      added.value = undefined
      if (shown()) void loadInstructions()
    }
  )

  const instructionsRow = computed<InstructionsRow | undefined>(() => {
    if (instructions.value) return { kind: 'open', name: folderName(instructions.value) }
    if (instructions.value === null) return { kind: 'add' }
    return folder.value !== undefined && sessionEntry.value === undefined ? { kind: 'outside' } : undefined
  })
  const facts = computed(() => ({
    folder: folder.value ? { ...folderParts(folder.value), path: folder.value } : undefined,
    branch: branch.value,
    repository: folderFacts.value?.repository,
    trees: trees.value,
    instructions: instructionsRow.value,
    memory: !!folderFacts.value?.memory
  }))

  const actions = {
    /** Ordner im Dateibaum von Minimap (Entscheidung im Lauf), außerhalb der Umgebung nichts. */
    canReveal: (path: string) => inside(path) !== undefined,
    revealFolder(path: string | undefined) {
      const entry = inside(path)
      if (entry !== undefined) explorer.showEntry(entry, true)
    },
    openBranch() {
      const bar = useGitBarStore()
      if (!bar.open) bar.toggle()
    },
    /** Die Adresse ist immer `https://` (Schema `nativeFolderFacts`). */
    openRepository() {
      const url = folderFacts.value?.repository?.url
      if (url) api.app.openExternal({ url })
    },
    async openInstructions() {
      if (instructions.value) await openFile(instructions.value)
    },
    /** Eine neue `AGENTS.md` im Editor; geschrieben wird erst beim Speichern. */
    async addInstructions() {
      const base = sessionEntry.value
      if (base === undefined || instructions.value !== null) return
      const path = joinEntry(base, INSTRUCTIONS[0])
      edits.startNewFile(path)
      added.value = path
      await openFile(path)
      // Kein Feld zeigt die Datei: Sonst bliebe sie „neu“, bis ein anderes Feld sie zufällig öffnet.
      if (!useViewTabsStore().paneOfFile(path)) edits.forgetNewFile(path)
    },
    async openMemory() {
      memoryFailed.value = (await valueOf(api.native.openMemory(props.snapshot.sessionId))) === undefined
    },
    async openProduced(file: ProducedFile) {
      if (file.open) await openFile(file.open)
    },
    review: () => desk?.show('changes')
  }
  return { facts, files, memoryFailed, actions }
}

export type NativeEnvironmentView = ReturnType<typeof useNativeEnvironment>
