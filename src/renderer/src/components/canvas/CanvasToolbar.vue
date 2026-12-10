<script setup lang="ts">
/** Die kleine Leiste zum Anlegen von Knoten: Text, Datei, Link, Gruppe. Der Link fragt seine Adresse hier ab. */
import { nextTick, ref } from 'vue'
import { parseLinkUrl } from '../../canvas/interaction'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ disabled: boolean }>()
const emit = defineEmits<{ text: []; file: []; link: [url: string]; group: [] }>()

const t = useMessages()
const linkOpen = ref(false)
const address = ref('')
const invalid = ref(false)
const field = ref<HTMLInputElement>()

async function openLink(): Promise<void> {
  linkOpen.value = true
  invalid.value = false
  await nextTick()
  field.value?.focus()
}

function closeLink(): void {
  linkOpen.value = false
  address.value = ''
  invalid.value = false
}

function confirmLink(): void {
  const url = parseLinkUrl(address.value)
  if (!url) {
    invalid.value = true
    return
  }
  emit('link', url)
  closeLink()
}
</script>

<template>
  <div class="toolbar" role="toolbar" :aria-label="t.files.canvas.edit.toolbar">
    <button
      type="button"
      class="button"
      :disabled="disabled"
      :title="t.files.canvas.edit.addTextTitle"
      @click="emit('text')"
    >
      {{ t.files.canvas.edit.addText }}
    </button>
    <button
      type="button"
      class="button"
      :disabled="disabled"
      :title="t.files.canvas.edit.addFileTitle"
      @click="emit('file')"
    >
      {{ t.files.canvas.edit.addFile }}
    </button>
    <button
      type="button"
      class="button"
      :disabled="disabled"
      :aria-expanded="linkOpen"
      :title="t.files.canvas.edit.addLinkTitle"
      @click="linkOpen ? closeLink() : openLink()"
    >
      {{ t.files.canvas.edit.addLink }}
    </button>
    <button
      type="button"
      class="button"
      :disabled="disabled"
      :title="t.files.canvas.edit.addGroupTitle"
      @click="emit('group')"
    >
      {{ t.files.canvas.edit.addGroup }}
    </button>
    <form v-if="linkOpen && !disabled" class="link" @submit.prevent="confirmLink">
      <input
        ref="field"
        v-model="address"
        type="text"
        inputmode="url"
        autocomplete="off"
        spellcheck="false"
        :aria-label="t.files.canvas.edit.linkField"
        :aria-invalid="invalid"
        :placeholder="t.files.canvas.edit.linkPlaceholder"
        @input="invalid = false"
        @keydown.esc.prevent="closeLink"
      />
      <button type="submit" class="button">{{ t.files.canvas.edit.linkConfirm }}</button>
      <button type="button" class="button" @click="closeLink">{{ t.files.canvas.edit.linkCancel }}</button>
      <p v-if="invalid" class="invalid" role="alert">{{ t.files.canvas.edit.linkInvalid }}</p>
    </form>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.toolbar .button {
  min-height: 28px;
  padding: 3px 9px;
  font-size: var(--text-s);
}

.link {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.link input {
  width: 220px;
  min-height: 28px;
  box-sizing: border-box;
  padding: 3px 8px;
  color: var(--text);
  font: inherit;
  font-size: var(--text-s);
  background: var(--base);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.link input[aria-invalid='true'] {
  border-color: var(--amber);
}

.invalid {
  flex-basis: 100%;
  margin: 0;
  color: var(--amber);
  font-size: var(--text-s);
}
</style>
