import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { InboxSnapshot } from '../../../shared/agent-inbox/model'
import type {
  InboxProfileOpenResult,
  InboxProfileWrite,
  InboxProfileWriteResult
} from '../../../shared/agent-inbox/profile-edit'
import { inbox } from '../../../shared/contract/inbox'
import { inboxRequest, inboxWriteRefusals } from '../agent-inbox/ipc'
import { followValue } from '../../../shared/contract/follow-value'
import { inboxRows, matchesFilter, type InboxThread } from '../agent-inbox/threads'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

const empty: InboxSnapshot = { revision: 0, baseline: 0, threads: [], profiles: [], diagnostics: [] }

export const useInboxStore = defineStore('inbox', () => {
  const snapshot = shallowRef<InboxSnapshot>(empty)
  const unavailable = shallowRef(false)
  const seen = shallowRef(new Set<string>())
  const profiles = computed(() => snapshot.value.profiles)
  const rows = computed(() => inboxRows(snapshot.value, seen.value))
  const openCount = computed(() => rows.value.filter((row) => matchesFilter(row, 'all')).length)
  const loaded = shallowRef(false)

  const follow = followOnce(() => {
    snapshot.value = empty
    seen.value = new Set()
    unavailable.value = false
    loaded.value = false
    return [
      followValue(
        api.inbox.onChanged,
        api.inbox.list,
        (value) => {
          snapshot.value = value
          unavailable.value = false
          loaded.value = true
        },
        {
          revision: ({ revision }) => revision,
          onError: () => {
            unavailable.value = true
            loaded.value = true
          }
        }
      )
    ]
  })

  function markRead(thread: InboxThread): void {
    const unread = thread.messages.filter(({ isNew, id }) => isNew && !seen.value.has(id))
    if (unread.length) seen.value = new Set([...seen.value, ...unread.map(({ id }) => id)])
  }

  function openProfile(id: string): Promise<InboxProfileOpenResult> {
    return inboxRequest(inbox.openProfile.input, { id }, api.inbox.openProfile, inboxWriteRefusals)
  }

  function saveProfile(command: InboxProfileWrite): Promise<InboxProfileWriteResult> {
    return inboxRequest(inbox.saveProfile.input, command, api.inbox.saveProfile, inboxWriteRefusals)
  }

  return { snapshot, unavailable, loaded, profiles, rows, openCount, follow, markRead, openProfile, saveProfile }
})
