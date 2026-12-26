/** Was an einer Nachricht hängt, die eine Session beginnt: ob das gewählte Modell sie liest, und wie sie im Auftrag stehen. */
import type { Ref } from 'vue'
import type { RemoteOffer } from '../../../../shared/remote'
import type { StartChoice } from '../start/start-choice'
import { startPlace, useImages } from './use-images'

/** `form`: das Formular, zu dem sie gehören (`use-new-session.ts`). */
export function useStartImages(
  form: string,
  offer: Readonly<Ref<RemoteOffer | undefined>>,
  choice: Readonly<Ref<StartChoice | undefined>>
) {
  const images = useImages(
    () => startPlace(form),
    () => {
      if (!offer.value) return undefined
      const provider = offer.value?.providers.find(({ id }) => id === choice.value?.provider)
      return !!provider?.models.find(({ id }) => id === choice.value?.model)?.images
    }
  )
  const attached = () => ({
    ...(images.list.length && { images: [...images.list] }),
    ...(images.files.length && { files: [...images.files] })
  })
  return { images, attached }
}
