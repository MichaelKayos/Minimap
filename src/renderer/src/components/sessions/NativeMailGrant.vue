<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { NativeMail } from '../../composables/use-native-mail'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { SessionId } from '../../../../shared/brands'
const props = defineProps<{ mail: NativeMail; snapshot: NativeSnapshot; cwd: string | undefined }>()
const { sessionId, rows, loading, unavailable, state, busy, act, close } = props.mail
const messages = useMessages()
const t = computed(() => messages.value.nativeMail)
const grant = computed(() => state.value?.grant)
const ids = ref<SessionId[]>([...(grant.value?.targets ?? [])])
const spawn = ref(!!grant.value?.spawn)
const candidates = computed(() => rows.value.filter((item) => item.id !== sessionId))
watch(grant, (value) => {
  if (value) {
    ids.value = [...value.targets]
    spawn.value = value.spawn
  }
})
const hasScope = computed(() => spawn.value || ids.value.length > 0)
const blocked = computed(() => busy.value || loading.value || (!grant.value && !hasScope.value))
async function permit() {
  if (
    await act(
      grant.value
        ? { kind: 'revoke', sessionId }
        : { kind: 'grant', sessionId, targets: [...ids.value], spawn: spawn.value }
    )
  )
    close()
}
</script>
<template>
  <p v-if="!state?.supported">{{ loading ? t.loading : t.unsupported }}</p>
  <template v-else>
    <p>{{ t.scope }}</p>
    <small>{{ t.grantNote }}</small>
    <div class="targets">
      <label v-for="s in candidates" :key="s.id"
        ><input type="checkbox" v-model="ids" :value="s.id" :disabled="!!grant || unavailable(s) || busy" />
        {{ s.title }} · {{ s.id.slice(0, 8) }} · {{ s.providerId }}</label
      >
    </div>
    <label><input type="checkbox" v-model="spawn" :disabled="!!grant || busy" /> {{ t.spawn }}</label>
    <small>{{ snapshot.providerId }} · {{ cwd }}</small>
    <p>{{ t.limits }}</p>
    <strong v-if="grant"
      >{{ grant.remaining }} {{ t.remaining }} · {{ grant.starts }} {{ t.starts }} · {{ t.until }}
      {{ new Date(grant.expires).toLocaleString() }}</strong
    >
    <button class="button primary" :disabled="blocked" @click="permit">
      {{ grant ? t.revoke : t.allow }}
    </button>
  </template>
</template>
