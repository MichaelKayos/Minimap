/** Der Entwurf einer Idee neben ihrem Gespräch: ob er vollständig ist, sein Draft-PR und dessen Zeile im Backlog. */
import { computed, type Ref } from 'vue'
import type { RemoteRow, RemoteView } from '../../../../shared/remote'
import { isComplete, isEmpty } from '../../../../shared/remote/draft'
import { pullNumber } from '../pulls/pull-words'
import { useConnection } from './use-connection'
import { usePublish } from './use-publish'
import { usePulls } from './use-pulls'

interface IdeaDraft {
  view: Readonly<Ref<RemoteView | undefined>>
  /** Der Entwurf steht statt des Gesprächs da. */
  shows: Readonly<Ref<boolean>>
  /** Gerade geht etwas an den Rechner, oder er fehlt. */
  locked: Readonly<Ref<boolean>>
}

export function useIdeaDraft(session: () => RemoteRow, { view, shows, locked }: IdeaDraft) {
  const { device } = useConnection()
  const publication = usePublish(session().id, () => view.value?.publication)
  const { number, problem, running } = publication
  const complete = computed(() => {
    const { draft, control, requests } = view.value ?? {}
    return !!draft && !(control && requests?.length) && isComplete(draft)
  })
  /** Beim Entwurf immer, sonst nur, wenn etwas schiefging. */
  const publishes = computed(() => !!view.value?.publication && (shows.value || !!problem.value))
  // Solange der Entwurf offen ist, gleicht der Rechner dafür mit GitHub ab.
  const { list, refresh: readPulls } = usePulls(() => !!number.value && shows.value && device.value.pulls)
  const pull = computed(() =>
    list.value?.rows.find((row) => row.number === number.value && row.project === session().project)
  )
  /** Der Pull Request, zu dem die Session gehört, ob aus einer Idee oder nicht. */
  const linked = computed(() => {
    const known = pull.value ?? session().pull
    if (known) return { known, number: known.number, reference: pullNumber(known) }
    // Aus dem Gespräch angelegt wird nur auf GitHub.
    return number.value ? { known, number: number.value, reference: pullNumber({ number: number.value }) } : undefined
  })
  const unpublishable = computed(() => {
    const draft = view.value?.draft
    return !draft || isEmpty(draft) || locked.value || view.value?.status === 'running'
  })
  /** Der Entwurf, solange er statt des Gesprächs dasteht. */
  const shownDraft = computed(() => (shows.value ? view.value?.draft : undefined))
  /** Übergeben lässt sich nur, was auf GitHub den letzten Stand hat. */
  const handable = computed(() => (number.value && !problem.value && !running.value ? shownDraft.value : undefined))
  return { publication, number, complete, publishes, pull, linked, readPulls, unpublishable, shownDraft, handable }
}
