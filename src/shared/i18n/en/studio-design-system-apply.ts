import { countLine } from '../count-line'
import type { designSystemApply as de } from '../de/studio-design-system-apply'

export const designSystemApply: typeof de = {
  label: 'Design system',
  none: 'No design system',
  changed: 'Design system changed',
  choose: 'Choose …',
  apply: 'Apply',
  ignore: 'Ignore',
  ignored: 'Ignored',
  undo: 'Undo',
  applyAll: (n) => `Apply to all (${n})`,
  result: (sent, waiting, skipped, failed) =>
    countLine([
      [sent, 'sent'],
      [waiting, 'waiting'],
      [skipped, 'no session'],
      [failed, 'not sent']
    ]),
  preview: {
    heading: (n) => (n === 1 ? 'Apply' : `Apply (${n})`),
    plan: { send: 'send', enqueue: 'queue', resume: 'resume and send', skip: 'no session' },
    confirm: (n) => (n === 1 ? 'Send request' : `Send ${n} requests`)
  },
  chooseDialog: { title: 'Choose design system', submit: 'Choose', current: 'current' },
  reasons: { changed: 'Prototype changed in the meantime', gone: 'No longer there', other: 'Not saved' }
}
