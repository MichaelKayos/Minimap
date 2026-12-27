<script setup lang="ts">
import { computed } from 'vue'
import { ownerOf } from '../../../../shared/plugins/registry'
import { usePluginRegisterStore } from '../../stores/plugin-register'
import { pluginPageRuns } from '../../frame/pages'
import { useViewStore } from '../../stores/view'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
const props = defineProps<{ page: string }>()
const emit = defineEmits<{ opened: [] }>()
const view = useViewStore()
const register = usePluginRegisterStore()
const t = useMessages()
const title = computed(() => {
  if (view.page === props.page || !pluginPageRuns(props.page, register.running)) return undefined
  return ownerOf(register.plugins, 'pages', props.page)?.plugin.title?.(t.value)
})
async function open() {
  if (await view.navigatePluginPage(props.page)) emit('opened')
}
</script>
<template>
  <button v-if="title" type="button" class="button small" @click="open"><AppIcon name="expand" />{{ title }}</button>
</template>
