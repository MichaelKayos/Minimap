export const manifest = JSON.stringify({
  name: 'Minimap Remote Control',
  short_name: 'Minimap',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#111419',
  theme_color: '#111419',
  icons: [192, 512].map((size) => ({ src: '/icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png' }))
})

/**
 * Der Service Worker, nur für Benachrichtigungen. Er fängt keine Anfragen ab: Lehnt der Browser das eigene Zertifikat
 * ab, scheitert auch `fetch` im Worker, und eine Ersatzseite verdeckte die Warnung, die der Nutzer bestätigen muss.
 */
export const worker = `self.addEventListener('install',()=>self.skipWaiting())
 self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
 self.addEventListener('notificationclick',event=>{event.notification.close();const to=event.notification.data;event.waitUntil(self.clients.matchAll({type:'window'}).then(([open])=>{if(!open)return self.clients.openWindow(to?'/#'+to:'/');if(to)open.postMessage({open:to});return open.focus()}))})`
