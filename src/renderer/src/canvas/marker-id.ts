/** Teil der Marker-Kennung, der die Farbe benennt; ohne Farbe `default`. */
export function colorKey(color: string | undefined): string {
  return color ? color.replace(/[^0-9a-z]/gi, '') : 'default'
}

export function markerId(uid: string, arrow: string, color: string | undefined): string {
  return `${uid}-${arrow}-${colorKey(color)}`
}
