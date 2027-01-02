/**
 * Eine Nachricht an eine Session, die nicht offen ist (remote-control/269, 308): auf demselben Weg wie im offenen Chat und
 * mit dessen Entwurf und Anhängen. Der Text gehört der Session; ein anderes Ziel bekommt ihn nie.
 */
import { computed, ref, watch } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import { takesMessage, targetLine } from '../sessions/target-line'
import { useConnection } from './use-connection'
import { useSentDraft } from './use-drafts'
import { useImages } from './use-images'
import { usePhone } from './use-phone'
import { useRefusal } from './use-refusal'
import { useRemoteText } from './use-remote-text'
import { useSession } from './use-session'

/** `row`: ihre Zeile, solange sie in der Liste steht. */
export function useTargetMessage({ id, kind }: Pick<RemoteRow, 'id' | 'kind'>, row: () => RemoteRow | undefined) {
  const t = useRemoteText()
  const { online } = useConnection()
  const { sessions } = usePhone()
  const gone = ref(false)
  const { view, fresh, history, busy, refused, sending, handing, prompt } = useSession(
    id,
    () => (gone.value = true),
    () => true
  )
  // Aus dem Archiv zurück: Der Rechner kennt sie wieder.
  watch(view, () => (gone.value = false))
  const line = computed(() =>
    targetLine(
      {
        ...{ kind, row: row(), view: view.value, history: history.value, gone: gone.value },
        sending: sending.value?.text
      },
      t.value
    )
  )
  const takes = computed(() => fresh.value && !gone.value && !!view.value && takesMessage(kind, view.value))
  const draft = computed({ get: () => sessions.draftOf(id), set: (value) => sessions.drafts.set(id, value) })
  const { field: text, leaves } = useSentDraft(draft, () => handing.value)
  const written = computed(() => online.value && !!text.value.trim())
  const running = computed(() => view.value?.status === 'running')
  const images = useImages(
    () => id,
    () => view.value?.images,
    () => handing.value,
    () => ({ session: id })
  )
  /** `true`, sobald der Rechner sie angenommen hat. */
  async function submit(): Promise<boolean> {
    const sent = sessions.draftOf(id)
    leaves(sent)
    const done = await images.handOver((attached, lost) => prompt(sent, attached, lost))
    if (done) sessions.clearDraft(id, sent)
    return done
  }
  return {
    ...{ view, fresh, gone, line, takes, text, written, running, busy, images, submit },
    refusal: useRefusal(refused),
    /** Der Stand für den Kopf über dem Feld. */
    status: computed(() => (gone.value ? undefined : (view.value?.status ?? row()?.status))),
    waits: computed(() => running.value && !view.value?.queues),
    words: computed(() => (running.value && takes.value ? { empty: t.value.followUp } : undefined))
  }
}
