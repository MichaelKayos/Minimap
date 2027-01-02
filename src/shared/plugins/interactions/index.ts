/**
 * Die Interaktionsseiten als Kern-Erweiterung (agent-driven-interactions, wie die Inbox in erweiterungen/08): der
 * Bereich `interactions` des Vertrags mit seinen alten Kanälen, ihr Katalog und die Seite `decisions`
 * („Entscheidungen“). Abgeschaltet bekommt kein Lauf die Operationen `interactions.*`, es gibt weder Seite
 * noch Knopf über dem Raster noch Gäste; gespeicherte Fragen bleiben unberührt in den App-Daten. Haupt- und
 * Renderer-Teil stehen in `src/main/ipc/plugins/interactions/` und `src/renderer/src/plugins/interactions/`; ihre
 * übrigen Dateien bleiben, wo sie waren.
 */
import * as v from 'valibot'
import { inGroup } from '../../contract/events/define'
import { defineEvents } from '../../contract/events/define-events'
import { PAGE_RETENTIONS } from '../../interactions/retention'
import { catalogType, definePlugin } from '../define'
import type { interactionsMessages } from './messages'

export const interactionsPlugin = definePlugin({
  id: 'interactions',
  title: (m) => m.interactions.heading,
  // Was sich änderte, ohne Inhalt und ohne Umgebung (kein Fenster erfährt, welche andere Umgebung sich änderte):
  // Jedes Fenster liest seinen Stand selbst neu (architecture/135, statt der Kanäle `*.changed`).
  events: inGroup(
    'pages',
    defineEvents('interactions', {
      changed: { summary: 'Interaction pages of some environment changed; each window reads its own again.' },
      'access-changed': {
        summary:
          'The choice whether runs get the interaction operations of the minimap server changed for some environment.'
      },
      'library-changed': { summary: 'Own templates or components of the interaction pages changed.' },
      'links-changed': { summary: 'A manual link of an interaction page with a feature or ticket changed.' },
      'pins-changed': { summary: 'An interaction page was pinned, made a tool or unpinned.' }
    })
  ),
  capabilities: ['agent-pages', 'agent-questions'],
  catalog: catalogType<typeof interactionsMessages>(),
  // Die Operationen dazu stehen in `./operations.ts` und kommen erst in `./contract.ts` dazu.
  reasonWords: (m) => m.interactionReasons,
  // Die globale Vorgabe der Aktivierung (Q75); eine Umgebung kann sie überschreiben (Ticket 10, Q92).
  // Der Skill `minimap-interactions` (Ticket 14, Q49): ausdrücklich einzuschalten, wirkt ab dem nächsten Lauf.
  settings: {
    interactionsDefault: v.optional(v.boolean(), false),
    interactionsSkill: v.optional(v.boolean(), false),
    // Wie lange Seiten bleiben (remote-control/256).
    interactionsRetention: v.optional(v.picklist(PAGE_RETENTIONS), 'session')
  },
  // Eine kürzere Frist löscht Seiten: Gewählt wird sie nur unter „Entscheidungen“, wo Minimap vorher fragt.
  settingsElsewhere: ['interactionsRetention'],
  settingLabels: (m) => ({
    interactionsDefault: m.interactionAccess.globalDefault,
    interactionsSkill: m.interactionAccess.skill
  }),
  menuCommands: {
    // Die nächste ausstehende Entscheidung (agent-driven-interactions/07, bedienung.md „Bedienung ohne Maus“) unter
    // „Gehe zu“ nach „Nächste Session, die dich braucht“. Strg+Umschalt+K: A, D, E, F, G, J, L, M, N, P, R, S, U, W
    // und Y sind vergeben. In einem Eingabefeld oder während einer Komposition nimmt der Handler sie nicht, im
    // Terminal bleibt sie beim Prozess (`terminalKeeps`).
    'next-decision': {
      title: (m) => m.interactions.nextDecision,
      keys: 'Mod+Shift+K',
      scope: 'app',
      enabled: (state) => state.inEnvironment,
      menu: 'go',
      section: 'view',
      window: true,
      before: 'go-workspace',
      overview: { area: 'go', before: 'git-bar-toggle' },
      icon: 'chat',
      // Im Terminal geht die Taste an den Prozess: Dort täte der Befehl nichts (R2, Pro-Modus).
      terminalKeeps: true
    }
  },
  // Die native View der Gäste will wissen, ob die Seite verdeckt ist.
  pages: { decisions: { hidden: true, title: (m) => m.interactions.heading } }
})
