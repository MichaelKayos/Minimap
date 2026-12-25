<script setup lang="ts">
import { useStartMessages } from '../../composables/use-start-i18n'
import AppIcon from '../ui/AppIcon.vue'

/** Die leisen Knöpfe über einer Karte (RecentCard.vue): ✕, an einer Sandbox daneben „Sandbox löschen …“. */
defineProps<{
  name: string
  sandbox?: boolean | undefined
  disabled: boolean
}>()
defineEmits<{ forget: []; remove: [] }>()
const t = useStartMessages()
</script>

<template>
  <button
    v-if="sandbox"
    type="button"
    class="button quiet forget remove"
    :aria-label="t.sandbox.removal.named(name)"
    :title="t.sandbox.removal.action"
    :disabled="disabled"
    @click="$emit('remove')"
  >
    <AppIcon name="trash" class="small" />
  </button>
  <button
    type="button"
    class="button quiet forget"
    :aria-label="t.start.forgetNamed(name)"
    :title="t.start.forget"
    :disabled="disabled"
    @click="$emit('forget')"
  >
    <AppIcon name="close" class="small" />
  </button>
</template>

<style scoped>
/* Ruhig, bis die Zeile gemeint ist: beim Zeigen auf die Karte oder mit der Tastatur. */
.forget {
  position: absolute;
  top: 50%;
  right: 41px;
  width: 30px;
  min-height: 30px;
  height: 30px;
  padding: 0;
  transform: translateY(-50%);
  opacity: 0;
  transition: opacity 120ms ease;
}

.forget.remove {
  right: 73px;
}

.cards li:hover .forget,
.forget:focus-visible {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .forget {
    transition: none;
  }
}
</style>
