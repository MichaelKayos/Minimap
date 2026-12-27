<script setup lang="ts">
/**
 * Unterabschnitt „Ribbon“ in Allgemein (app-rahmen/85, Entscheidung 10): je Bereich in der Reihenfolge des Ribbons
 * „nach oben“, „nach unten“ und ein Haken für die Sichtbarkeit. Die Pfeile setzen `ribbonOrder` wie das Ziehen im
 * Ribbon (`place`, `settings/ribbon-moves.ts`); ein ausgeblendeter Bereich behält seinen Platz, sagt „Ausgeblendet“
 * und hat gesperrte Pfeile. Bereiche einer Erweiterung, die nicht läuft, stehen nicht da (`useRibbonLayout`).
 */
import { nextTick, useTemplateRef } from 'vue'
import type { RibbonArea } from '../../../../shared/ribbon-areas'
import { useMessages } from '../../composables/use-i18n'
import { useRibbonLayout } from '../../composables/use-ribbon-layout'
import { areaName } from '../../frame/ribbon'
import { ribbonMoves } from '../../settings/ribbon-moves'
import { usePluginRegisterStore } from '../../stores/plugin-register'
import AppIcon from '../ui/AppIcon.vue'
import SettingsRow from './SettingsRow.vue'

const t = useMessages()
const { order, visible, isHidden, setHidden, place } = useRibbonLayout()
const list = useTemplateRef<HTMLElement>('list')

const register = usePluginRegisterStore()
const name = (area: RibbonArea): string => areaName(t.value.sidebar.ribbon.areas, area, register.userAreas)
const moves = (area: RibbonArea) => ribbonMoves(visible.value, area)

/** Setzt den Bereich um; der Fokus bleibt an seiner Zeile, am anderen Pfeil, wenn dieser jetzt gesperrt ist. */
async function move(area: RibbonArea, direction: 'up' | 'down'): Promise<void> {
  const slot = moves(area)[direction]
  if (slot === undefined) return
  place(area, slot)
  await nextTick()
  const row = list.value?.querySelector(`[data-setting="ribbon-${area}"]`)
  const buttons = [...(row?.querySelectorAll<HTMLButtonElement>('button[data-move]') ?? [])]
  const same = buttons.find((button) => button.dataset['move'] === direction && !button.disabled)
  ;(same ?? buttons.find((button) => !button.disabled))?.focus()
}
</script>

<template>
  <h2 data-setting="ribbon">{{ t.settingsPage.ribbon }}</h2>
  <div ref="list">
    <SettingsRow v-for="area in order" :key="area" :label="name(area)" :setting="`ribbon-${area}`" group>
      <button
        type="button"
        class="button quiet icon"
        data-move="up"
        :disabled="moves(area).up === undefined"
        :aria-label="t.settingsPage.moveUp(name(area))"
        @click="move(area, 'up')"
      >
        <AppIcon name="down" class="up" />
      </button>
      <button
        type="button"
        class="button quiet icon"
        data-move="down"
        :disabled="moves(area).down === undefined"
        :aria-label="t.settingsPage.moveDown(name(area))"
        @click="move(area, 'down')"
      >
        <AppIcon name="down" />
      </button>
      <span v-if="isHidden(area)" class="state">{{ t.settingsPage.hiddenArea }}</span>
      <input
        type="checkbox"
        :name="`ribbon-${area}`"
        :checked="!isHidden(area)"
        :aria-label="name(area)"
        @change="setHidden(area, !($event.target as HTMLInputElement).checked)"
      />
    </SettingsRow>
  </div>
</template>
