/**
 * Setzt und entfernt das Label der Fastlane an einem Pull Request (workflows/87). Zuerst liest es seine Labels: Steht es
 * schon so, etwa weil jemand anderes schneller war, schreibt es nichts. Fehlt das Label im Repository, legt es das zuerst
 * mit Farbe und Beschreibung des Projekts an, sonst bestimmte GitHub beides. Mehr schreibt dieses Modul nicht.
 */
import * as v from 'valibot'
import { FASTLANE_LABEL, isFastlane } from '../../../shared/pr-labels'
import type { FastlaneChange, PrReply } from '../../ports/pull-request-git'
import type { GitHubRequest, RequestReply } from './request'

const labels = v.array(v.object({ name: v.string() }))

/** Ob in dieser Antwort die Fastlane steht; `undefined`, wenn sie keine Liste von Labels ist. */
function marked(reply: { value: unknown }): boolean | undefined {
  const parsed = v.safeParse(labels, reply.value)
  return parsed.success ? isFastlane(parsed.output.map(({ name }) => name)) : undefined
}

const refused = ({ reason }: Extract<RequestReply, { reason: string }>) =>
  ({ reason: reason === 'exists' ? 'unavailable' : reason }) as const

export function createFastlaneWriter(request: GitHubRequest) {
  /** Legt das Label im Repository an, wenn es fehlt. */
  async function define(root: string, { color, description }: FastlaneChange['looks']): Promise<RequestReply> {
    const found = await request({ method: 'GET', path: root + 'labels/' + FASTLANE_LABEL })
    if ('value' in found || found.reason !== 'missing') return found
    const fields = { name: FASTLANE_LABEL, ...(color && { color }), ...(description && { description }) }
    return request({ method: 'POST', path: root + 'labels', fields })
  }

  return async (repository: string, number: number, { on, looks }: FastlaneChange): Promise<PrReply<true>> => {
    const root = 'repos/' + repository + '/'
    const path = root + 'issues/' + number + '/labels'
    const before = await request({ method: 'GET', path: path + '?per_page=100' })
    if ('reason' in before) return refused(before)
    const now = marked(before)
    if (now === undefined) return { reason: 'unavailable' }
    if (now === on) return { value: true }
    if (on) {
      const defined = await define(root, looks)
      // „exists“: Jemand legte es zwischen Lesen und Anlegen an.
      if ('reason' in defined && defined.reason !== 'exists') return refused(defined)
    }
    const written = await request(
      on
        ? { method: 'POST', path, fields: { 'labels[]': FASTLANE_LABEL } }
        : { method: 'DELETE', path: path + '/' + FASTLANE_LABEL }
    )
    if ('value' in written) return marked(written) === on ? { value: true } : { reason: 'unavailable' }
    // Zwischen Lesen und Entfernen war jemand schneller: Weg ist, was gewollt war.
    return !on && written.reason === 'missing' ? { value: true } : refused(written)
  }
}
