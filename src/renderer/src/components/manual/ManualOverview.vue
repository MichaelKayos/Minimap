<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import { useMessages } from '../../composables/use-i18n'
import type { ManualGroup } from '../../manual/catalog'
defineProps<{ groups: ManualGroup[] }>()
const emit = defineEmits<{ select: [id: string] }>()
const t = useMessages()
const icons = { tutorial: 'play', 'how-to': 'check', reference: 'list', explanation: 'layers' } as const
</script>
<template>
  <div class="start">
    <h1>{{ t.sidebar.ribbon.manual }}</h1>
    <section v-for="{ type, items } in groups" :key="type">
      <AppIcon class="group-icon" :name="icons[type]" />
      <div>
        <h2>{{ t.manual.groups[type] }}</h2>
        <p>{{ t.manual.questions[type] }}</p>
      </div>
      <div class="links">
        <button type="button" v-for="p in items" :key="p.id" @click="emit('select', p.id)">
          <span :lang="p.language">{{ p.title }}</span><small v-if="p.fallback">{{ t.manual.english }}</small
          ><AppIcon class="arrow" name="right" />
        </button>
      </div>
    </section>
  </div>
</template>
<style scoped>
small {
  font-size: var(--text-s);
  color: var(--muted);
}
.start {
  max-width: 780px;
  margin: auto;
  padding: clamp(22px, 6cqw, 56px) clamp(20px, 5cqw, 46px);
}
.start h1 {
  font-size: 30px;
  letter-spacing: -0.03em;
  margin: 0 0 30px;
}
.start section {
  display: grid;
  grid-template-columns: auto 1fr 1.25fr;
  align-items: start;
  gap: 16px;
  padding: 25px 0;
  border-top: 1px solid var(--line);
}
.group-icon {
  width: 22px;
  height: 22px;
  margin-top: 3px;
  color: var(--muted);
}
.start h2 {
  font-size: 18px;
  margin: 0;
  font-weight: 600;
}
.start p {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: var(--text-base);
}
.links button {
  width: 100%;
  overflow-wrap: anywhere;
  color: var(--accent);
  font-size: var(--text-base);
}
.arrow {
  margin-left: auto;
}
@container (max-width:580px) {
  .start section {
    grid-template-columns: auto 1fr;
    gap: 8px 14px;
    padding-block: 18px;
  }
  .links {
    grid-column: 2;
  }
  .links button {
    padding-left: 0;
  }
}
</style>
