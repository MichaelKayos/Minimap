/**
 * Der Ordner aus `X-Minimap-Folder` und die offene Umgebung dazu (mcp-server/04, 05, Spec Q18, Entscheidung
 * 2026-12-18 „Umgebung, Unterordner, Worktrees“). Es zählt der Ordner einer offenen Umgebung, jeder Ordner darin und
 * jeder Ordner in einem Git-Worktree desselben Repositorys wie eine offene Umgebung (derselbe gemeinsame Git-Ordner,
 * `gitCommonDirOf`); ein Agent in `.claude/worktrees/x` oder in einem Geschwister-Checkout gehört so zu seinem Projekt.
 * Zurück kommen die offene Umgebung und der Checkout, in dem der Ordner liegt: die Inbox verbindet mit dem Checkout
 * (der Koordinator ordnet einen Worktree wie über stdio über den bestätigten Stamm zu), der Server „extensions“ fragt
 * die Umgebung. Ein fremdes Repository unter der Umgebung ist kein eigener Checkout; es gilt die Umgebung.
 *
 * Verglichen wird nach dem Auflösen: `..` und Links löst `realpath` auf, Groß- und Kleinschreibung vergleicht
 * `samePath` nach den Regeln des Systems. Aufgelöst werden beide Seiten, auch die Pfade der offenen Umgebungen: Ein
 * Kurzname unter Windows (`RUNNER~1`) oder ein Link nennt sonst denselben Ordner anders. Ein relativer Pfad, ein zu langer oder einer, den es nicht gibt, zählt nicht. Git wird
 * nicht gestartet: Wo der Git-Ordner liegt, sagen die Dateien (`locateGit`, `commondir`).
 *
 * Davor prüft `folderHeaderRefusal` die Kopfzeile selbst: ohne sie `folder-missing`, mit einer Variable, die der Client
 * nicht erweitert hat (`${PWD}` wörtlich, etwa unter Windows in PowerShell ohne `PWD`), `folder-unexpanded`. So nennt
 * die Überwachung den Grund, statt nur „Ordner nicht offen“ (Spec Q18).
 */
import { realpath } from 'node:fs/promises'
import * as paths from 'node:path'
import { absolutePath, type AbsolutePath } from '../../../shared/brands'
import { gitCommonDirOf, locateGit, type GitFacts } from '../../../shared/git/git-location'
import { containsPath, samePath, type PathPlatform } from '../../../shared/path-containment'
import { nodeGitFiles } from '../node-files/git-files'

/** Längere Kopfzeilen weist der Endpunkt ab, ohne das Dateisystem zu fragen. */
const FOLDER_LIMIT = 4096

/** Eine Variable, die ein Client ohne Wert wörtlich stehen ließ: `${NAME}`, auch mit Vorgabe `${NAME:-…}`. */
const UNEXPANDED = /^\$\{[A-Z_][A-Z0-9_]*(:-[^}]*)?\}$/

/** Was der Ordner meint: die offene Umgebung und der Checkout (Umgebung oder Worktree), in dem er liegt. */
interface OpenFolder {
  environment: AbsolutePath
  checkout: AbsolutePath
}

/** Was an der Kopfzeile selbst schon nicht stimmt; `undefined`, wenn sie einen Ordner nennt. */
export function folderHeaderRefusal(folder: string | undefined): 'folder-missing' | 'folder-unexpanded' | undefined {
  if (folder === undefined || folder === '') return 'folder-missing'
  return UNEXPANDED.test(folder) ? 'folder-unexpanded' : undefined
}

const realOf = (path: string): Promise<string | undefined> => realpath(path).catch(() => undefined)

/** Ein Checkout mit seinem gemeinsamen Git-Ordner (aufgelöst). */
interface Repository {
  checkout: string
  common: string
}

/** Der Checkout, in dem `folder` liegt, mit seinem gemeinsamen Git-Ordner; ohne Git nichts. */
async function repositoryOf(folder: string, git: GitFacts): Promise<Repository | undefined> {
  const found = await locateGit(folder, git, paths)
  const common = found && (await gitCommonDirOf(found, git, paths))
  const real = common && (await realOf(common))
  return found && real ? { checkout: found.folder, common: real } : undefined
}

/** Eine offene Umgebung mit ihrem Pfad nach dem Auflösen. */
interface ResolvedEnvironment {
  environment: AbsolutePath
  real: string
}

/**
 * Die offenen Umgebungen, aufgelöst wie der Ordner selbst: Ihr Pfad kann eine andere Form desselben Ordners sein
 * (unter Windows ein Kurzname wie `RUNNER~1` oder eine Verbindung, sonst ein Link). Eine, die es nicht mehr gibt,
 * fällt weg.
 */
async function resolvedEnvironments(open: readonly AbsolutePath[]): Promise<ResolvedEnvironment[]> {
  const resolved = await Promise.all(
    open.map(async (environment) => ({ environment, real: await realOf(environment) }))
  )
  return resolved.filter((entry): entry is ResolvedEnvironment => entry.real !== undefined)
}

/** Die innerste offene Umgebung, die `real` enthält. */
const innermost = (real: string, open: readonly ResolvedEnvironment[], platform: PathPlatform) =>
  open.filter((entry) => containsPath(entry.real, real, platform)).sort((a, b) => b.real.length - a.real.length)[0]

/**
 * Der Checkout in einer offenen Umgebung: ein Worktree unter ihr nur, wenn er zu ihrem Repository gehört; sonst die
 * Umgebung mit ihrem Pfad aus der Liste, auch wenn der Ordner sie über eine andere Form nennt.
 */
async function checkoutIn(
  inside: ResolvedEnvironment,
  own: Repository | undefined,
  platform: PathPlatform,
  git: GitFacts
): Promise<AbsolutePath> {
  if (!own || samePath(inside.real, own.checkout, platform) || !containsPath(inside.real, own.checkout, platform))
    return inside.environment
  const theirs = await repositoryOf(inside.real, git)
  return theirs && samePath(theirs.common, own.common, platform) ? absolutePath(own.checkout) : inside.environment
}

/** Die offene Umgebung und der Checkout, die `folder` meint, oder `undefined`. */
export async function openFolderOf(
  folder: string,
  open: readonly AbsolutePath[],
  platform: PathPlatform,
  git: GitFacts = nodeGitFiles
): Promise<OpenFolder | undefined> {
  if (folder.length > FOLDER_LIMIT || !paths.isAbsolute(folder)) return undefined
  const real = await realOf(paths.resolve(folder))
  if (real === undefined) return undefined
  const own = await repositoryOf(real, git)
  const environments = await resolvedEnvironments(open)
  const inside = innermost(real, environments, platform)
  if (inside) return { environment: inside.environment, checkout: await checkoutIn(inside, own, platform, git) }
  if (!own) return undefined
  for (const candidate of environments) {
    const theirs = await repositoryOf(candidate.real, git)
    if (theirs && samePath(theirs.common, own.common, platform))
      return { environment: candidate.environment, checkout: absolutePath(own.checkout) }
  }
  return undefined
}
