import type { Messages } from '../de'

export const agentAccess: Messages['agentAccess'] = {
  levels: { view: 'View', see: 'See', control: 'Control' },
  doing: {
    view: (name) => `${name} is reading`,
    see: (name) => `${name} is watching`,
    control: (name) => `${name} is in control`
  },
  more: (count) => `+${count}`,
  asking: (name) => `${name} is asking`,
  askingMany: (count) => `${count} requests`,
  request: {
    title: 'Grant access',
    caller: 'Caller',
    folder: 'Folder',
    requested: 'Requested',
    level: 'Level',
    term: 'For',
    grant: 'Grant',
    decline: 'Decline',
    ofCount: (index, count) => `${index} of ${count}`
  },
  suggestion: {
    wants: (name, target) => `${name} wants to open: ${target}`,
    ticket: 'Ticket',
    open: 'Open',
    dismiss: 'Dismiss'
  },
  terms: { '15m': '15 min', '1h': '1 hour', app: 'Until quit' },
  left: (minutes) => (minutes >= 60 ? `${Math.round(minutes / 60)} h left` : `${minutes} min left`),
  untilQuit: 'until quit',
  preGranted: 'granted in advance',
  list: {
    title: 'Access',
    end: 'End',
    endAll: 'End all',
    none: 'No access',
    settings: 'Settings'
  },
  settings: {
    section: 'Access',
    active: 'Active',
    pregrant: 'Granted in advance',
    agents: 'Minimap agents',
    clients: 'Clients',
    off: 'Off',
    none: 'No agents or clients'
  }
}
