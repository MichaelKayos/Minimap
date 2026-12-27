/** Was ein Auswahlfeld nach dem Ereignis nennt. */
export const selectValue = (event: Event): string =>
  event.target instanceof HTMLSelectElement ? event.target.value : ''
