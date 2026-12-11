<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { safeParse } from 'valibot'
import {
  deliverySettingsSchema,
  type DeliveryProvider,
  type DeliverySettings
} from '../../../../shared/agent-inbox/delivery'
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const delivery = useInboxDelivery()
const initial = { ...delivery.snapshot.settings }
const draft = ref<DeliverySettings>({ ...initial })
const provider = ref<DeliveryProvider>()
const busy = ref(false)
const failed = ref(false)

const limits = [
  { key: 'concurrent', min: 1, max: 32 },
  { key: 'activations', min: 1, max: 100 },
  { key: 'delegations', min: 0, max: 100 },
  { key: 'turnMinutes', min: 1, max: 1440 },
  { key: 'chainMinutes', min: 1, max: 1440 }
] as const
const changed = computed(
  () => draft.value.paused !== initial.paused || limits.some(({ key }) => draft.value[key] !== initial[key])
)
const validated = computed(() => safeParse(deliverySettingsSchema, draft.value))

async function apply(): Promise<void> {
  const values = validated.value
  if (busy.value || !values.success || !changed.value) return
  busy.value = true
  failed.value = false
  const result = await delivery.configure(values.output)
  busy.value = false
  if ('reason' in result) failed.value = true
  else emit('close')
}

onMounted(async () => {
  provider.value = await delivery.probeProvider()
})
</script>

<template>
  <ModalDialog
    class="modal-dialog inbox-settings-dialog"
    aria-labelledby="inbox-settings-title"
    :busy="busy"
    return-focus
    @close="emit('close')"
  >
    <form class="settings-form" @submit.prevent="apply">
      <header class="dialog-heading">
        <div>
          <h1 id="inbox-settings-title">{{ t.inbox.delivery.settings.title }}</h1>
          <p class="subtitle">{{ t.inbox.delivery.settings.subtitle }}</p>
        </div>
        <button
          class="button quiet close"
          type="button"
          :disabled="busy"
          :aria-label="t.inbox.delivery.close"
          @click="emit('close')"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <div class="settings-body">
        <section>
          <label class="pause-toggle">
            <input v-model="draft.paused" type="checkbox" :disabled="busy" />
            {{ t.inbox.delivery.settings.pause }}
          </label>
        </section>
        <section>
          <h2>{{ t.inbox.delivery.settings.limits }}</h2>
          <div class="limits">
            <label v-for="field in limits" :key="field.key">
              <span>{{ t.inbox.delivery.settings.fields[field.key] }}</span>
              <input
                v-model.number="draft[field.key]"
                type="number"
                :min="field.min"
                :max="field.max"
                :autofocus="field.key === 'concurrent'"
                :disabled="busy"
                required
              />
            </label>
          </div>
        </section>
        <section>
          <h2>{{ t.inbox.delivery.settings.provider }}</h2>
          <div class="provider" :aria-busy="!provider">
            <span
              >{{ t.inbox.delivery.settings.claude
              }}<template v-if="provider?.version"> {{ provider.version }}</template></span
            >
            <span aria-hidden="true">·</span>
            <span
              v-if="provider"
              :class="{ unavailable: provider.authStatus === 'signed-out' || provider.authStatus === 'unavailable' }"
            >
              {{ t.inbox.delivery.settings.auth[provider.authStatus] }}
            </span>
            <span v-else>{{ t.inbox.delivery.settings.checking }}</span>
          </div>
        </section>
        <p v-if="failed" class="error" role="status">{{ t.inbox.delivery.commandFailed }}</p>
      </div>
      <footer class="dialog-actions">
        <template v-if="changed">
          <button type="button" class="button" :disabled="busy" @click="emit('close')">
            {{ t.inbox.delivery.settings.discard }}
          </button>
          <button type="submit" class="button primary" :disabled="busy || !validated.success">
            {{ t.inbox.delivery.settings.apply }}
          </button>
        </template>
        <button v-else type="button" class="button" @click="emit('close')">{{ t.inbox.delivery.close }}</button>
      </footer>
    </form>
  </ModalDialog>
</template>

<style scoped>
.inbox-settings-dialog {
  width: min(480px, calc(100vw - 24px));
}

.settings-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.subtitle {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.settings-body {
  min-height: 0;
  overflow: auto;
}

section {
  padding: 16px;
  border-bottom: 1px solid var(--line);
}

section:last-of-type {
  border-bottom: 0;
}

h2 {
  margin: 0 0 10px;
  color: var(--text);
  font-size: var(--text-m);
}

.limits {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.limits label {
  display: grid;
  gap: 4px;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.limits input {
  width: 100%;
  min-width: 0;
  min-height: 34px;
  padding: 6px 8px;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  font: inherit;
  font-variant-numeric: tabular-nums;
}

.pause-toggle,
.provider {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-m);
}

.pause-toggle {
  cursor: pointer;
}

.unavailable,
.error {
  color: var(--red);
  font-weight: 600;
}

.error {
  margin: 0 16px 12px;
}
</style>
