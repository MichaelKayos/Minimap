<script setup lang="ts">
// Abschnitt „Umgebung“ des gleichnamigen Reiters: Lokal, Ordner, Branch, Repository, übrige Worktrees, Anweisungen
// und Gedächtnis; ohne Git entfallen Branch, Repository und Worktrees (native-agent-sessions/57).
import { computed, ref, useId } from 'vue'
import { BookMarked, Brain, GitBranch, Laptop, StickyNote } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import type { NativeEnvironmentView } from '../../composables/use-native-environment'
import { limited } from '../../sessions/native-environment'
import NativeEnvironmentMore from './NativeEnvironmentMore.vue'
import NativeEnvironmentPlace from './NativeEnvironmentPlace.vue'

const props = defineProps<{ view: NativeEnvironmentView }>()
const { facts, memoryFailed, actions } = props.view
const messages = useMessages()
const t = computed(() => messages.value.nativeEnvironment)
const heading = useId()
const allTrees = ref(false)
const trees = computed(() => limited(facts.value.trees, allTrees.value))
</script>

<template>
  <section :aria-labelledby="heading">
    <h3 :id="heading">{{ t.environment }}</h3>
    <ul>
      <li class="row static">
        <Laptop :size="15" aria-hidden="true" /><span class="name truncate">{{ t.local }}</span>
      </li>
      <NativeEnvironmentPlace v-if="facts.folder" :place="facts.folder" row="folder" :actions="actions" />
      <li v-if="facts.branch">
        <button type="button" class="row" data-row="branch" @click="actions.openBranch()">
          <GitBranch :size="15" aria-hidden="true" /><span class="name truncate" dir="auto">{{ facts.branch }}</span>
        </button>
      </li>
      <li v-if="facts.repository">
        <button
          type="button"
          class="row"
          data-row="repository"
          :title="facts.repository.url"
          @click="actions.openRepository()"
        >
          <BookMarked :size="15" aria-hidden="true" /><span class="name truncate" dir="auto">{{
            facts.repository.name
          }}</span>
        </button>
      </li>
      <NativeEnvironmentPlace
        v-for="tree of trees.shown"
        :key="tree.path"
        :place="tree"
        row="worktree"
        :actions="actions"
      />
      <NativeEnvironmentMore v-if="trees.more" v-model="allTrees" :more="trees.more" />
      <li v-if="facts.instructions?.kind === 'add'" class="row static">
        <StickyNote :size="15" aria-hidden="true" /><span class="name truncate">{{ t.instructions }}</span>
        <button type="button" class="button quiet small" data-action="add" @click="actions.addInstructions()">
          {{ t.add }}
        </button>
      </li>
      <li v-else-if="facts.instructions">
        <button
          type="button"
          class="row"
          data-row="instructions"
          :disabled="facts.instructions.kind === 'outside'"
          @click="actions.openInstructions()"
        >
          <StickyNote :size="15" aria-hidden="true" /><span class="name truncate">{{ t.instructions }}</span
          ><span v-if="facts.instructions.kind === 'open'" class="end truncate" dir="auto">{{
            facts.instructions.name
          }}</span>
        </button>
      </li>
      <li v-if="facts.memory">
        <button type="button" class="row" data-row="memory" @click="actions.openMemory()">
          <Brain :size="15" aria-hidden="true" /><span class="name truncate">{{ t.memory }}</span
          ><span v-if="memoryFailed" class="end truncate" role="status">{{ t.unopened }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped src="./native-environment.css"></style>
