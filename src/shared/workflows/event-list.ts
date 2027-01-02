/** Der Ereigniskatalog als Auskunft für einen Agenten (workflows/78): Name, Satz und die Felder, nach denen er filtert. */
import { coreEvents } from '../contract/events'
import { filterFields, type FilterField } from './trigger-events'

/** Die Felder, wie ein Agent sie liest: feste Wörter in `values`, sonst in `valuesFrom`, woher das Projekt sie kennt. */
export const shownFields = (fields: readonly FilterField[]) =>
  fields.map(({ name, words, project }) => ({
    name,
    ...(words && { values: [...words] }),
    ...(project && { valuesFrom: project })
  }))

/** Die Ereignisse, deren Erweiterung läuft, mit den Feldern, nach denen der Dialog filtern lässt. */
export function eventList(accepts: (event: string) => boolean) {
  const events = coreEvents
    .filter(({ name }) => accepts(name))
    .map(({ name, summary }) => ({
      event: name,
      summary,
      fields: shownFields(filterFields(name))
    }))
  return { events }
}
