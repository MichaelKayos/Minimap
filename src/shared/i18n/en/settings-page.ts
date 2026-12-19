import type { SettingsPageMessages } from '../de/settings-page'
import { providerSettings } from './provider-settings'

export const settingsPage: SettingsPageMessages = {
  groups: {
    general: 'General',
    documents: 'Documents',
    providers: providerSettings.title,
    folder: 'This folder',
    extensions: 'Extensions',
    'mcp-server': 'MCP servers'
  },
  ribbonAreas: 'Areas in the bar',
  images: 'External image permissions',
  decisions: { allow: 'Allowed', block: 'Blocked' },
  remove: 'Remove',
  removeHost: (host: string) => `Remove permission for ${host}`,
  noImages: 'No permissions',
  autopilot: 'Autopilot settings',
  contextHints: 'Context alerts',
  contextHint: { 0: 'Subtle (%)', 1: 'Offer handoff (%)', 2: 'Prominent (%)' },
  closeButton: {
    label: 'Close button',
    tray: 'To the tray',
    quit: 'Quit',
    unavailable: 'Not available: this desktop shows no status area. The button quits the app, as with "Quit".'
  }
}
