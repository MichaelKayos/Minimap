<script setup lang="ts">
/**
 * Die Übergabe der Designregeln einer gesendeten Stilauswahl (agent-driven-interactions/48): Ziel Projekt
 * (`DESIGN.md`) oder Studio, „Übergabe prüfen“ zeigt die Vorschau des Hauptprozesses, erst „Übergeben“ schreibt;
 * „Abbrechen“ schreibt nichts. Stand und Ort stehen als Wort da, ein Problem als Meldung.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { STYLE_RULE_TARGETS, type StyleRuleTarget } from '../../../../shared/interactions/quick/style-rules'
import { useMessages } from '../../composables/use-i18n'
import { useStyleRules, type RulesProblem } from '../../composables/use-style-rules'
import LoadingNotice from '../ui/LoadingNotice.vue'
import StyleRulesReview from './StyleRulesReview.vue'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const words = computed(() => t.value.interactions.styleChecks)
const target = ref<StyleRuleTarget>('project')
const { phase, preview, problem, written, location, review, cancel, confirm } = useStyleRules(() => props.item)

const shown = computed(() => (phase.value === 'review' || phase.value === 'writing' ? preview.value : undefined))
const status = computed(() => {
  if (phase.value !== 'done') return undefined
  return written.value === false ? words.value.unchangedFile : words.value.done
})

const NAMED_FAILURES: readonly RulesProblem[] = ['unauthorized', 'unsupported', 'unavailable', 'conflict']
const isNamedFailure = (reason: RulesProblem): reason is 'unauthorized' | 'unsupported' | 'unavailable' | 'conflict' =>
  NAMED_FAILURES.includes(reason)

function problemWord(reason: RulesProblem): string {
  if (reason === 'changed') return words.value.changed
  return isNamedFailure(reason) ? words.value.failed[reason] : words.value.failed.other
}

function choose(next: StyleRuleTarget): void {
  if (phase.value === 'writing') return
  target.value = next
  cancel()
}
</script>

<template>
  <div class="handover" data-test="style-rules-handover">
    <div class="head">
      <div class="segments" role="group" :aria-label="words.rulesHeading">
        <button
          v-for="each in STYLE_RULE_TARGETS"
          :key="each"
          type="button"
          class="button quiet"
          :aria-pressed="target === each"
          :data-test="`style-rules-target-${each}`"
          @click="choose(each)"
        >
          {{ words.ruleTargets[each] }}
        </button>
      </div>
      <span v-if="status" class="status" role="status" data-test="style-rules-status">{{ status }}</span>
      <code v-if="status && location" class="status" dir="ltr" data-test="style-rules-location">{{ location }}</code>
    </div>
    <p v-if="problem" class="problem" role="alert" data-test="style-rules-problem">{{ problemWord(problem) }}</p>
    <LoadingNotice v-if="phase === 'loading'" :label="words.loading" />
    <StyleRulesReview
      v-else-if="shown"
      :shown="shown"
      :busy="phase === 'writing'"
      @cancel="cancel"
      @confirm="confirm"
    />
    <div v-else-if="phase === 'idle'" class="actions">
      <button type="button" class="button" data-test="style-rules-review" @click="review(target)">
        {{ words.review }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.handover {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}
.segments {
  display: flex;
  gap: 4px;
}
.status {
  color: var(--muted);
  font-size: var(--text-s);
}
.problem {
  margin: 0;
  color: var(--red);
}
</style>
