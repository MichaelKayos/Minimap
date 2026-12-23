// Haupt-Teil der Probe (architecture/133): hört auf den Commit und auf Beginn und Ende der Läufe und schreibt je
// Ereignis eine Zeile ins Protokoll, die die Journey liest.
const names = ['git.head-moved', 'workflow.run-started', 'workflow.run-ended']

export default {
  activate({ api }) {
    for (const name of names) {
      api.events.on(name, (event) => api.logger.info(`probe: ${event.name} ${event.id} ${JSON.stringify(event.payload)}`))
    }
    api.logger.info('probe: bereit')
  }
}
