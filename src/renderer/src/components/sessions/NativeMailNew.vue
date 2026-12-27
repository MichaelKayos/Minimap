<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useNativeTeam } from '../../composables/use-native-team'
import { useAgentDefaults } from '../../composables/use-agent-defaults'
import { useMessages } from '../../composables/use-i18n'
import type { NativeMail } from '../../composables/use-native-mail'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { providerName } from '../../sessions/session-identity'
import DefaultAgentChoice from './DefaultAgentChoice.vue'
import { is, parse } from 'valibot'
import { accountId, providerId } from '../../../../shared/sessions/native-values'
const props = defineProps<{ mail: NativeMail; snapshot: NativeSnapshot; cwd: string | undefined; disabled: boolean }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeMail)
const { agent, providers, places, folder, data, model, role, account, checking, error } = useNativeTeam(
  props,
  () => {},
  () => {}
)
const name = ref('')
const { find } = useAgentDefaults()
const chosen = computed(() => find(role.value))
const normalized = (value: string) => value.trim().toLowerCase()
const names = computed(
  () =>
    new Set(
      [...props.mail.rows.value.map((s) => s.title ?? ''), ...props.mail.chosen.value.map(props.mail.name)].map(
        normalized
      )
    )
)
const duplicate = computed(() => !!name.value.trim() && names.value.has(normalized(name.value)))
const roleName = computed(() => chosen.value?.title ?? '')
watch(roleName, (next, old) => {
  if (!name.value || name.value === old) name.value = next
})
const configured = computed(
  () => is(providerId, agent.value) && is(accountId, account.value) && !!model.value && !!folder.value
)
const availableName = computed(() => !!name.value.trim() && !duplicate.value)
const valid = computed(() => !props.disabled && !checking.value && configured.value && availableName.value)
function add() {
  if (!valid.value) return
  props.mail.include({
    kind: 'new',
    name: name.value.trim(),
    providerId: parse(providerId, agent.value),
    accountId: parse(accountId, account.value),
    folder: folder.value,
    model: model.value,
    ...(chosen.value ? { role: chosen.value.title, instructions: chosen.value.instructions } : {})
  })
}
</script>
<template>
  <DefaultAgentChoice v-model="role" />
  <label class="field"
    >{{ t.name
    }}<input name="session-name" v-model="name" maxlength="100" :aria-invalid="duplicate" @keydown.enter.prevent="add"
  /></label>
  <small v-if="duplicate" role="alert">{{ t.duplicate }}</small>
  <label class="field"
    >{{ messages.nativeTeam.agent
    }}<select v-model="agent">
      <option v-for="id in providers" :key="id" :value="id">{{ providerName(id, messages.providerSettings) }}</option>
    </select></label
  >
  <label class="field"
    >{{ messages.nativeOptions.model
    }}<select v-model="model">
      <option v-for="item in data?.models" :key="item.id" :value="item.id">{{ item.id }}</option>
    </select></label
  >
  <label class="field"
    >{{ messages.nativeOptions.cwd
    }}<select v-model="folder">
      <option v-for="place in places" :key="place.key" :value="place.key">{{ place.path }}</option>
    </select></label
  >
  <small>{{ t.rights }}</small>
  <small v-if="checking">{{ t.loading }}</small>
  <small v-else-if="error || !model" role="alert">{{ error || messages.nativeTeam.emptyProvider }}</small>
  <button class="button primary" :disabled="!valid" @click="add">{{ t.add }}</button>
</template>
