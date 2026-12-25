/**
 * Eine Sandbox samt Worktrees an einen anderen Ort bringen (ADR 0048): umbenennen, oder auf ein anderes Laufwerk
 * kopieren, prüfen und die Quelle zum Löschen beiseitelegen. Mit einem Grund liegt die Quelle vollständig an ihrem Platz
 * und am neuen Ort nichts. Die Quelle weicht erst, wenn die geprüfte Kopie unter ihrem endgültigen Namen liegt.
 */
import { basename } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { keepingFolderName, worktreesFolderName } from '../../shared/sandbox/folder-name'
import type { KeepRefusal } from '../../shared/sandbox/keeping'
import type { SandboxFolders } from '../ports/sandbox-folders'
import { folderIn } from './folder-in'
import type { CheckedSandbox } from './guard'
import { isHeld, movePair, restore, setAside, type FolderPair, type MovedPair } from './move-pair'

interface RelocationParts {
  folders: SandboxFolders
  report(what: string): void
  /** Unterscheidet zwei Versuche am selben Ort. */
  newToken(): string
}

interface Move {
  checked: CheckedSandbox
  /** Der Ordner, in den sie zieht, ohne Verweise. */
  parent: AbsolutePath
  /** Sieht so spät wie möglich noch einmal nach; der Grund, wenn sie jetzt nicht umziehen darf. */
  ready(): Promise<KeepRefusal | undefined>
  signal: AbortSignal
}

/** `aside`: die Quelle, die nach einer Kopie noch zu löschen ist. */
export interface Relocated extends MovedPair {
  aside?: MovedPair
}

type Refusal = { reason: KeepRefusal }
type FolderReason = Exclude<Awaited<ReturnType<SandboxFolders['copy']>>, { path: AbsolutePath }>['reason']

/** Aufräumen hört nicht mit dem Aufrufer auf. */
const unlimited = () => new AbortController().signal

const refusal = (reason: KeepRefusal): Refusal => ({ reason })

/** Beim Umbenennen heißt „verweigert“ gehalten: Ob Minimap am neuen Ort schreiben darf, ist da schon geklärt. */
function moveRefusal(refused: Parameters<typeof isHeld>[0]): Refusal {
  if (isHeld(refused)) return refusal('busy')
  return refusal(refused.reason === 'exists' || refused.reason === 'no-space' ? refused.reason : 'failed')
}

const COPY_REASONS: Readonly<Record<FolderReason, KeepRefusal>> = {
  stopped: 'aborted',
  locked: 'busy',
  denied: 'denied',
  'no-space': 'no-space',
  // Die Kopie entsteht in einem eigenen leeren Ordner: Was dort schon liegt, ist keine Frage des Orts.
  exists: 'failed',
  failed: 'failed'
}

/** Der Stand beider Ordner beim Kopieren; ohne Ordner für Worktrees `undefined`. */
interface Stamps {
  path: string
  worktrees: string | undefined
}

export function createRelocation({ folders, report, newToken }: RelocationParts) {
  const parts = { folders, report }

  async function copyPair(
    from: FolderPair,
    into: AbsolutePath,
    name: string,
    signal: AbortSignal
  ): Promise<{ copy: FolderPair; stamps: Stamps } | Refusal> {
    const main = await folders.copy(from.path, into, name, signal)
    if ('reason' in main) return refusal(COPY_REASONS[main.reason])
    const beside = worktreesFolderName(name)
    const copy = { path: main.path, worktrees: folderIn(into, beside) }
    if ((await folders.kind(from.worktrees)) === 'missing')
      return { copy, stamps: { path: main.stamp, worktrees: undefined } }
    const worktrees = await folders.copy(from.worktrees, into, beside, signal)
    if ('reason' in worktrees) return refusal(COPY_REASONS[worktrees.reason])
    return { copy, stamps: { path: main.stamp, worktrees: worktrees.stamp } }
  }

  /** Ob die Quelle, die jetzt beiseiteliegt, noch die ist, die kopiert wurde. */
  async function isAsCopied(checked: CheckedSandbox, aside: MovedPair, stamps: Stamps): Promise<boolean> {
    const worktrees = aside.worktrees === 'left' ? checked.worktrees : aside.worktrees
    const now = worktrees === undefined ? undefined : ((await folders.stamp(worktrees)) ?? 'unreadable')
    return now === stamps.worktrees && (await folders.stamp(aside.path)) === stamps.path
  }

  async function copyOver(
    { checked, parent, ready, signal }: Move,
    staging: AbsolutePath
  ): Promise<Relocated | Refusal> {
    const name = basename(checked.path)
    const copied = await copyPair(checked, staging, name, signal)
    if ('reason' in copied) return copied
    // Kopieren dauert: Inzwischen kann dort jemand arbeiten.
    const held = await ready()
    if (held) return refusal(held)
    const placed = await movePair(parts, copied.copy, parent, name, signal)
    if ('reason' in placed) return moveRefusal(placed)

    /** Die fertige Kopie geht zurück in den Ordner, der gleich verschwindet: Nie liegt am Ort eine halbe. */
    const withdraw = async (reason: KeepRefusal): Promise<Refusal> => {
      const copy = { path: placed.path, worktrees: folderIn(parent, worktreesFolderName(name)) }
      const back = await movePair(parts, copy, staging, name)
      if ('reason' in back) report(`${placed.path}: ${back.reason}, copy left there`)
      return refusal(reason)
    }
    if (placed.worktrees === 'left') return withdraw('failed')
    const aside = await setAside(parts, checked, signal)
    if ('reason' in aside) return withdraw(isHeld(aside) ? 'busy' : 'failed')
    if (await isAsCopied(checked, aside, copied.stamps)) return { ...placed, aside }
    // Jemand schrieb noch hinein, nachdem die Kopie fertig war. Geht es nicht zurück, bleibt die Kopie.
    return (await restore(parts, checked, aside))
      ? withdraw('failed')
      : { ...placed, aside: { ...aside, worktrees: 'left' } }
  }

  return async function relocate(move: Move): Promise<Relocated | Refusal> {
    const { checked, parent, ready, signal } = move
    // Zeigt zugleich, ob Minimap am neuen Ort schreiben darf: Windows nennt beim Umbenennen auch Gehaltenes verweigert.
    const staging = await folders.create(parent, keepingFolderName(checked.id, newToken()))
    if ('reason' in staging) {
      const { reason } = staging
      return refusal(reason === 'locked' ? 'denied' : COPY_REASONS[reason])
    }
    try {
      const held = await ready()
      if (held) return refusal(held)
      const moved = await movePair(parts, checked, parent, basename(checked.path), signal)
      if (!('reason' in moved)) return moved
      return moved.reason === 'other-drive' ? await copyOver(move, staging.path) : moveRefusal(moved)
    } finally {
      // Auch nach einem Abbruch: Die halbe Kopie gehört Minimap, und niemand sonst räumt sie weg.
      const gone = await folders.discard(staging.path, { signal: unlimited() })
      if (gone !== 'removed') report(`${staging.path}: ${gone === 'stopped' ? gone : gone.reason}`)
    }
  }
}
