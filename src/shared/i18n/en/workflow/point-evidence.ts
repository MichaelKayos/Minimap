export const pointEvidence = {
  add: 'Attach evidence',
  text: 'Text evidence',
  save: 'Save text',
  pick: 'Choose files…',
  drop: 'Drop or paste files',
  download: 'Download',
  point: 'Review point',
  objection: 'Objection',
  target: 'Attach to',
  reason: {
    size: 'File empty or larger than 10 MB',
    count: 'Up to five images per review point',
    invalid: 'Invalid file or reference',
    failed: 'Evidence not saved',
    changed: 'File changed',
    missing: 'File missing'
  },
  remove: (name: string) => 'Remove · ' + name,
  count: (n: number) => (n === 1 ? '1 item of evidence' : n + ' items of evidence')
}
