/** Was ein Gerät ohne das Recht für Freigaben nicht erfährt oder nicht wählen kann. */
import type { RemoteOffer, RemoteRow } from '../../../shared/remote'

/** Das Angebot für ein Gerät ohne das Recht für Freigaben: Es kann sie auch nicht im Voraus erteilen. */
export const asking = (offer: RemoteOffer): RemoteOffer => ({
  ...offer,
  providers: offer.providers.map((provider) => ({
    ...provider,
    profiles: provider.profiles.filter((profile) => profile !== 'allow-all')
  }))
})

/** Eine Zeile ohne die offene Anfrage; bei einer Idee steht sie auch als Frage da. */
export function withoutRequest({ asks, idea, ...row }: RemoteRow): RemoteRow {
  if (!idea) return row
  const { question, ...known } = idea
  return { ...row, idea: asks || question === undefined ? known : { ...known, question } }
}
