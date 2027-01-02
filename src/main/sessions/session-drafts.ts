/** Der Entwurf bleibt bis zum bestätigten Erstauftrag am Composer. Danach gehört er zum Chat. */
import { createHash } from 'node:crypto'
import type { NativeConversation } from './native-conversation'
import type { FirstTurn } from './native-opening'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeDraftWrite } from '../../shared/sessions/native-draft'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { NativeReply } from '../ports/native-agent-provider'
import type { NativeEntry, NativeHistory } from '../ports/native-history'
import type { NativeObserver } from './native-observer'
import type { SaveEntry } from './native-persistence'
import type { NativeExtras } from './native-extras'
import type { nativeRegister } from './native-registry'
type ComposerDraft = NativeDraftWrite['draft'] & { dispatchUnclear?: true }
const began = (turn: NativeEntry['conversation']['history'][number]) =>
  turn.events.some((event) => event.kind === 'started')

interface Target extends Pick<NativeSnapshot, 'accountId' | 'providerId'> {
  root: AbsolutePath
  cwd: AbsolutePath
  folder: string
}

function untouched(item: NativeConversation, target: Target) {
  const { entry, snapshot } = item
  if (item.running() || item.writer() || item.grants().length) return false
  if (snapshot.phase !== 'free' || snapshot.providerId !== target.providerId || snapshot.accountId !== target.accountId)
    return false
  return entry.folder === target.folder && !entry.draft && !entry.conversation.history.length
}

export function sessionDrafts(
  store: NativeHistory,
  sessionRegister: NativeExtras['sessionRegister'],
  find: ReturnType<typeof nativeRegister>['find'],
  save: SaveEntry,
  changed: (root: AbsolutePath) => void,
  disposed: () => boolean
) {
  // Erst ein bestätigter Start löst die Kopie des Entwurfs vor der Session ab.
  function originOf(id: SessionId, phase: 'prepared' | 'sent') {
    const origin = sessionRegister?.read.get(id)?.origin
    return origin?.firstTurn === phase ? origin : undefined
  }
  const started: NativeObserver = ({ environment }, event) => {
    if (event.kind !== 'started' || !store.drafts) return
    const origin = originOf(event.sessionId, 'sent')
    if (!origin?.composer) return
    // Bei „Erneut senden“ ist der abgerissene Auftrag noch im Verlauf. Die
    // Revision, nicht die Zahl der Aufträge, schützt einen neueren Entwurf.
    const item = find(environment, event.sessionId)
    if ('reason' in item) return
    const {
      conversation: { history },
      draft
    } = item.value.entry
    if (history.some((turn, index) => index < history.length - 1 && began(turn))) return
    const revision = origin.composerRevision ?? draft?.revision
    if (revision) store.drafts.clear(environment, origin.composer, revision)
  }
  // Verschwindet das Fenster bei einem Schreibfehler, ist der Beleg auch
  // nach einem Neustart noch da. Die bloße Übergabe beweist keinen Start.
  function dispatch(root: AbsolutePath, composer: string, revision: string) {
    for (const { id, place, origin } of sessionRegister?.read.snapshot().records ?? []) {
      if (place.environment !== root || origin.composer !== composer || origin.firstTurn !== 'sent') continue
      if (origin.composerRevision && origin.composerRevision !== revision) continue
      const found = find(root, id)
      const entry = 'value' in found ? found.value.entry : undefined
      if ((origin.composerRevision ?? entry?.draft?.revision) !== revision) continue
      return entry?.conversation.history.some(began) ? 'confirmed' : 'unclear'
    }
    return undefined
  }
  function readComposer(root: AbsolutePath, composer: string, report = false): NativeReply<ComposerDraft | undefined> {
    if (!store.drafts) return { value: undefined }
    const read = store.drafts.read(root, composer)
    if ('reason' in read || !read.value) return read
    const state = dispatch(root, composer, read.value.revision)
    // Nur das Formular erhält den Hinweis. Die Chatdatei übernimmt weiterhin einen reinen Entwurf.
    if (report && state === 'unclear') return { value: { ...read.value, dispatchUnclear: true } }
    if (state !== 'confirmed') return read
    // Ein anderes Fenster kann zwischen Lesen und Löschen eine neue Fassung sichern.
    const cleared = store.drafts.clear(root, composer, read.value.revision)
    return 'reason' in cleared ? cleared : store.drafts.read(root, composer)
  }
  function resubmitted(root: AbsolutePath, composer: string, change: Pick<NativeDraftWrite, 'previous' | 'draft'>) {
    const { previous, draft } = change
    if (!previous || !dispatch(root, composer, previous)) return false
    const current = store.drafts?.read(root, composer)
    return (
      !current || 'reason' in current || draft.revision === previous || current.value?.text.trim() === draft.text.trim()
    )
  }
  function write(entry: NativeEntry, input: NativeDraftWrite): NativeReply<true> {
    const composer = originOf(input.sessionId, 'prepared')?.composer
    return composer && store.drafts
      ? store.drafts.write(entry.environment, composer, input.previous, input.draft)
      : (store.drafts?.save(entry, input.previous) ?? save(entry))
  }
  function saveDraft(root: AbsolutePath, input: NativeDraftWrite): NativeReply<true> {
    const found = find(root, input.sessionId)
    if ('reason' in found) return found
    const { entry } = found.value
    if ((entry.draft?.revision ?? null) !== input.previous) return { reason: 'busy' }
    const previous = entry.draft
    entry.draft = input.draft
    const result = write(entry, input)
    if ('reason' in result) entry.draft = previous
    else changed(root)
    return result
  }

  function preparationOf(target: Target, composer: string, revision: string) {
    return sessionRegister?.read
      .snapshot()
      .records.find(
        ({ origin, place }) =>
          place.environment === target.root &&
          place.cwd === target.cwd &&
          origin.firstTurn === 'prepared' &&
          origin.composer === composer &&
          origin.composerRevision === revision
      )
  }

  return {
    started,
    // Die Vorschau braucht eine Zuordnung. Der Chat entsteht auf der Platte erst mit der Nachricht.
    pending({ conversation: { snapshot, history } }: NativeEntry) {
      return !history.length && sessionRegister?.read.get(snapshot.sessionId)?.origin.firstTurn === 'prepared'
    },
    /** Das Fenster hat zwischen Öffnen und Versand neu geladen. Nur eine unveränderte,
     * leere Vorbereitung derselben Fassung darf den ursprünglichen Schreiber behalten. */
    prepare(first: FirstTurn | undefined, target: Target) {
      if (!first || first === true || first.restore || !first.revision || !first.owner) return
      const { composer, revision, owner } = first
      const draft = store.drafts?.read(target.root, composer)
      if (!draft || 'reason' in draft || draft.value?.revision !== revision) return
      // Den Inhalt vergleichen, ohne eine zweite Kopie des Entwurfs im Fenster zu halten.
      const digest = createHash('sha256').update(JSON.stringify(draft.value)).digest('hex')
      const row = preparationOf(target, composer, revision)
      if (!row) return { remember: (snapshot: NativeSnapshot) => owner.remember(snapshot, digest) }
      if (row.writer?.by !== 'native' || row.lifecycle !== 'live') return
      const item = find(target.root, row.id)
      if ('reason' in item || !untouched(item.value, target)) return
      if (owner.reclaim(item.value.snapshot, digest)) return { previous: item.value.entry.conversation }
    },
    restore(root: AbsolutePath, firstTurn?: FirstTurn) {
      return typeof firstTurn === 'object' && firstTurn.restore
        ? readComposer(root, firstTurn.composer)
        : { value: undefined }
    },
    commands: {
      belongsToComposer(id: SessionId, composer: string) {
        const row = sessionRegister?.read.get(id)
        return row?.origin.composer === composer
      },
      composerDraft(
        root: AbsolutePath,
        composer: string,
        change?: Pick<NativeDraftWrite, 'previous' | 'draft'>,
        clear?: string
      ): NativeReply<ComposerDraft | null> {
        if (!store.drafts || disposed()) return { reason: 'storage' }
        if (clear) {
          const result = store.drafts.clear(root, composer, clear)
          return 'reason' in result ? result : { value: null }
        }
        if (change) {
          if (resubmitted(root, composer, change)) return { reason: 'busy' }
          const saved = store.drafts.write(root, composer, change.previous, change.draft)
          return 'reason' in saved ? saved : { value: change.draft }
        }
        const result = readComposer(root, composer, true)
        return 'reason' in result ? result : { value: result.value ?? null }
      },
      saveDraft
    }
  }
}
