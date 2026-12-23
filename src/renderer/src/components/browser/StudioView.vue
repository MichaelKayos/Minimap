<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { useEnvironmentStore } from '../../stores/environment'
import { useMessages } from '../../composables/use-i18n'
import StudioWorkspace from './StudioWorkspace.vue'
const props = withDefaults(defineProps<{ hidden?: boolean }>(), { hidden: false })
defineEmits<{ back: [] }>()
const t = useMessages()
const ProductStudio = defineAsyncComponent(() => import('../studio/model/ProductStudio.vue'))
const modelOpen = ref(false)
const environment = useEnvironmentStore()

const modelRoot = computed(() => environment.environment?.path ?? '')
</script>
<template>
  <section class="studio" aria-labelledby="studio-title">
    <h1 id="studio-title" class="visually-hidden">{{ t.browser.heading }}</h1>
    <ProductStudio
      v-if="modelOpen"
      :key="modelRoot"
      :environment="environment.environment?.path"
      @close="modelOpen = false"
    />

    <StudioWorkspace v-show="!modelOpen" :hidden="props.hidden || modelOpen" @model="modelOpen = true" />
  </section>
</template>
<style scoped>
.studio {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
}
</style>
