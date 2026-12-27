<script setup lang="ts">
/** Eine Zeile der Liste: Titel, Nummer, Projekt, Zustände und letzte Änderung. */
import { useTemplateRef } from 'vue'
import type { RemotePull } from '../../../../shared/remote/pulls'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useRemoteText } from '../composables/use-remote-text'
import { useRowFocus } from '../composables/use-view-focus'
import { pullNumber, stateWords } from '../pull-words'
import AgeWord from './AgeWord.vue'

const props = defineProps<{ pull: RemotePull }>()
const t = useRemoteText()
const messages = usePrMessages()
useRowFocus(useTemplateRef('button'), () => props.pull.id)
</script>

<template>
  <button ref="button" type="button" class="row-button">
    <span class="row-title">{{ pull.title }}</span>
    <span class="row-meta">
      <span>{{ [pullNumber(pull), pull.project].filter(Boolean).join(' ') }}</span>
      <span
        v-for="word in stateWords(pull, messages.pullRequests, t.pulls)"
        :key="word.text"
        :class="{ bad: word.bad }"
        >{{ word.text }}</span
      >
      <AgeWord v-if="pull.quietMs !== undefined" class="age" :ms="pull.quietMs" />
    </span>
  </button>
</template>
