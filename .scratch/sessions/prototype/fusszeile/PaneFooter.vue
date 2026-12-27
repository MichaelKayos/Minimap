<script setup lang="ts">
/**
 * Entwurf: die Fußzeile eines Feldes unter dem Terminal, wie eine Statuszeile. Oben, was Minimap weiß
 * (Anbieter, Model, Worktree, Subagents, Ticket); darunter, was Claude Code in seiner eigenen
 * Statuszeile zeigt (Kontext, Limits, Kosten), gespiegelt. Fehlt eine Zahl, fehlt ihre Angabe, kein „–“.
 * Die Balken sind neutral: Farbe ist Status (DESIGN.md), ein knappes Limit sagt es mit Zeichen und Wort.
 */
import { computed } from 'vue'
import ProviderBadge from '@src/renderer/src/components/sessions/ProviderBadge.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import type { PaneData } from './daten'
import { footerTexts } from './texte'

const props = defineProps<{ pane: PaneData; compact: boolean; language: string }>()
defineEmits<{ toggle: [] }>()

const f = footerTexts()
const locale = computed(() => (props.language === 'en' ? 'en-US' : 'de-DE'))
const percent = (value: number): string => new Intl.NumberFormat(locale.value, { style: 'percent' }).format(value / 100)
const tokens = (value: number): string => `${Math.round(value / 1000)}k`
const money = (value: number): string =>
  new Intl.NumberFormat(locale.value, { style: 'currency', currency: 'USD' }).format(value)

const usage = computed(() => props.pane.usage)
const tight = (value: number): boolean => value >= 90
const meters = computed(() => {
  const u = usage.value
  if (!u) return []
  return [
    { key: 'context', label: f.context, value: u.contextPercent, note: f.tokens(tokens(u.contextTokens)) },
    u.sessionLimit && {
      key: 'session',
      label: f.sessionLimit,
      value: u.sessionLimit.percent,
      note: u.sessionLimit.runsOut && f.runsOut(u.sessionLimit.runsOut)
    },
    u.weeklyLimit && {
      key: 'weekly',
      label: f.weeklyLimit,
      value: u.weeklyLimit.percent,
      note: u.weeklyLimit.resets && f.resets(u.weeklyLimit.resets)
    }
  ].filter((meter) => !!meter)
})
</script>

<template>
  <footer class="pane-footer" :class="{ compact }" :aria-label="f.label">
    <div class="rows">
    <div class="row known">
      <ProviderBadge provider-id="claude" compact class="provider" />
      <span v-if="pane.model" class="item model first">{{ pane.model }}</span>
      <span v-if="pane.worktree" class="item worktree" :title="pane.worktree.branch">
        <AppIcon name="branch" class="small" />
        <bdi class="truncate name">{{ pane.worktree.name }}</bdi>
        <span class="state">{{ pane.worktree.changes ? f.dirty(pane.worktree.changes) : f.clean }}</span>
        <span v-if="pane.worktree.ahead" class="ahead">{{ f.ahead(pane.worktree.ahead) }}</span>
      </span>
      <span v-if="pane.subagents" class="item subagents">{{ f.subagents(pane.subagents) }}</span>
      <a v-if="pane.ticket" class="item ticket" href="#" :title="pane.ticket.feature" @click.prevent>
        <AppIcon name="ticket" class="small" />{{ pane.ticket.id }}
      </a>
    </div>
    <div v-if="usage" class="row mirrored">
      <span
        v-for="meter in meters"
        :key="meter.key"
        class="item meter-item"
        :class="[meter.key, { tight: tight(meter.value) }]"
      >
        <span class="meter-label">{{ meter.label }}</span>
        <span
          class="meter"
          role="meter"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="meter.value"
          :aria-label="meter.label"
          ><span class="fill" :style="{ inlineSize: `${meter.value}%` }"></span
        ></span>
        <span class="value">{{ percent(meter.value) }}</span>
        <AppIcon v-if="tight(meter.value) && meter.key !== 'context'" name="warning" class="small" />
        <span v-if="meter.note" class="note">{{ meter.note }}</span>
      </span>
      <span class="item cost" :title="f.cost">{{ money(usage.costUsd) }}</span>
    </div>
    </div>
    <button
        v-if="usage"
        type="button"
        class="button quiet square toggle"
        :aria-label="compact ? f.more : f.less"
        :aria-expanded="!compact"
        @click="$emit('toggle')"
      >
        <AppIcon name="down" class="small" />
      </button>
  </footer>
</template>

<style scoped>
.pane-footer {
  box-sizing: border-box;
  display: flex;
  flex: none;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 5px 6px 6px 12px;
  border-top: 1px solid var(--line);
  background: var(--sidebar);
  color: var(--muted);
  font: var(--text-s) / 1.5 var(--mono);
  font-variant-numeric: tabular-nums;
  container-type: inline-size;
}

.rows {
  display: grid;
  flex: 1 1 auto;
  gap: 2px;
  min-width: 0;
}

.row {
  display: flex;
  align-items: center;
  gap: 0;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}

.item {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

/* Ein senkrechter Strich trennt, wie in der Statuszeile von Claude Code. */
.item + .item::before {
  margin-inline: 8px;
  color: var(--line-strong);
  content: '│';
}

.provider :deep(.provider-name) {
  font-family: var(--sans);
}

.model {
  color: var(--text);
}

.worktree {
  flex: 0 1 auto;
  overflow: hidden;
}

.worktree > :not(.name) {
  flex: none;
}

.provider {
  margin-inline-end: 6px;
}

.first::before {
  content: none !important;
}

.worktree .name {
  min-width: 4ch;
  color: var(--text);
}

.worktree .state::before,
.worktree .ahead::before {
  margin-inline-end: 5px;
  content: '·';
}

.ticket {
  flex: none;
  color: var(--accent);
  text-decoration: none;
}

.ticket:hover {
  text-decoration: underline;
}

.toggle {
  flex: none;
  min-width: 22px;
  min-height: 22px;
  padding: 0 4px;
}

.pane-footer:not(.compact) .toggle :deep(svg) {
  transform: rotate(180deg);
}

.meter {
  position: relative;
  flex: none;
  inline-size: 40px;
  block-size: 6px;
  overflow: hidden;
  border-radius: var(--radius-round);
  background: var(--hover);
}

.fill {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  background: var(--muted);
}

.value {
  color: var(--text);
}

.tight .fill {
  background: var(--text);
}

.tight .value,
.tight .note {
  color: var(--text);
  font-weight: 650;
}

.cost {
  color: var(--text);
}

/* Eingeklappt: eine Zeile; die gespiegelten Zahlen ohne Balken und Notiz hinter den eigenen. */
.compact {
  align-items: center;
}

.compact .rows {
  display: flex;
  overflow: hidden;
}

.compact .row.known {
  flex: 0 1 auto;
}

.compact .row.mirrored {
  flex: 0 1 auto;
}

.compact .row.mirrored::before {
  margin-inline: 8px;
  color: var(--line-strong);
  content: '│';
}

.compact .meter,
.compact .note:not(.tight .note) {
  display: none;
}

/* Schmaler: zuerst Commits voraus, dann Notizen, Balken und Woche; Statuswort und Kontext bleiben. */
@container (max-width: 860px) {
  .worktree .ahead {
    display: none;
  }
}

@container (max-width: 700px) {
  .note:not(.tight .note),
  .worktree .ahead {
    display: none;
  }
}

@container (max-width: 520px) {
  .meter,
  .weekly,
  .worktree .state {
    display: none;
  }
}

@container (max-width: 360px) {
  .subagents,
  .model,
  .provider {
    display: none;
  }
  .worktree::before {
    content: none !important;
  }
}
</style>
