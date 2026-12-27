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

// Keine privaten Inhalte oder Zugangsdaten im Cache. Ohne Verbindung nur die Offline-Meldung.
export function worker(message: string) {
  return `self.addEventListener('install',()=>self.skipWaiting())
 self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
 self.addEventListener('fetch',event=>{
 if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>new Response(${JSON.stringify(message)},{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})))
 })`
}
