// Setzt das kopierte App-CSS zwischen die Marker im Clickdummy (idempotent).
import fs from 'node:fs'
import { scopeCss } from './scope.mjs'
const root = process.argv[2]
const target = process.argv[3]
const src = (p) => `${root}/src/renderer/src/${p}`
const globals = ['styles/tokens.css', 'styles/base.css', 'styles/layout.css', 'styles/buttons.css', 'styles/fields.css', 'styles/forms.css', 'styles/utilities.css', 'styles/components.css', 'styles/pages.css', 'styles/dialogs.css',
  'components/workflow/row-more.css', 'components/workflow/epic-card-list.css', 'components/workflow/ticket-sections.css', 'components/workflow/choice-list.css']
const vue = [
  ['frame/TitleBar.vue', 'v-title-bar'], ['frame/SidePanel.vue', 'v-side-panel'], ['frame/SidebarViews.vue', 'v-sidebar-views'],
  ['ui/ContextMenu.vue', 'v-context-menu'], ['workflow/WorkflowView.vue', 'v-workflow-view'], ['workflow/WorkflowBoard.vue', 'v-workflow-board'],
  ['workflow/BoardHeading.vue', 'v-board-heading'], ['workflow/BoardSummary.vue', 'v-board-summary'], ['workflow/BoardActions.vue', 'v-board-actions'],
  ['workflow/BoardColumns.vue', 'v-board-columns'], ['workflow/BoardCard.vue', 'v-board-card'], ['workflow/BoardTicketNumber.vue', 'v-board-ticket-number'],
  ['workflow/TicketState.vue', 'v-ticket-state'], ['workflow/TicketDetails.vue', 'v-ticket-details'], ['workflow/TicketFields.vue', 'v-ticket-fields'],
  ['workflow/TicketCriteria.vue', 'v-ticket-criteria'], ['workflow/FeatureBacklogHeader.vue', 'v-feature-backlog-header'],
  ['workflow/FeatureFilters.vue', 'v-feature-filters'], ['workflow/BacklogSection.vue', 'v-backlog-section'], ['workflow/FeatureRow.vue', 'v-feature-row'],
  ['workflow/EpicStand.vue', 'v-epic-stand'], ['workflow/EpicCard.vue', 'v-epic-card'], ['workflow/WorkflowDialog.vue', 'v-workflow-dialog'],
  ['workflow/LinkTicketDialog.vue', 'v-link-ticket-dialog'], ['search/SearchDialog.vue', 'v-search-dialog'], ['search/AppSearch.vue', 'v-app-search'],
  ['search/SearchGroupHead.vue', 'v-search-group-head'], ['search/SearchHitRow.vue', 'v-search-hit-row']]
let out = '/* ==== App-CSS: wörtlich kopiert aus src/renderer/src (per Skript eingefügt; ändert sich die App, neu kopieren statt hier anpassen) ====\n'
out += ' * Vue-Komponenten mit <style scoped>: Jeder Selektor bekommt :is(.v-<name>, .v-<name> *) statt [data-v-…] (gleiche Spezifität);\n'
out += ' * die Wurzel der Komponente trägt die Klasse .v-<name>. :deep()/:slotted() aufgelöst, Kommentare dort entfernt. */\n\n'
const strip = (css) => css.replace(/:(deep|slotted)\(((?:[^()]|\([^()]*\))*)\)/g, '$2')
for (const g of globals) out += `/* ---- ${g} ---- */\n${fs.readFileSync(src(g), 'utf8').trim()}\n\n`
for (const [file, scope] of vue) {
  const text = fs.readFileSync(src(`components/${file}`), 'utf8')
  for (const [, attrs, body] of text.matchAll(/<style([^>]*)>([\s\S]*?)<\/style>/g)) {
    const srcAttr = attrs.match(/src="([^"]+)"/)
    const css = srcAttr ? fs.readFileSync(src(`components/${file.replace(/[^/]+$/, '')}${srcAttr[1].replace('./', '')}`), 'utf8') : body
    out += `/* ---- components/${file}${srcAttr ? ` (${srcAttr[1]})` : ''} ---- */\n${scopeCss(strip(css), scope)}\n`
  }
}
out += '/* ==== Ende App-CSS ==== */'
const html = fs.readFileSync(target, 'utf8')
const re = /\/\* ==== App-CSS[\s\S]*?Ende App-CSS ==== \*\//
if (!re.test(html)) throw new Error('Marker fehlt')
fs.writeFileSync(target, html.replace(re, () => out))
console.log('ok', out.length)
