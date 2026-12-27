import { computed, toRaw, type InjectionKey } from 'vue'
import { safeParse } from 'valibot'
import { filledEntry } from '../../../shared/contract/values'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { addReference } from '../sessions/native-references'
import { pageLabel, pageQuote, quickActions } from '../sessions/page-context'
import type { Draft } from '../stores/native-chat'
import { useEnvironmentStore } from '../stores/environment'
import { usePageContextStore } from '../stores/page-context'
import { m, useMessages } from './use-i18n'

type Reference = Draft['references'][number]

/** Gesetzt in der rechten Seitenleiste: Ihr Composer kennt die sichtbare Seite. */
export const pageAwareKey: InjectionKey<boolean> = Symbol('page-aware')

/** Was der Composer zuletzt als Seite angehängt hat; ein neues Senden ersetzt es durch den jetzigen Stand. */
const attached = new WeakSet<Reference>()

/** Chip und Schnellaktionen der sichtbaren Seite im Composer der rechten Seitenleiste. */
export function usePageContext() {
  const store = usePageContextStore()
  const messages = useMessages()
  const words = computed(() => messages.value.sidebar.pageContext)
  const label = computed(() => pageLabel(store.context, words.value))
  const actions = computed(() =>
    quickActions(store.context).map((key) => {
      const [title, prompt] = words.value.actions[key]
      return { key, title: title ?? key, prompt: prompt ?? '' }
    })
  )
  const included = computed({ get: () => store.included, set: (value: boolean) => (store.included = value) })
  return { label, actions, included, words }
}

/**
 * Hängt kurz vor dem Senden den jetzigen Stand der Seite an den Entwurf: ein Zitat mit Seite und
 * Zustand, dazu die Datei der Seite als Verweis, wenn die Session im Ordner der Umgebung arbeitet.
 */
export function attachPage(draft: Draft, capabilities: NativeCapabilities | undefined, cwd: string | undefined): void {
  const store = usePageContextStore()
  const atRoot = !!cwd && cwd === useEnvironmentStore().environment?.path
  draft.references = draft.references.filter((item) => !attached.has(toRaw(item)))
  if (!store.included) return
  const context = store.context
  const words = m()
  const items: Reference[] = [
    { kind: 'quote', text: pageQuote(context, { page: words.sidebar.pageContext, status: words.status }) }
  ]
  const entry = context.file === undefined ? undefined : safeParse(filledEntry, context.file)
  if (entry?.success && atRoot && capabilities?.features.references === 'confirmed')
    items.unshift({ kind: 'file', entry: entry.output })
  for (const item of items) {
    const known = draft.references.some((ref) => JSON.stringify(ref) === JSON.stringify(item))
    if (!known && addReference(draft.references, item)) attached.add(item)
  }
}
