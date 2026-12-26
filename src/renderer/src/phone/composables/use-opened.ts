/** Was über den Listen offen ist, mit dem neuesten Stand seiner Zeile: eine Session, ein Pull Request, eine Unterhaltung, ein Formular. */
import { computed, type Ref } from 'vue'
import type { RemoteRow } from '../../../../shared/remote'
import type { RemoteInboxRow } from '../../../../shared/remote/inbox'
import type { RemotePull } from '../../../../shared/remote/pulls'
import type { Route } from '../route'
import { treeForm } from './use-new-session'

interface Listed {
  route: Readonly<Ref<Route>>
  rows: Readonly<Ref<RemoteRow[] | undefined>>
  pulls: () => RemotePull[] | undefined
  letters: Readonly<Ref<readonly RemoteInboxRow[] | undefined>>
}

export function useOpened({ route, rows, pulls, letters }: Listed) {
  const session = computed(() => {
    const open = route.value.session
    return open && (rows.value?.find((row) => row.id === open.id) ?? open)
  })
  const pull = computed(() => {
    const open = route.value.pull
    return open && (pulls()?.find((row) => row.id === open.id) ?? open)
  })
  const inbox = computed(() => {
    const open = route.value.inbox
    return open && (letters.value?.find((row) => row.id === open.id) ?? open)
  })
  /** Was in der Liste markiert ist. */
  const selected = computed(() => {
    const { tab } = route.value
    if (tab === 'inbox') return inbox.value?.id
    return (tab === 'pulls' ? pull.value : session.value)?.id
  })
  /** Das offene Formular: leer für eine neue Session oder Idee, sonst die Session, die es fortsetzt, oder sein Pull Request. */
  const form = computed(() => {
    const { form: open, from } = route.value
    return open && ((from && session.value?.id) ?? pull.value?.id ?? '')
  })
  /** Ob etwas offen ist; auf dem Handy verdeckt es die Liste. */
  const detail = computed(
    () => form.value !== undefined || !!(session.value ?? pull.value ?? inbox.value ?? route.value.agents)
  )
  /** Das Formular, das gerade zu sehen ist: eines für sich, das am Fuß eines Chats oder Pull Requests, sonst das unter der Liste. */
  const writing = computed(() => {
    if (form.value !== undefined) return form.value
    return session.value ? treeForm(session.value.id) : (pull.value?.id ?? '')
  })
  /** Die Session, die der neue Chat fortsetzt. */
  const source = computed(() => {
    const { from } = route.value
    return from && session.value && { ...session.value, ...from }
  })
  /** Der Pull Request, in dem der neue Chat beginnt. */
  const inPull = computed(() => {
    const { from, form: open } = route.value
    return open && from && pull.value && !session.value ? { ...pull.value, ...from } : undefined
  })
  return { inPull, session, pull, inbox, selected, form, detail, writing, source }
}
