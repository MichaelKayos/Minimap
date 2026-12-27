/**
 * Eine Sandbox behalten (ADR 0048): Sie zieht samt Worktrees an einen gewählten Ort und ist dort ein gewöhnlicher
 * Ordner. Bis zum Umzug ändert jeder Grund nichts; danach gilt sie als behalten, auch wenn ein Schritt nicht gelingt.
 * Was bei einem Absturz dazwischen bleibt, steht in docs/sandbox-behalten.md.
 */
import { randomBytes } from 'node:crypto'
import { basename } from 'node:path'
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import { containsPath, cwdMatches, entryInside, type PathPlatform } from '../../shared/path-containment'
import { worktreesFolderName } from '../../shared/sandbox/folder-name'
import type { KeepGap, KeepRefusal, KeepResult } from '../../shared/sandbox/keeping'
import { SANDBOX_MARKER_PATH, withMovedTo } from '../../shared/sandbox/marker'
import type { WindowConnection } from '../ports/connection'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { DialogHost } from '../ports/host-dialog'
import type { Logger } from '../ports/logger'
import type { RecentEnvironments } from '../ports/recents'
import type { SandboxFolders } from '../ports/sandbox-folders'
import type { SandboxGit } from '../ports/sandbox-git'
import { folderIn } from './folder-in'
import type { CheckedSandbox, SandboxGuard } from './guard'
import { createRelocation, type Relocated } from './relocate'
import { discardBoth, type PlanData } from './remainders'
import { unsettle } from './settled'

interface KeepingParts {
  files: Pick<EnvironmentFiles, 'readText' | 'update' | 'remove'>
  folders: SandboxFolders
  git: Pick<SandboxGit, 'repair'>
  guard: SandboxGuard
  planData: PlanData
  recents: Pick<RecentEnvironments, 'remember'>
  dialog: Pick<DialogHost, 'chooseFolder'>
  platform: PathPlatform
  log: Pick<Logger, 'error'>
  now?: () => number
  newToken?: () => string
}

interface KeepOptions {
  signal: AbortSignal
  /** Beendet erst, was Minimap dort selbst gestartet hat; sonst bleibt sie mit `running`. Fremdes hält immer auf. */
  endOwn?: boolean
}

type Refusal = { reason: KeepRefusal }

/** Ein Worktree vor dem Umzug: unter welchem der beiden Ordner er liegt und wo darin, oder sein Ort anderswo. */
interface LinkedPlace {
  base: 'path' | 'worktrees' | undefined
  rest: string
}

const EXCLUDE = childEntry(ROOT_ENTRY, '.git', 'info', 'exclude')
const refusal = (reason: KeepRefusal): Refusal => ({ reason })

export function createSandboxKeeping({
  files,
  folders,
  git,
  guard,
  planData,
  recents,
  dialog,
  platform,
  log,
  now = Date.now,
  newToken = () => randomBytes(4).toString('hex')
}: KeepingParts) {
  const report = (what: string) => log.error('sandbox.keep', new Error(what))
  const relocate = createRelocation({ folders, report, newToken })

  const failed = (error: unknown): Refusal => {
    report(String(error))
    return refusal('failed')
  }

  /** Der gewählte Ordner ohne Verweise, wenn die Sandbox dorthin ziehen kann. Ändert nichts. */
  async function placeFor(checked: CheckedSandbox, chosen: AbsolutePath): Promise<{ place: AbsolutePath } | Refusal> {
    const place = await folders.resolve(chosen)
    if (place === undefined || (await folders.kind(place)) !== 'folder') return refusal('invalid-place')
    const { reach } = await guard.reachOf(checked)
    const real = (await Promise.all(reach.map(folders.resolve))).filter((folder) => folder !== undefined)
    // Nachsichtig verglichen: Ein Ort zu viel abgelehnt schadet nicht.
    const inside = (folder: AbsolutePath) =>
      cwdMatches(folder, place, platform) || containsPath(folder, place, platform)
    if ([checked.root, ...reach, ...real].some(inside)) return refusal('invalid-place')
    const name = basename(checked.path)
    const found = await Promise.all([name, worktreesFolderName(name)].map((one) => folders.kind(folderIn(place, one))))
    return found.every((kind) => kind === 'missing') ? { place } : refusal('exists')
  }

  /** Wo jeder Worktree liegt, solange es die alten Ordner noch gibt. Einen verschwundenen verbindet niemand mehr. */
  async function placesOf(checked: CheckedSandbox, linked: readonly AbsolutePath[]): Promise<LinkedPlace[]> {
    const places: LinkedPlace[] = []
    for (const folder of linked) {
      const real = await folders.resolve(folder)
      if (real === undefined) continue
      const within = (['worktrees', 'path'] as const).flatMap((base) =>
        [folder, real].flatMap((path) => {
          const rest = entryInside(checked[base], path, platform)
          return rest === undefined ? [] : [{ base, rest }]
        })
      )
      places.push(within[0] ?? { base: undefined, rest: real })
    }
    return places
  }

  /** Nimmt die Markierung weg und danach ihre Zeile aus `.git/info/exclude`. */
  async function unmark(path: AbsolutePath): Promise<string | undefined> {
    const removed = await files.remove(path, SANDBOX_MARKER_PATH)
    if (removed !== 'removed' && removed.reason !== 'missing') return removed.reason
    const others = (text: string) =>
      text
        .split('\n')
        .filter((line) => line.trim() !== `/${SANDBOX_MARKER_PATH}`)
        .join('\n')
    const written = await files.update(path, EXCLUDE, others)
    return 'reason' in written && written.reason !== 'missing' ? written.reason : undefined
  }

  /**
   * Was nach dem Umzug kommt. Die alte Kopie nennt den neuen Ordner: Nach einem Absturz zieht das Aufräumen beim Start
   * mit um, was der Nutzer schrieb, statt es zu löschen. Dann die Liste, damit der Nutzer den Ordner auch nach einem
   * Absturz findet; zuletzt das Löschen der alten Kopie, das am längsten dauert und das `finishRemainders` vollenden
   * kann.
   */
  async function settle(
    checked: CheckedSandbox,
    moved: Relocated,
    linked: readonly LinkedPlace[],
    forget: (to: readonly AbsolutePath[]) => Promise<boolean>,
    signal: AbortSignal
  ): Promise<KeepResult> {
    const { path, worktrees, aside } = moved
    const gaps: KeepGap[] = []
    /** `work` nennt, woran es lag, oder nichts. */
    const step = async (gap: KeepGap, work: () => string | undefined | Promise<string | undefined>): Promise<void> => {
      const problem = await Promise.resolve()
        .then(work)
        .catch((error: unknown) => String(error))
      if (problem === undefined) return
      report(`${path}: ${gap}: ${problem}`)
      if (!gaps.includes(gap)) gaps.push(gap)
    }
    if (aside && aside.worktrees !== 'left')
      await step('data', async () => {
        const noted = await files.update(aside.path, SANDBOX_MARKER_PATH, (text) => withMovedTo(text, path))
        return 'reason' in noted ? noted.reason : undefined
      })
    await step('recents', () => {
      const saved = recents.remember(path, now())
      return 'reason' in saved ? saved.reason : undefined
    })
    const bases = { path, worktrees: worktrees === 'left' ? checked.worktrees : folderIn(worktreesFolderName(path)) }
    if (linked.length > 0)
      await step('links', async () => {
        const refused = await git.repair(
          path,
          linked.map(({ base, rest }) => (base ? folderIn(bases[base], rest) : folderIn(rest)))
        )
        return refused && (refused.detail ?? refused.reason)
      })
    // Nach dem Verbinden: Erst dann kennt Git die Worktrees am neuen Ort.
    await step('data', async () => ((await forget([bases.path, bases.worktrees])) ? undefined : 'incomplete'))
    await step('marker', () => unmark(path))
    if (worktrees === 'left') await step('worktrees', () => 'left behind')
    if (aside)
      await step('source', async () => {
        if (aside.worktrees === 'left') return 'left behind'
        return (await discardBoth({ folders, report }, aside.path, aside.worktrees, signal)) ? undefined : 'left behind'
      })
    return { kept: true, path, gaps }
  }

  async function run(
    asked: AbsolutePath,
    checked: CheckedSandbox,
    chosen: AbsolutePath,
    { signal, endOwn = false }: KeepOptions
  ): Promise<KeepResult> {
    let linked: LinkedPlace[] = []
    async function ready(): Promise<KeepRefusal | undefined> {
      const gone = await guard.recheck(asked, checked)
      if (gone) return gone
      const seen = await guard.look(checked, signal)
      // Reicht die Zeit nicht zum Nachsehen, gilt alles als fremd; der Grund ist dann der Abbruch.
      if (signal.aborted) return 'aborted'
      if (seen.use !== 'free') return seen.use === 'own' ? 'running' : 'foreign-writer'
      linked = await placesOf(checked, seen.linked ?? [])
      return undefined
    }

    const target = await placeFor(checked, chosen)
    if ('reason' in target) return target
    const held = endOwn ? await guard.freed(checked, signal) : await ready()
    if (signal.aborted) return refusal('aborted')
    if (held) return refusal(held)
    // Vor dem Kopieren: Die Quelle liegt danach unter dem Namen zum Löschen, und ein alter Vermerk gälte dort.
    if (!(await unsettle(files, checked.path))) return refusal('failed')
    const forget = await planData([checked.path, checked.worktrees])
    const moved = await relocate({ checked, parent: target.place, ready, signal })
    return 'reason' in moved ? moved : settle(checked, moved, linked, forget, signal)
  }

  /**
   * Verschiebt die Sandbox nach `<place>/<ihr Ordnername>`, ihre Worktrees daneben. Nie eine Ausnahme. Wer das aufruft,
   * - hat jedes Fenster der Sandbox geschlossen: Ein offenes ergibt `running`, mit `endOwn` `busy`;
   * - zeigt danach die Liste „Zuletzt geöffnet“ neu;
   * - setzt keine kurze Frist: Auf ein anderes Laufwerk dauert es so lange wie Kopieren und Vergleichen. `signal`
   *   bricht ab, solange die Quelle noch an ihrem Ort liegt; die Kopie räumt Minimap dann noch weg.
   */
  async function move(sandbox: AbsolutePath, place: AbsolutePath, options: KeepOptions): Promise<KeepResult> {
    try {
      const checked = await guard.check(sandbox)
      if ('reason' in checked) return checked
      return await guard.alone(checked.id, () => run(sandbox, checked, place, options))
    } catch (error) {
      return failed(error)
    }
  }

  /** Fragt nach dem Ort und prüft ihn, ohne etwas zu ändern: Beim Beenden stehen erst alle Orte fest. */
  async function choosePlace(
    sandbox: AbsolutePath,
    page: WindowConnection | null
  ): Promise<{ place: AbsolutePath } | { cancelled: true } | Refusal> {
    try {
      const checked = await guard.check(sandbox)
      if ('reason' in checked) return checked
      const chosen = await dialog.chooseFolder(page)
      return chosen ? await placeFor(checked, folderIn(chosen)) : { cancelled: true }
    } catch (error) {
      return failed(error)
    }
  }

  return { choosePlace, move }
}
