/**
 * Einstieg der Handyseite von Remote Control (remote-control/03): ein eigenes Bündel (vite.config.phone.ts), das der
 * lokale HTTPS-Server ausliefert. Es nutzt Tokens, Texte und Komponenten der App, aber weder Stores noch `api.*`.
 */
import { createApp } from 'vue'
import { currentLanguage, setLanguage } from '../composables/use-i18n'
import { remoteText } from '../../../shared/i18n/remote'
import { connectionKey, createConnection } from './composables/use-connection'
import { invitationIn } from './pairing/invitation'
import { noticeIn } from './notice'
import { createNotifications, notificationsKey } from './composables/use-notifications'
import PhoneApp from './PhoneApp.vue'
import '../styles.css'
import '../sessions/status.css'
import './phone.css'

const { lang, dataset } = document.documentElement
setLanguage(lang === 'en' ? 'en' : 'de')
const connection = createConnection(dataset['scope'] ?? '')
const notifications = createNotifications(() => remoteText(currentLanguage()).notification)
void notifications.register()
// Der Einmalcode steht nur im Hash und bleibt nicht in Adresse und Verlauf stehen. Wartet er noch auf ein Ja, bleibt er
// dort: So nimmt ihn auch der Safari-Knopf der fremden Ansicht mit.
const invitation = invitationIn(location.hash, navigator)
// Wohin eine Meldung führt, liest die Seite selbst (use-notice.ts).
if (!invitation.ask && location.hash && !noticeIn(location.hash)) history.replaceState(null, '', '/')
void connection.start(invitation)
createApp(PhoneApp).provide(connectionKey, connection).provide(notificationsKey, notifications).mount('#app')
