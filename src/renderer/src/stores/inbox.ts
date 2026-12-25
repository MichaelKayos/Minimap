import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { InboxSnapshot } from '../../../shared/agent-inbox/model'
import type { AgentProfile } from '../../../shared/agent-profiles/model'
import type {
  InboxProfilePreview,
  InboxProfileOpenResult,
  InboxProfileWrite,
  InboxProfileWriteResult
} from '../../../shared/agent-inbox/profile-edit'
import { jobCommand, type JobCommand, type JobResult } from '../../../shared/agent-inbox/jobs'
import { inbox } from '../../../shared/contract/inbox'
import { inboxRequest, inboxWriteRefusals } from '../agent-inbox/ipc'
import { followValue } from '../../../shared/contract/follow-value'
import { useInboxDeferrals } from './inbox-deferrals'
import { useInboxQuestionFailures } from './inbox-question-failures'
import { useInboxAgents } from './inbox-agents'
import { useInboxAccess } from './inbox-access'
import { useInboxViewStore } from './inbox-view'
import { inboxRows } from '../agent-inbox/threads'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

const empty: InboxSnapshot = { revision: 0, baseline: 0, threads: [], profiles: [], diagnostics: [] }

export const useInboxStore = defineStore('inbox', () => {
  const snapshot = shallowRef<InboxSnapshot>(empty)
  const unavailable = shallowRef(false)
  const memory = useInboxViewStore()
  const reminders = useInboxDeferrals()
  const questionFailures = useInboxQuestionFailures()
  const profiles = computed(() => snapshot.value.profiles)
  const access = useInboxAccess()
  const agents = useInboxAgents()
  const recipients = computed(() => {
    const known = new Map(profiles.value.map((p) => [p.id, p]))
    for (const grant of access.snapshot?.grants ?? []) {
      const { actor, name, capabilities, role, targets, rights } = grant.requested
      const id = actor.slice(6)
      if (known.has(id) || grant.state !== 'approved' || !rights.includes('read')) continue
      const mailbox: AgentProfile = {
        id,
        name,
        capabilities,
        description: role,
        provider: 'mailbox',
        model: 'default',
        effort: 'default',
        activation: 'disabled',
        capabilityProfile: 'read-only',
        maxConcurrentRuns: 1,
        body: '',
        allowedTargets: targets
      }
      known.set(id, mailbox)
    }
    // Ein Profil des Projekts mit derselben Kennung gilt vor dem mitgelieferten Agenten.
    for (const profile of agents.profiles) if (!known.has(profile.id)) known.set(profile.id, profile)
    return [...known.values()]
  })
  const rows = computed(() => inboxRows(snapshot.value, memory.seen))
  const loaded = shallowRef(false)
  const following = ref(false)

  const follow = followOnce(() => {
    snapshot.value = empty
    memory.follow()
    reminders.follow()
    questionFailures.follow()
    agents.follow()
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
  }, following)

  /** Die Inbox folgt, ihr erster Stand ist aber noch nicht da (und nicht ausgefallen). */
  const waiting = computed(() => following.value && !loaded.value)

  /**
   * Bis `waiting` endet. Die Suche wartet darauf (suche/03): Sie liest die Chats nur
   * beim Suchen, und ein Stand, der erst danach kommt, beginnt die offene Suche nicht neu.
   */
  function settled(): Promise<void> {
    if (!waiting.value) return Promise.resolve()
    return new Promise((resolve) => {
      const stop = watch(waiting, (now) => {
        if (now) return
        stop()
        resolve()
      })
    })
  }

  function background(next?: boolean) {
    return inboxRequest(inbox.background.input, next === undefined ? {} : { enabled: next }, api.inbox.background, {
      invalid: 'unavailable',
      failed: 'unavailable'
    })
  }
  function changeJob(command: JobCommand): Promise<JobResult> {
    return inboxRequest(jobCommand, command, api.inboxJobs.change, {
      invalid: { reason: 'invalid_input' },
      failed: { reason: 'unavailable' }
    })
  }

  function openProfile(id: string): Promise<InboxProfileOpenResult> {
    return inboxRequest(inbox.openProfile.input, { id }, api.inbox.openProfile, inboxWriteRefusals)
  }

  function previewProfile(command: InboxProfileWrite): Promise<InboxProfilePreview> {
    return inboxRequest(inbox.previewProfile.input, command, api.inbox.previewProfile, inboxWriteRefusals)
  }

  function saveProfile(command: InboxProfileWrite): Promise<InboxProfileWriteResult> {
    return inboxRequest(inbox.saveProfile.input, command, api.inbox.saveProfile, inboxWriteRefusals)
  }

  return {
    snapshot,
    unavailable,
    loaded,
    waiting,
    settled,
    profiles,
    recipients,
    rows,
    follow,
    background,
    changeJob,
    openProfile,
    previewProfile,
    saveProfile
  }
})
