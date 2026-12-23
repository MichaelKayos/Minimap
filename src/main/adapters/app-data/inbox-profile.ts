import * as v from 'valibot'
import { chatDraftSchema } from '../../../shared/agent-inbox/chat-writes'
import { roleBaseline } from '../../../shared/agent-inbox/role-review'
import { globalTemplate } from '../../../shared/agent-inbox/exchange'
import { inboxMemory, initialMemory } from '../../../shared/agent-inbox/view-memory'
import { deferralsSchema } from '../../../shared/agent-inbox/inbox-search'
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import { manifest, storeSchema, type InboxProfile } from '../../ports/inbox-profile'

const draftKey = (root: string, id: string) => JSON.stringify([root, id])
const roles = (id: string): AppFile => `inbox-roles-${id}.json`
const setup = (id: string): AppFile => `inbox-setup-${id}.json`
const access = (id: string): AppFile => `inbox-access-${id}.json`

export function jsonInbox(data: AppData): InboxProfile {
  function put(file: AppFile, key: string, value: unknown) {
    try {
      return data.setKey(file, key, value) !== false
    } catch {
      return false
    }
  }
  function lookup(file: AppFile, key: string) {
    try {
      return asObject(data.read(file))[key]
    } catch {
      return undefined
    }
  }
  return {
    access(id) {
      const read = data.readChecked(access(id))
      if (!read.ok) return 'unavailable'
      if (read.value === undefined) return { trust: 'approval', entries: [] }
      const parsed = v.safeParse(storeSchema, read.value[id])
      return parsed.success ? parsed.output : 'unavailable'
    },
    saveAccess: (id, value) => put(access(id), id, value),
    role(id, agent) {
      const record = data.readChecked(roles(id))
      if (!record.ok) return 'unavailable'
      const item = record.value?.['agent:' + agent]
      if (item === undefined) return undefined
      const parsed = v.safeParse(roleBaseline, item)
      return parsed.success ? parsed.output : 'unavailable'
    },
    saveRole: (id, agent, value) => put(roles(id), 'agent:' + agent, value),
    setup(id) {
      const source = data.readChecked(setup(id))
      if (!source.ok) return undefined
      const parsed = v.safeParse(manifest, source.value === undefined ? {} : source.value[id])
      return parsed.success ? parsed.output : undefined
    },
    saveSetup: (id, value) => put(setup(id), id, value),
    backup(token, source) {
      const file: AppFile = `inbox-history-${token}.json`
      const before = data.readChecked(file)
      if (!before.ok) return false
      if (before.value === undefined && !put(file, 'backup', source)) return false
      const after = data.readChecked(file)
      return after.ok && JSON.stringify(after.value?.['backup']) === JSON.stringify(source)
    },
    templates() {
      const read = data.readChecked(APP_FILES.inboxTemplates)
      if (!read.ok) return undefined
      if (read.value === undefined) return []
      const parsed = v.safeParse(v.array(globalTemplate), read.value['items'])
      return parsed.success ? parsed.output : undefined
    },
    saveTemplates: (items) => put(APP_FILES.inboxTemplates, 'items', items),
    background(id) {
      const read = data.readChecked(APP_FILES.inboxBackground)
      return read.ok ? read.value?.[id] === true : undefined
    },
    setBackground: (id, enabled) => put(APP_FILES.inboxBackground, id, enabled),
    view(root) {
      const parsed = v.safeParse(inboxMemory, lookup(APP_FILES.inboxView, root))
      return parsed.success ? parsed.output : initialMemory()
    },
    setView: (root, value) => put(APP_FILES.inboxView, root, value),
    deferrals(root) {
      const parsed = v.safeParse(deferralsSchema, lookup(APP_FILES.inboxDeferrals, root))
      return parsed.success ? parsed.output : {}
    },
    setDeferrals: (root, entries) => put(APP_FILES.inboxDeferrals, root, entries),
    hasDraft(root, id) {
      const read = data.readChecked(APP_FILES.inboxDrafts)
      return !read.ok || Object.hasOwn(read.value ?? {}, draftKey(root, id))
    },
    draft(root, id) {
      const parsed = v.safeParse(chatDraftSchema, lookup(APP_FILES.inboxDrafts, draftKey(root, id)))
      return parsed.success ? parsed.output : null
    },
    saveDraft: (root, id, draft) => put(APP_FILES.inboxDrafts, draftKey(root, id), draft ?? undefined)
  }
}
