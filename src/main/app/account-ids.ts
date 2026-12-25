/**
 * Wem eine Session gehört und wie sie in der App heißt, wenn es mehrere Konten gibt (mehrere-konten/03, D5).
 *
 * Eine Session behält ihre ID. Nur wenn dieselbe ID schon einem anderen Konto gehört, etwa in einem kopierten Ordner,
 * bekommt die später gesehene einen eigenen Namen: acht Ziffern aus Ordner und ID, dann die ID. So unterscheiden Liste,
 * Reservierung, Terminals, Tickets und Kosten beide Sessions, ohne das Konto mitzuführen. Der Name steht mit seinem
 * Konto bei den Bindungen und bleibt, auch nach einem Neustart und wenn der Ordner erneut eingetragen wird.
 * Solange ein Konto nicht lesbar ist (`unsettled`), gilt beides nur vorläufig und steht nirgends: Es könnte dieselbe ID
 * haben, und mit der ersten vollständigen Liste entscheidet wieder deren Reihenfolge.
 * Die ersten acht Ziffern sind zugleich seine kurze ID für `claude attach`, wie bei Claude Code selbst.
 */
import { sessionIdFrom, type SessionId } from '../../shared/brands'
import { attachIdFrom } from '../../shared/claude/claude-cli'
import type { AttachId } from '../../shared/sessions/provider-io'
import { sha256OfText } from '../adapters/node-hash'
import type { AccountBindings } from '../ports/session-origins'

const SHORT = 8
/** Acht Ziffern vor einer vollen Session-ID. */
const OWN_NAME = /^[\da-f]{8}-(?=[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$)/i

export interface AccountIds {
  /** Die ID in der App; gehört sie einem anderen Konto, entsteht ein eigener Name. Nur für gesehene Sessions. */
  claim(account: string, id: SessionId): SessionId
  /** Wie `claim`, aber nur nachgesehen: für Verweise auf Sessions, die es vielleicht nicht gibt. */
  local(account: string, id: SessionId): SessionId
  /** Die kurze ID in der App zu der des Kontos. */
  claimAttach(account: string, id: AttachId): AttachId
  localAttach(account: string, id: string): string
  /** Das Konto einer Session nach ihrer vollen oder kurzen ID in der App; `undefined`: noch nie gesehen. */
  accountOf(id: string): string | undefined
  /** Die ID, unter der das Konto die Session kennt. */
  remote(id: SessionId): SessionId
  remoteAttach(id: AttachId): AttachId
  /** Merkt das Konto über den Neustart hinaus. */
  bind(id: string, account: string): void
  isBound(id: string): boolean
  /** Ob es eigene Namen gibt; ohne sie und mit nur einem Konto ist nichts zu übersetzen. */
  renamed(): boolean
}

/**
 * @param folderOf - der Ordner eines eingetragenen Kontos; `undefined`, wenn es keines ist.
 * @param unsettled - ob die Sessions eines Kontos gerade fehlen.
 */
export function accountIds(
  store: AccountBindings,
  folderOf: (account: string) => string | undefined,
  unsettled: () => boolean = () => false
): AccountIds {
  const bound = new Map(store.load())
  /** Was die Listen und Wächter nannten, volle und kurze IDs. */
  const seen = new Map<string, string>()
  /** Volle IDs, die ein Konto bekam, während ein anderes fehlte. */
  const provisional = new Set<string>()
  /** Die eigenen Namen nach ihren acht Ziffern, und welche IDs einen haben, voll und kurz. */
  const names = new Map<string, string>()
  const originals = new Set<string>()

  const originalOf = (name: string) => name.slice(SHORT + 1)
  function note(name: string): void {
    names.set(name.slice(0, SHORT), name)
    originals.add(originalOf(name)).add(originalOf(name).slice(0, SHORT))
  }
  for (const id of bound.keys()) if (OWN_NAME.test(id)) note(id)

  /** Der eigene Name mit diesen Ziffern, wenn `id` er selbst oder seine kurze ID ist. */
  function nameOf(id: string): string | undefined {
    const name = names.get(id.slice(0, SHORT))
    return name !== undefined && (id === name || id.length === SHORT) ? name : undefined
  }

  /** Das Konto eines eigenen Namens, auch eines vorläufigen. */
  const ownerOf = (name: string) => bound.get(name) ?? seen.get(name)

  // Ein Job trägt den Anfang der vollen ID als kurze ID; so zählt auch eine noch nie gelistete Session.
  const boundTo = (id: string) => bound.get(id) ?? bound.get(id.slice(0, SHORT))
  function accountOf(id: string): string | undefined {
    const name = nameOf(id)
    const known = (name === undefined ? bound.get(id) : ownerOf(name)) ?? boundTo(id)
    if (known !== undefined && folderOf(known) !== undefined) return known
    const now = seen.get(id)
    // Auch ein entferntes Konto bleibt genannt: Die Session gehört deshalb nicht dem ersten.
    return now !== undefined && folderOf(now) !== undefined ? now : (known ?? now)
  }
  /** Das eingetragene Konto, dem die unveränderte ID gehört. */
  function holderOf(id: string): string | undefined {
    const holder = accountOf(id)
    return holder !== undefined && folderOf(holder) !== undefined ? holder : undefined
  }

  function bind(id: string, account: string): void {
    if (bound.get(id) === account) return
    bound.set(id, account)
    store.insert(id, account)
  }

  /** Bindet einen eigenen Namen; fehlt gerade ein Konto, nur im Speicher. */
  function keep(name: string, account: string): void {
    if (unsettled() && !bound.has(name)) seen.set(name, account)
    else bind(name, account)
  }

  const ownName = (account: string, id: string) =>
    `${sha256OfText(`${folderOf(account) ?? account}\0${id}`).slice(0, SHORT)}-${id}`
  /** Der vergebene eigene Name der Session, sonst `undefined`. */
  function given(account: string, id: string): string | undefined {
    if (!originals.has(id)) return undefined
    const name = ownName(account, id)
    if (ownerOf(name) === undefined) return undefined
    // Ein erneut eingetragenes Konto kann eine neue Kennung haben, aber denselben Ordner.
    keep(name, account)
    return name
  }

  function claim(account: string, id: SessionId): SessionId {
    const name = given(account, id)
    if (name !== undefined) return sessionIdFrom(name) ?? id
    const open = unsettled()
    const holder = holderOf(id)
    const free = holder === undefined || holder === account || (!open && provisional.has(id) && !boundTo(id))
    if (free) {
      seen.set(id, account)
      if (!open) provisional.delete(id)
      else if (holder === undefined) provisional.add(id)
      return id
    }
    const made = sessionIdFrom(ownName(account, id)) ?? id
    keep(made, account)
    note(made)
    return made
  }

  function localAttach(account: string, id: string): string {
    if (!originals.has(id)) return id
    for (const [short, name] of names) if (originalOf(name).startsWith(id) && ownerOf(name) === account) return short
    return id
  }

  return {
    claim,
    local: (account, id) => sessionIdFrom(given(account, id) ?? id) ?? id,
    claimAttach(account, id) {
      const local = localAttach(account, id)
      if (local !== id) return attachIdFrom(local) ?? id
      seen.set(id, account)
      return id
    },
    localAttach,
    accountOf,
    remote(id) {
      const name = nameOf(id)
      return name === undefined ? id : (sessionIdFrom(originalOf(name)) ?? id)
    },
    remoteAttach(id) {
      const name = nameOf(id)
      return name === undefined ? id : (attachIdFrom(originalOf(name).slice(0, SHORT)) ?? id)
    },
    bind,
    isBound: (id) => bound.has(id),
    renamed: () => names.size > 0
  }
}
