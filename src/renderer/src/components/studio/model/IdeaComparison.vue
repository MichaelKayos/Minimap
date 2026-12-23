<script setup lang="ts">
import type { IdeaProposal } from '../../../../../shared/studio/ecs-idea'
import type { modelIdeas } from '../../../../../shared/i18n/de/model-ideas'
defineProps<{ proposals: IdeaProposal[]; t: typeof modelIdeas }>()
const selected = defineModel<number>({ required: true })
</script>
<template>
  <div class="proposals">
    <label v-for="(proposal, i) in proposals" :key="i">
      <strong><input type="radio" v-model="selected" :value="i" /> {{ proposal.role }}</strong>
      <span>{{ t.author }} · {{ proposal.author }}</span>
      <span>{{ t.after }} · {{ proposal.idea }}</span>
      <span>{{ t.target }} · {{ proposal.target }}</span>
      <span>{{ proposal.fields.map((f) => f.title).join(', ') }}</span>
      <small>{{ t.assumption }} · {{ proposal.assumption }}</small>
    </label>
  </div>
</template>
<style scoped>
.proposals,
.proposals label {
  display: grid;
  gap: 12px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.proposals {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
}
.proposals label {
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 12px;
  cursor: pointer;
}
.proposals label:has(input:checked) {
  border-color: var(--text);
  background: var(--inset);
}

small {
  color: var(--muted);
}
</style>
