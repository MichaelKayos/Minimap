/** Die nativen Sessions eines Ordners, wenn er ganz verschwindet (ADR 0048): beenden, dann ihren Verlauf vergessen. */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReply } from '../ports/native-agent-provider'
import type { SessionOutcome } from '../ports/quit-effects'
import type { NativeFolders } from '../ports/native-folders'
import type { NativeEntry } from './native-store'
import { sessionControl } from './session-control'

/** Was das Löschen eines Ordners von einer Session im Register braucht. */
interface FolderItem {
  readonly entry: NativeEntry
  readonly snapshot: Pick<NativeSnapshot, 'phase'>
  running(): boolean
  unconfirmed?(): boolean
  stop(): Promise<void>
  close(): Promise<NativeReply<true>>
  dispose(): void
}

/** Der Stopp kann noch gelingen, während ein Fenster die Zustimmung zurücknimmt. */
async function stopNativeItem(id: SessionId, item: FolderItem, outcome?: SessionOutcome): Promise<void> {
  const running = item.running()
  try {
    await sessionControl.stop('drain', item)
  } finally {
    if (running) outcome?.(id, item.running() ? 'failed' : 'stopped')
  }
}

/** Alle laufenden Sessions oder nur die der angegebenen Umgebung anhalten. */
export function nativeStop(active: (root?: AbsolutePath) => readonly (FolderItem & { snapshot: NativeSnapshot })[]) {
  return async function stop(root?: AbsolutePath, valid: () => boolean = () => true, outcome?: SessionOutcome) {
    await Promise.allSettled(
      active(root).map((item) => {
        if (valid()) return stopNativeItem(item.snapshot.sessionId, item, outcome)
        return undefined
      })
    )
  }
}

type Inside = (folder: string) => boolean
type MovedFolder = (folder: string) => AbsolutePath | undefined

/** Ob im Entwurf etwas steht, das nur er hat: Geschriebenes, Zitiertes, Vorgemerktes oder ein Plan. */
const isWritten = ({ draft }: FolderItem['entry']): boolean =>
  !!draft && (draft.text.trim() !== '' || draft.quote.trim() !== '' || draft.items.length > 0 || !!draft.plan)

export function nativeFolderWork<T extends FolderItem>(
  registry: () => NativeReply<Map<SessionId, T>>,
  store: {
    /** Sichert alle oder nennt den Grund; dann nimmt der Aufrufer sie zurück. */
    saveAll: (items: readonly T[]) => NativeReply<true>
    remove: (items: readonly T[]) => NativeReply<true>
  },
  changed: (root: AbsolutePath) => void,
  /** Für den Umzug: die Kennungen der Ordner am neuen Ort und eine Session aus ihrem Eintrag. */
  renewal: { list: NativeFolders['list']; restore: (entry: NativeEntry) => T },
  /** Ob darin Chats liegen können, die sich nicht lesen lassen. */
  hasUnreadable: (inside: Inside) => boolean = () => false
) {
  function itemsIn(inside: Inside): [SessionId, T][] {
    const all = registry()
    if ('reason' in all) return []
    return [...all.value].filter(([, { entry }]) => inside(entry.environment) || inside(entry.cwd))
  }
  /** Auch eine freie Session hält ihren Anbieter offen, und der steht im Ordner. */
  const open = (inside: Inside) =>
    itemsIn(inside).filter(([, item]) => item.running() || item.unconfirmed?.() || item.snapshot.phase !== 'ended')

  /** Der Eintrag am neuen Ort. Die Kennung des Ordners hängt am Pfad; ohne neue gilt der Ordner der Umgebung. */
  async function movedEntry(entry: NativeEntry, moved: MovedFolder): Promise<NativeEntry> {
    const environment = moved(entry.environment) ?? entry.environment
    const cwd = moved(entry.cwd) ?? entry.cwd
    const listed = await renewal.list(environment).catch(() => undefined)
    const known = listed && 'value' in listed ? listed.value.find(({ path }) => path === cwd) : undefined
    const { folder: _former, ...rest } = entry
    return { ...rest, environment, cwd, ...(known && { folder: known.key }) }
  }

  return {
    isOpen: (inside: Inside): boolean => open(inside).length > 0,
    /** Wie viele darin gerade arbeiten; eine freie zählt nicht. */
    runningIn: (inside: Inside): number => itemsIn(inside).filter(([, item]) => item.running()).length,
    /** Wie viele darin einen Entwurf halten; ein Register, das sich nicht lesen lässt, ist nie „keiner“. */
    draftsIn(inside: Inside): number | { reason: 'unreadable' } {
      if ('reason' in registry() || hasUnreadable(inside)) return { reason: 'unreadable' }
      return itemsIn(inside).filter(([, { entry }]) => isWritten(entry)).length
    },
    /** Schließt nur die freien; keine Arbeit hört auf. */
    async closeIdle(inside: Inside): Promise<void> {
      const idle = open(inside).filter(([, item]) => !item.running())
      await Promise.allSettled(idle.map(([, item]) => sessionControl.stop('native', item)))
    },
    /** Hält Züge an und schließt die Verbindungen; der Verlauf bleibt. `false`: Eine Session ist noch offen. */
    async end(inside: Inside, valid: () => boolean = () => true, outcome?: SessionOutcome): Promise<boolean> {
      await Promise.allSettled(
        open(inside).map(async ([id, item]) => {
          if (!valid()) return
          await stopNativeItem(id, item, outcome)
          if (valid()) await sessionControl.stop('native', item)
        })
      )
      return open(inside).length === 0
    },
    /**
     * Beim Behalten: Wer darin einen Entwurf hält, gehört danach zum neuen Ordner. Nur für beendete Sessions; scheitert
     * das Speichern, bleibt jeder Eintrag beim alten.
     */
    async moveDrafts(inside: Inside, moved: MovedFolder): Promise<NativeReply<true>> {
      const all = registry()
      if ('reason' in all) return all
      const former = itemsIn(inside).filter(([, { entry }]) => isWritten(entry))
      if (former.length === 0) return { value: true }
      const next = await Promise.all(
        former.map(async ([id, { entry }]): Promise<[SessionId, T]> => [
          id,
          renewal.restore(await movedEntry(entry, moved))
        ])
      )
      for (const [id, item] of next) all.value.set(id, item)
      const saved = store.saveAll(next.map(([, item]) => item))
      const [dropped, shown] = 'reason' in saved ? [next, former] : [former, next]
      for (const [id, item] of shown) all.value.set(id, item)
      // Ein Teil kann schon am neuen Ort gesichert sein.
      if ('reason' in saved) store.saveAll(former.map(([, item]) => item))
      for (const [, item] of dropped) item.dispose()
      for (const root of new Set(shown.map(([, { entry }]) => entry.environment))) changed(root)
      return saved
    },
    /** Entfernt sie zusammen aus dem Register; scheitert das, bleiben alle. `keepDrafts`: nur die ohne Entwurf. */
    forget(inside: Inside, { keepDrafts = false } = {}): NativeReply<true> {
      const all = registry()
      if ('reason' in all) return all
      const gone = itemsIn(inside).filter(([, { entry }]) => !(keepDrafts && isWritten(entry)))
      if (gone.length === 0) return { value: true }
      for (const [id] of gone) all.value.delete(id)
      const saved = store.remove(gone.map(([, item]) => item))
      if ('reason' in saved) {
        for (const [id, item] of gone) all.value.set(id, item)
        return saved
      }
      for (const [, item] of gone) item.dispose()
      for (const root of new Set(gone.map(([, { entry }]) => entry.environment))) changed(root)
      return saved
    }
  }
}
