// Die Taste, die eine Aufnahme beendet (`record-prompt-screen.mjs`): Strg+] als Steuerzeichen oder, wenn das
// aufgenommene Programm das Kitty-Tastaturprotokoll einschaltet, als CSI 93 ; 5 u, auch mit Ereignistyp.

// oxlint-disable-next-line no-control-regex -- Gesucht sind genau diese Steuerzeichen.
const STOP = /\u001d|\u001b\[93;5(?::\d)?u/u

/** @param {string} data Was das Terminal des Nutzers schickt. */
export const stopsRecording = (data) => STOP.test(data)
