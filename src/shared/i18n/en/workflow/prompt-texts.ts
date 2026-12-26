/** Texts: see ../../index.ts. Section `workflow`: tab "Prompt texts" in Settings › Workflow › Templates (cli-aufrufe/25). */
import type { Messages } from '../../de'

export const promptTexts: Messages['workflow']['promptTexts'] = {
  filter: 'Filter prompt texts',
  noMatch: 'No match',
  languages: { de: 'Deutsch', en: 'English' },
  language: 'Language of the text',
  save: 'Save',
  discard: 'Discard',
  reset: 'Reset',
  locked: 'Locked',
  missing: 'missing',
  unknown: 'unknown',
  showDefault: 'Default',
  showNewDefault: 'New default',
  chars: 'characters',
  states: {
    default: 'Default',
    overridden: 'changed',
    'default-changed': 'Default changed',
    fixed: 'locked',
    draft: 'Draft'
  },
  reasons: {
    empty: 'empty',
    'too-large': 'too long',
    'control-character': 'control character',
    'placeholder-missing': 'placeholder missing',
    'placeholder-unknown': 'unknown placeholder',
    'locked-part': 'locked part changed',
    unsaved: 'not saved'
  },
  groups: {
    block: 'Building blocks',
    turn: 'Agent turn',
    inbox: 'Inbox',
    review: 'Independent review',
    delivery: 'Delivery',
    studio: 'Studio',
    main: 'Chat from phone',
    branch: 'Branch of a chat',
    idea: 'Idea from phone',
    assistant: 'Workflow assistant',
    commit: 'Commit suggestion',
    'document-review': 'Document review',
    workflow: 'Workflow task',
    autopilot: 'Autopilots',
    handover: 'Taken over from a session',
    agent: 'Minimap agent',
    mail: 'Mail',
    ollama: 'Ollama',
    'ollama-result': 'Ollama: tool results',
    claude: 'Claude Code'
  }
}
