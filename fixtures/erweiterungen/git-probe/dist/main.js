// Haupt-Teil der Probe (architecture/132): liest beim Start den Stand der aktiven Umgebung über api.git.state und
// schreibt ihn ins Protokoll. Eine Kennung, die ein Pfad ist, nimmt die API nicht an.
const line = (state) =>
  'reason' in state ? `git: ${state.reason}` : `git: ${state.checkout}|${state.branch}|${state.status}|${state.upstream}`

export default {
  async activate({ api }) {
    const active = await api.environment.active()
    if ('reason' in active) return api.logger.info(`git: ${active.reason}`)
    api.logger.info(line(await api.git.state(active.environment)))
    api.logger.info(line(await api.git.state(active.environment, '../ausserhalb')))
  }
}
