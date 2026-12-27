/** Nur bekannte Hosts und einfache Projektpfade. Keine Anmeldedaten oder Parameter übernehmen. */
export function branchManager(address: string) {
  const match = /^(?:https:\/\/|ssh:\/\/git@|git@)(github\.com|gitlab\.com|bitbucket\.org)([/:])([a-z0-9._/-]+)$/i.exec(
    address
  )
  if (!match || address.startsWith('git@') !== (match[2] === ':')) return
  const domain = match[1]!.toLowerCase()
  const project = match[3]!.replace(/\/$/, '').replace(/\.git$/, '')
  const parts = project.split('/')
  if (parts.length < 2 || parts.some((part) => !part || part.startsWith('.') || part === '-')) return
  if (domain !== 'gitlab.com' && parts.length !== 2) return
  const host = domain === 'github.com' ? 'GitHub' : domain === 'gitlab.com' ? 'GitLab' : 'Bitbucket'
  return { host, url: 'https://' + domain + '/' + project + '/' + (host === 'GitLab' ? '-/' : '') + 'branches' }
}
