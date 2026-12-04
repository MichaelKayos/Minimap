// E2E-Einstieg der zweiten Stufe (Ticket 18): derselbe Zusammenbau wie in
// src/main/index.ts, mit den echten Bausteinen. Ersetzt ist nur `claude` selbst,
// durch das nachgebaute in tests/fake-claude, das im PATH liegt.
// Das Profil muss vor app.whenReady() gesetzt sein.
import './profile'
import { compose } from '../../src/main/app/compose'
import { hostParts } from '../../src/main/app/host-parts'

compose(hostParts())
