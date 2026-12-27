<script setup lang="ts">
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { useNativeHandoff } from '../../composables/use-native-handoff'
import { scopeHeading } from '../../sessions/native-handoff-scope'
import NativeContextChoice from './NativeContextChoice.vue'

const props = defineProps<{ form: ReturnType<typeof useNativeHandoff> }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeHandoff)
const {
  info,
  choices,
  folders,
  sourceFiles,
  text,
  files,
  choice,
  folder,
  busy,
  key,
  label,
  snippets,
  append,
  appendContext,
  restore,
  context,
  scope,
  candidates,
  words
} = props.form
const { chosen, shown, options, mode } = context
const search = ref('')
const matches = computed(() =>
  sourceFiles.value.filter((item) => item.toLowerCase().includes(search.value.toLowerCase())).slice(0, 40)
)
</script>
<template>
  <fieldset :disabled="busy">
    <button v-if="info?.pending" class="button quiet" type="button" @click="restore">{{ t.again }}</button>
    <label
      >{{ t.target
      }}<select class="destination" v-model="choice">
        <option disabled value="">—</option>
        <option v-for="item in choices" :key="key(item)" :value="key(item)">{{ label(item) }}</option>
      </select></label
    >
    <label
      >{{ t.folder
      }}<select class="folder" v-model="folder">
        <option disabled value="">—</option>
        <option v-for="item in folders" :key="item.key" :value="item.key">{{ item.path }}</option>
      </select></label
    >
    <NativeContextChoice v-model="chosen" :label="t.workContext" :none="t.withoutContext" :options="options" />
    <p v-if="chosen && shown" class="context-state" role="status">
      {{ t.contextVersion(shown.title, shown.revision) }} · {{ t.contextModes[mode] }}
      <button v-if="mode === 'text'" class="button quiet small insert" type="button" @click="appendContext">
        {{ t.contextText }}
      </button>
    </p>
    <p v-else-if="chosen && shown === null" class="context-state" role="status">{{ t.contextEmpty }}</p>
    <div class="snippets">
      <button v-for="item in snippets" :key="item.label" class="button quiet" type="button" @click="append(item.text)">
        {{ item.label }}
      </button>
    </div>
    <label>{{ t.text }}<textarea v-model="text" rows="5" /></label>
    <details v-if="candidates.length" class="scope">
      <summary>{{ t.scope }} ({{ scope.length }})</summary>
      <div class="list">
        <label v-for="item in candidates" :key="item.key"
          ><input type="checkbox" v-model="scope" :value="item.key" />{{ scopeHeading(item, words) }}</label
        >
      </div>
    </details>
    <details>
      <summary>{{ t.files }} ({{ files.length }})</summary>
      <p>{{ t.paths }}</p>
      <input type="search" v-model="search" :aria-label="t.search" :placeholder="t.search" />
      <div class="list">
        <label v-for="file in matches" :key="file"
          ><input type="checkbox" v-model="files" :value="file" />{{ file }}</label
        >
      </div>
    </details>
  </fieldset>
</template>
<style scoped>
fieldset,
label {
  border: none;
  display: grid;
  gap: 7px;
  min-width: 0;
  padding: 0;
  margin: 0;
}
fieldset {
  gap: 12px;
}
select,
textarea,
input[type='search'] {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
}
.list label {
  display: flex;
  padding: 4px 0;
}
summary {
  cursor: pointer;
}

.list {
  max-height: 22vh;
  overflow: auto;
  user-select: text;
  padding: 6px;
  color: var(--text);
  background: var(--inset);
}
.snippets {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
p {
  color: var(--muted);
}
</style>
