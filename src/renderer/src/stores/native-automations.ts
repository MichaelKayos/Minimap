import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { AutomationCommand, AutomationNotice } from '../../../shared/sessions/native-automation'
import type { SessionId } from '../../../shared/brands'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { useSessionPanesStore } from './session-panes'
import { useNoticesStore, NOTICE_TTL } from './notices'

export const useNativeAutomations = defineStore('native-automations', () => {
  const notices = useNoticesStore()
  const sessionPanes = useSessionPanesStore()
  const revision = ref(0)
  async function open(id: SessionId) {
    const list = await api.native.overview()
    const row = list.sessions.find((item) => item.id === id)
    if (!row) return false
    await sessionPanes.openSession(row)
    return true
  }
  function notify(notice: AutomationNotice) {
    revision.value++
    const t = m().nativeAutomation
    const target = notice.child ?? notice.sessionId
    notices.show({
      kind: 'window',
      tone: notice.state === 'failed' ? 'error' : 'hint',
      text: [t.label, t.kinds[notice.kind], t.states[notice.state]].join(' · '),
      ttl: NOTICE_TTL.withAction,
      subject: target,
      action: {
        kind: 'native-automation',
        label: t.notice,
        run: () => {
          void open(target).catch(() => undefined)
        }
      }
    })
  }
  const follow = followOnce(() => [api.native.onAutomationNotice(notify)])
  return { follow, revision, open, update: (input: AutomationCommand) => api.native.automation(input) }
})
