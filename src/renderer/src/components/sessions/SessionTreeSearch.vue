<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { commandKeys } from '../../../../shared/commands'
import { ariaKeys, keyLabel } from '../../../../shared/command-keys'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import SidebarSearch from '../ui/SidebarSearch.vue'

const query = defineModel<string>({ required: true })
const emit = defineEmits<{ keydown: [event: KeyboardEvent] }>()

const t = useMessages()
const keys = commandKeys(api.host.id, 'sessions-search')
const search = useTemplateRef('search')

defineExpose({
  focus: (): void => search.value?.focus(),
  select: (): void => search.value?.select()
})
</script>

<template>
  <SidebarSearch
    ref="search"
    v-model="query"
    :label="t.sidebar.search"
    controls="session-tree"
    :shortcut="keyLabel(keys)"
    :aria-shortcut="ariaKeys(keys)"
    @keydown="emit('keydown', $event)"
  >
    <slot />
  </SidebarSearch>
</template>
