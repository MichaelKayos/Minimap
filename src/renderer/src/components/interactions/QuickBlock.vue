<script setup lang="ts">
/**
 * Der Baustein eines Kurztyps im App-Rahmen (agent-driven-interactions/11, Q89): je registriertem Kurztyp
 * (`src/shared/interactions/quick/index.ts`) eine typisierte Komponente. Fehlt einem neuen Kurztyp hier seine
 * Zeile, schlägt die Typprüfung fehl. Über, unter und neben dem Baustein bleibt der Rahmen derselbe: Kopf,
 * Antwortvorschau, Aktionen, Sperre und Rückweg wie bei einer Custom-Seite.
 */
import type { Component } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { QuickTypeName } from '../../../../shared/interactions/quick/index'
import AccessBlock from './AccessBlock.vue'
import AdrBlock from './AdrBlock.vue'
import ApiBlock from './ApiBlock.vue'
import ArchitectureBlock from './ArchitectureBlock.vue'
import BatchBlock from './BatchBlock.vue'
import BudgetBlock from './BudgetBlock.vue'
import ComponentBlock from './ComponentBlock.vue'
import ImpactBlock from './ImpactBlock.vue'
import ComposeBlock from './ComposeBlock.vue'
import DatabaseBlock from './DatabaseBlock.vue'
import GrillingBlock from './GrillingBlock.vue'
import FailureBlock from './FailureBlock.vue'
import MatrixBlock from './MatrixBlock.vue'
import QuickChoice from './QuickChoice.vue'
import QuickStyle from './QuickStyle.vue'
import QuizBlock from './QuizBlock.vue'
import ReportBlock from './ReportBlock.vue'
import ScopeBlock from './ScopeBlock.vue'

defineProps<{ item: FrameItem; block: QuickTypeName; locked?: boolean }>()

const blocks = {
  choice: QuickChoice,
  compose: ComposeBlock,
  budget: BudgetBlock,
  scope: ScopeBlock,
  // Ticket 45: Felder als flacher Compose-Baum (`field-type.ts`), Wörter aus dem Katalog.
  sources: ComposeBlock,
  matrix: MatrixBlock,
  batch: BatchBlock,
  bug: ComposeBlock,
  handoff: ComposeBlock,
  style: QuickStyle,
  architecture: ArchitectureBlock,
  quiz: QuizBlock,
  api: ApiBlock,
  // Ticket 15: Fragerunde, geführt und als Übersicht auf demselben lokalen Entwurf.
  grilling: GrillingBlock,
  // Ticket 30: Befunde, Belege und Prüfungen, nur zum Lesen.
  report: ReportBlock,
  database: DatabaseBlock,
  failure: FailureBlock,
  // Ticket 58: Ausgangspunkt, Abhängigkeiten im C4-Layout und erreichbare Prüfbereiche.
  impact: ImpactBlock,
  // Ticket 57: Rechtevorschläge als Matrix mit Begründung, nur Planung.
  access: AccessBlock,
  // Ticket 53: Varianten mit Nachteil, Begründung und Wiedervorlage, Modellstand und Übernahme in die ADR-Datei.
  adr: AdrBlock,
  // Ticket 60: eine eigene Komponente aus ihrer Definition, Felder als flacher Compose-Baum.
  component: ComponentBlock
} satisfies Record<QuickTypeName, Component>
</script>

<template>
  <component :is="blocks[block]" :item="item" :locked="locked" />
</template>
