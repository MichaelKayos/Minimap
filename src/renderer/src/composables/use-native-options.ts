import { computed, type Ref } from 'vue'
import type { Draft } from '../sessions/native-queue'
import type { NativeDraft } from '../../../shared/contract/native'
import { permittedNativeProfiles, type NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import { accessOf, permissionItems, selectModel, type OptionItem } from '../sessions/native-options'
import { useMessages } from './use-i18n'
import { NOTICE_TTL, useNoticesStore } from '../stores/notices'

export type OptionKind = 'selection' | 'effort' | 'access'
export type { OptionItem }
type Options = NativeDraft['options']
type Source = { capabilities: NativeCapabilities; snapshot: NativeSnapshot; draft: Draft; busy: boolean }
export function useNativeOptions(props: Source, options: Ref<Options>) {
  const messages = useMessages()
  const t = computed(() => messages.value.nativeOptions)
  const notices = useNoticesStore()
  const active = computed(() => (props.snapshot.phase === 'active' ? props.snapshot.config : undefined))
  const model = computed(() => props.capabilities.models.find((item) => item.id === options.value.model))
  const profiles = computed(() => permittedNativeProfiles(props.capabilities))
  const approval = computed(() => profiles.value.includes('approval'))
  const commands = computed(() => approval.value && props.capabilities.features['command-approval'] === 'confirmed')
  const access = computed(() => accessOf(!!props.draft.planning, active.value, options.value))
  const planAvailable = computed(() => !props.draft.review && !props.draft.plan && profiles.value.includes('read-only'))
  const permissions = computed(() =>
    permissionItems({
      profiles: profiles.value,
      approval: approval.value,
      commands: commands.value,
      planAvailable: planAvailable.value,
      planReserved: !!props.draft.plan,
      claude: props.snapshot.providerId === 'claude'
    })
  )
  const profileLabel = computed(
    () => permissions.value.find((item) => item.key === access.value)?.label ?? t.value.unknown
  )
  function level(key: string) {
    return Object.entries(messages.value.inboxProfile.efforts).find(([id]) => id === key)?.[1] ?? key
  }
  const effortLabel = computed(() =>
    model.value?.efforts.length ? level(options.value.effort ?? 'default') : undefined
  )
  const effortOptions = computed(() => {
    const rows: OptionItem[] = (model.value?.efforts ?? []).map((key) => ({ key, label: level(key) }))
    if (!model.value?.defaultEffort) rows.unshift({ key: '', label: t.value.providerDefault })
    return rows
  })
  function menu(kind: OptionKind) {
    if (kind === 'access')
      return {
        kind,
        title: t.value.access,
        items: permissions.value,
        selected: access.value,
        locked: props.snapshot.phase !== 'free',
        hint: accessHint()
      }
    const effort = kind === 'effort'
    return {
      kind,
      title: effort ? t.value.effort : t.value.model,
      items: effort ? effortOptions.value : props.capabilities.models.map((item) => ({ key: item.id, label: item.id })),
      selected: effort ? (options.value.effort ?? '') : options.value.model,
      locked: false,
      hint: undefined
    }
  }
  function accessHint() {
    if (active.value) return t.value.locked
    if (commands.value) return t.value.shellWarning
    return approval.value ? t.value.fileApprovalHint : t.value.unavailable
  }
  function selectable(key: string): key is Options['profile'] {
    if (key === 'read-only') return true
    if (key === 'approval') return approval.value
    return (key === 'workspace' || key === 'bypass') && profiles.value.includes(key)
  }
  function changeAccess(key: string) {
    if (props.snapshot.phase !== 'free') return
    const { model, effort } = options.value
    if (key === 'plan') {
      if (!planAvailable.value) return
      props.draft.planning = true
      options.value = { model, effort, profile: 'read-only' }
      return
    }
    props.draft.planning = false
    if (key === 'shell' && commands.value) options.value = { model, effort, profile: 'approval', shell: true }
    else if (selectable(key)) options.value = { model, effort, profile: key }
  }
  function choose(kind: OptionKind, key: string) {
    if (props.busy) return
    if (kind === 'access') return changeAccess(key)
    if (kind === 'effort') {
      if (effortOptions.value.some((item) => item.key === key))
        options.value = { ...options.value, effort: key || null }
      return
    }
    const item = props.capabilities.models.find((entry) => entry.id === key)
    if (!item) return
    const selected = selectModel(item, options.value.effort)
    options.value = { ...options.value, model: selected.model, effort: selected.effort }
    if (selected.adjusted)
      notices.show({
        kind: 'window',
        tone: 'hint',
        text: selected.effort ? t.value.adjusted : t.value.unset,
        ttl: NOTICE_TTL.success
      })
  }
  return { menu, choose, profileLabel, effortLabel, hasEffort: computed(() => !!model.value?.efforts.length) }
}
