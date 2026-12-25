// Der Browser eines Handys für Job 18: ein eigener Electron-Prozess mit eigenem Profil, damit die E2E-Suite weiter ohne
// Browser von Playwright auskommt. Er lässt das selbstsignierte Zertifikat genau eines Rechners zu, wie der Nutzer nach
// der Warnung, und zeigt sonst eine gewöhnliche Seite ohne Zugriff auf Node.
const { app, BrowserWindow } = require('electron')

const computer = process.env.MINIMAP_E2E_PHONE_COMPUTER
if (!computer) throw new Error('MINIMAP_E2E_PHONE_COMPUTER fehlt.')
if (process.platform === 'darwin' && process.env.MINIMAP_E2E_BACKGROUND === '1') app.dock?.hide()
// Der Rechner nennt ein Gerät nach seinem Browser; so heißt es auf jedem System gleich.
app.userAgentFallback =
  'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36'
app.on('certificate-error', (event, _contents, url, _error, _certificate, decide) => {
  event.preventDefault()
  decide(new URL(url).origin === computer)
})
void app.whenReady().then(() =>
  new BrowserWindow({
    width: 390,
    height: 844,
    useContentSize: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  }).loadURL('about:blank')
)
