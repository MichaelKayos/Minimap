/** Der Kopf eines asar-Archivs für Tests der Paketprüfung: vier Zahlen und das Verzeichnis als JSON, ohne Inhalte. */
export function asarHeader(files: object): Buffer {
  const json = Buffer.from(JSON.stringify({ files }))
  const sizes = Buffer.alloc(16)
  for (const [index, size] of [4, json.length + 8, json.length + 4, json.length].entries())
    sizes.writeUInt32LE(size, index * 4)
  return Buffer.concat([sizes, json])
}

/** Das Verzeichnis eines Archivs mit der Handyseite und den genannten Dateien daneben. */
export const withPhonePage = (assets: object): object => ({
  out: { files: { phone: { files: { 'index.html': {}, assets: { files: assets } } } } }
})
