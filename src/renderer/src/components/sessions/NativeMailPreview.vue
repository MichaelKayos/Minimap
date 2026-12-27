<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import type { NativeMail } from '../../composables/use-native-mail'
import { sessionStatusWord } from '../../sessions/status'
const props = defineProps<{ mail: NativeMail; action: string }>()
const { chosen, name, row, text, problem, busy, valid, loading, error, close, send } = props.mail
const messages = useMessages()
/** Der Anbieter als Wort; ein weiteres Konto trägt sonst seine Kennung. */
const provider = (id: string | undefined) => id && providerName(id, messages.value.providerSettings)
const t = computed(() => messages.value.nativeMail)
const newCount = computed(() => chosen.value.filter((target) => target.kind === 'new').length)
</script>
<template>
  <p>{{ t.private }}</p>
  <small v-if="chosen.length > 1">{{ t.workload(chosen.length, newCount) }}</small>
  <div v-for="(target, n) in chosen" :key="n" class="recipient">
    <strong>{{ name(target) }}</strong>
    <small v-if="target.kind === 'new'"
      >{{ [target.role, provider(target.providerId), target.model, target.folder].filter(Boolean).join(' · ') }} ·
      {{ t.rights }}</small
    >
    <small v-else
      >{{ provider(row(target.sessionId)?.providerId) }} ·
      {{ row(target.sessionId)?.worktree || row(target.sessionId)?.cwd }} ·
      {{ row(target.sessionId)?.status === 'free' ? sessionStatusWord('free') : t.after }}</small
    >
    <details v-if="target.kind === 'new' && target.instructions">
      <summary>{{ messages.sessionDialogs.roleDetails }}</summary>
      {{ target.instructions }}
    </details>
  </div>
  <pre>{{ text }}</pre>
  <small v-if="problem" role="alert">{{ problem }}</small>
  <div class="buttons">
    <button class="button quiet" :disabled="busy" @click="close">{{ t.back }}</button
    ><button class="button primary" :disabled="!valid || loading || !!error" @click="send">{{ action }}</button>
  </div>
</template>
<style scoped>
p,
pre {
  margin: 0;
}
pre {
  white-space: pre-wrap;
  background: var(--inset);
  font: inherit;
  padding: 12px;
}
</style>
