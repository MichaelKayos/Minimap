// Über Vite eingelesen, weil shared keine Node-Module importiert.
const fixtures = import.meta.glob<string>('../../../../src/shared/canvas/fixtures/*.canvas', { query: '?raw', import: 'default', eager: true })

export const fixture = (name: string): string => fixtures[`../../../../src/shared/canvas/fixtures/${name}`] ?? ''
