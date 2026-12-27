/** Der Ereigniskatalog als Auskunft für einen Agenten (workflows/78): Name, Satz und die Felder, nach denen er filtert. */
import { coreEvents } from '../contract/events'
import { filterFields } from './trigger-events'

/** Die Ereignisse, deren Erweiterung läuft, mit den Feldern, nach denen der Dialog filtern lässt. */
export function eventList(accepts: (event: string) => boolean) {
  const events = coreEvents
    .filter(({ name }) => accepts(name))
    .map(({ name, summary }) => ({
      event: name,
      summary,
      fields: filterFields(name).map((field) => ({
        name: field.name,
        ...(field.words && { values: [...field.words] }),
        ...(field.project && { valuesFrom: field.project })
      }))
    }))
  return { events }
}
