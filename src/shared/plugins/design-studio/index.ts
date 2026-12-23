/**
 * Das Design-Studio als Kern-Erweiterung (erweiterungen/36), standardmäßig an und abschaltbar (`pluginSwitches`,
 * erweiterungen/37): Prototypen und ihre Quellen, Notizen, Übergaben, Designsysteme, der Prüftab und der
 * Werkzeugsatz „studio“ für Sessions (Fähigkeit `session-tools`, nur Kern, Entscheidung 4).
 *
 * Die Namen bleiben (Entscheidung 1, `docs/breaking-changes.md`): die Bereiche `studio.*`, `studio-notes.*`,
 * `studio-handoffs.*`, `studio-check.*` und `studio-design-systems.*`, der Katalog `studio`, die Dateien unter
 * `APP_FILES` und die Art `--minimap-mcp-server=studio`. Die Gäste der Chat-Vorschau und der Bereich `browser.*`
 * bleiben Kern (erweiterungen/30).
 */
import { studio as de } from '../../i18n/de/studio'
import { studio as en } from '../../i18n/en/studio'
import { studioDev as devDe } from '../../i18n/de/studio-dev'
import { studioDev as devEn } from '../../i18n/en/studio-dev'
import { definePlugin } from '../define'

export const designStudioPlugin = definePlugin({
  id: 'design-studio',
  title: (m) => m.studio.title,
  messages: { de: { studio: de, studioDev: devDe }, en: { studio: en, studioDev: devEn } },
  settings: {},
  menuCommands: {},
  uiCommands: {
    // Esc im Studio, aus der App oder als Ereignis `escape` aus dem Gast (design-studio/09); zuletzt unter „Ansicht“.
    'studio-escape': {
      title: (m) => m.studio.leaveMode,
      keys: 'Esc',
      scope: 'studio',
      overview: { area: 'view', where: (m) => m.studio.area }
    }
  },
  // Die Seite des Studios (design-studio/09): eine native View, die wissen will, ob sie verdeckt ist.
  pages: { studio: { hidden: true } },
  // Das Studio meldet nichts, was andere ohne Frage wissen wollen.
  events: [],
  // Die Prüfspalte fragt den Prüftab über `visual-check` (Entscheidung 3).
  capabilities: ['session-tools', 'visual-check'],
  // Im Ribbon vor der Projektkarte; die Id ist gemerkt (`sidebarTabs`):
  // nie umbenennen. „Gehe zu“ zeigt Seite und Liste; das „+“ öffnet das Menü der Liste (`StudioPanel.vue`).
  ribbonAreas: {
    studio: {
      title: (m) => m.studio.area,
      icon: 'studio',
      before: 'projectMap',
      searchIcon: 'code',
      overview: true,
      page: 'studio',
      focus: true,
      add: { title: (m) => m.studio.add }
    }
  }
})
