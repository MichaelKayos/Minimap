// Keine Shell: Der Test liest die unveränderten Argumente und fragt denselben Prozess nach dem Neuladen ab.
const args = Buffer.from(JSON.stringify(process.argv.slice(2))).toString('base64')
let count = 0
process.stdin.setRawMode(true)
process.stdin.setEncoding('utf8')
process.stdin.on('data', (data) => {
  for (const key of data) {
    if (key === '\r') process.stdout.write(`\r\nPTY-${process.pid}-${++count}\r\n`)
  }
})
process.stdout.write(`ARGS-${args}\r\nPTY-${process.pid}-0\r\n`)
