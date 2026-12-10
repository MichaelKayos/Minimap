// Über Vite eingelesen, weil shared keine Node-Module importiert.
const fixtures = import.meta.glob<string>('../../../../fixtures/canvas/*.canvas', {
  query: '?raw',
  import: 'default',
  eager: true
})

export const fixture = (name: string): string => fixtures[`../../../../fixtures/canvas/${name}`] ?? ''
