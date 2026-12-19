<script setup lang="ts">
/**
 * Der Rahmen des Clickdummys kontakte/01: das echte Fenster der App (`App.vue`) mit der echten Inbox und der echten
 * Seite Einstellungen. Was neu ist, hängt der Rahmen per Teleport hinein, weil `src/` dafür noch keinen Platz hat:
 * den Reiter „Kontakte“ und die Liste in die Inbox (beim Bau ein Eintrag in `inboxTabs`), „Mein Profil“ an das Ende
 * von Einstellungen › Allgemein (beim Bau ein Abschnitt), Absender, Empfänger und offene Zustellung an Menschen in die
 * echten Nachrichten (beim Bau Teil von `InboxMessageRow.vue`). Er hält die erfundenen Kontakte, das Profil und die
 * Zuordnung und schreibt jede Änderung ins Protokoll des Panels.
 */
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useInboxChatOpenStore } from '@src/renderer/src/stores/inbox-chat-open'
import { useClickdummy } from '@clickdummy/kit'
import ContactList from './ContactList.vue'
import ContactCard from './ContactCard.vue'
import ContactEditDialog from './ContactEditDialog.vue'
import ContactFileDialog from './ContactFileDialog.vue'
import SettingsMyProfile from './SettingsMyProfile.vue'
import InboxContactByline from './InboxContactByline.vue'
import InboxContactDeliveries from './InboxContactDeliveries.vue'
import { agentProfiles, inboxSnapshot, threadId } from './daten'
import {
  contactFromProfile,
  contactIdOfPath,
  contactPath,
  findSelf,
  problemOf,
  type Contact,
  type ContactEntry,
  type MyProfile
} from './kontakte'
import { useContactWords } from './texte'
import { contactsFor, scenes, type Scene } from './zustaende'

const { state, isOn, load, record } = useClickdummy()
const actions = useSidebarActions()
const dialogs = useDialogsStore()
const chatOpen = useInboxChatOpenStore()
const words = useContactWords()

const entries = ref<ContactEntry[]>(contactsFor(isOn, load))
const profile = ref<MyProfile>(scenes['liste']!.profile)
const self = ref<string | null>(null)
const contactsTab = ref(false)
const query = ref('')
const card = ref<string>()
const edit = ref<string>()
const preview = ref<'create' | 'update'>()
const profiles = agentProfiles

const find = (id: string | undefined) => entries.value.find((entry) => entry.contact.id === id)
const profileIds = computed(() => new Set(profiles.map(({ id }) => id)))
const cardEntry = computed(() => find(card.value))
const connected = computed<Contact[]>(() => {
  const contact = cardEntry.value?.contact
  if (!contact?.agent || cardEntry.value?.fault) return []
  const others = entries.value.filter((entry) => !entry.fault && entry.contact.id !== contact.id).map((e) => e.contact)
  // Eine Person nennt ihren Agenten schon unter „Agent“; nur der Agentenkontakt zeigt, wer mit ihm verbunden ist.
  return contact.kind === 'agent'
    ? others.filter((other) => other.kind === 'person' && other.agent === contact.agent)
    : []
})
const mine = computed(() => find(self.value ?? undefined)?.contact)
const previewContact = computed(() => contactFromProfile(profile.value, preview.value === 'update' ? mine.value : undefined))

/* Die Ziele der Teleports folgen dem DOM: Die Seiten hängen beim Wechsel aus und ein. */
const nav = shallowRef<HTMLElement | null>(null)
const inbox = shallowRef<HTMLElement | null>(null)
const settings = shallowRef<HTMLElement | null>(null)
const messages = shallowRef<{ id: string; head: HTMLElement; article: HTMLElement }[]>([])
function scan(): void {
  inbox.value = document.querySelector<HTMLElement>('.inbox')
  nav.value = inbox.value?.querySelector<HTMLElement>('.top nav') ?? null
  // Erst wenn Allgemein geladen ist: „Mein Profil“ steht am Ende des Abschnitts.
  const general = document.querySelector<HTMLElement>('.settings-page[data-section="general"] .settings-page-inner')
  settings.value = general?.querySelector('[data-setting="auto-save"]') ? general : null
  const found = [...document.querySelectorAll<HTMLElement>('article[data-inbox-message]')].flatMap((article) => {
    const head = article.querySelector<HTMLElement>(':scope > .message-head')
    return head?.querySelector(':scope > .who') ? [{ id: article.dataset['inboxMessage']!, head, article }] : []
  })
  const same =
    found.length === messages.value.length && found.every((one, i) => one.article === messages.value[i]?.article)
  if (!same) messages.value = found
}
const observer = new MutationObserver(scan)
observer.observe(document.body, { childList: true, subtree: true })
onBeforeUnmount(() => observer.disconnect())

watch([inbox, contactsTab], ([element, on]) => element?.toggleAttribute('data-contacts', on), { immediate: true })

const snapshot = computed(() => inboxSnapshot(entries.value))
const messageOf = (id: string) => snapshot.value.threads[0]?.messages.find((message) => message.id === id)

async function until(test: () => unknown): Promise<void> {
  for (let tries = 0; tries < 200 && !test(); tries++) await new Promise((resolve) => setTimeout(resolve, 25))
}

async function show(scene: Scene): Promise<void> {
  await until(() => document.querySelector('.environment'))
  if (scene.page === 'settings') {
    contactsTab.value = false
    await actions.settings('general')
    await until(() => settings.value)
    await nextTick()
    document.querySelector('[data-setting="my-profile"]')?.scrollIntoView({ block: 'start' })
    return
  }
  if (scene.page === 'chat') {
    contactsTab.value = false
    await chatOpen.openChat(threadId)
    return
  }
  await actions.openPage('inbox')
  await until(() => nav.value)
  contactsTab.value = true
}

watch(
  state,
  async (name) => {
    const scene = scenes[name] ?? scenes['liste']!
    card.value = edit.value = preview.value = undefined
    while (dialogs.question) dialogs.answer(false)
    // Jeder Zustand beginnt mit denselben Kontakten, damit ein Hash-Link immer dasselbe zeigt.
    entries.value = contactsFor(isOn, load)
    profile.value = scene.profile
    self.value = isOn('ohne-ich') || isOn('leer') ? null : scene.self
    query.value = scene.query ?? ''
    await show(scene)
    card.value = scene.card
    edit.value = scene.edit
    preview.value = scene.preview
    if (scene.remove) void remove(scene.remove)
  },
  { immediate: true }
)

/* Ein Klick auf einen echten Reiter verlässt die Kontakte. */
function leaveTab(event: MouseEvent): void {
  const tab = (event.target as Element | null)?.closest('.inbox .top nav .inbox-tab')
  if (tab && !tab.classList.contains('contacts-tab')) contactsTab.value = false
}
document.addEventListener('click', leaveTab, { capture: true })
onBeforeUnmount(() => document.removeEventListener('click', leaveTab, { capture: true }))

/* Eine Erwähnung ist ein Verweis auf die Kontaktdatei; sie öffnet die Karte statt der Datei (V6). */
function mention(event: MouseEvent): void {
  const link = (event.target as Element | null)?.closest('.message-body a[title]')
  const id = contactIdOfPath(link?.getAttribute('title') ?? '')
  if (!id || !find(id)) return
  event.preventDefault()
  event.stopPropagation()
  card.value = id
}
document.addEventListener('click', mention, { capture: true })
onBeforeUnmount(() => document.removeEventListener('click', mention, { capture: true }))

function save(contact: Contact): void {
  const known = find(contact.id)
  entries.value = known
    ? entries.value.map((entry) => (entry.contact.id === contact.id ? { contact } : entry))
    : [...entries.value, { contact }]
  record({ channel: known ? 'contacts.update' : 'contacts.create', payload: { path: contactPath(contact.id), contact } })
  edit.value = undefined
  card.value = contact.id
}

async function remove(id: string): Promise<void> {
  const contact = find(id)?.contact
  if (!contact) return
  const yes = await dialogs.confirm({
    title: words.value.remove.title(contact.name),
    body: words.value.remove.body,
    action: words.value.remove.action,
    destructive: true,
    name: 'contact-delete'
  })
  if (!yes) return
  entries.value = entries.value.filter((entry) => entry.contact.id !== id)
  record({ channel: 'contacts.delete', payload: { path: contactPath(id) } })
  card.value = undefined
  if (self.value === id) self.value = null
}

function writeSelf(): void {
  const contact = previewContact.value
  const update = preview.value === 'update'
  entries.value = update
    ? entries.value.map((entry) => (entry.contact.id === contact.id ? { contact } : entry))
    : [...entries.value, { contact }]
  record({ channel: update ? 'contacts.update' : 'contacts.create', payload: { path: contactPath(contact.id), contact } })
  mapSelf(contact.id)
  preview.value = undefined
}

function mapSelf(id: string): void {
  self.value = id
  record({ channel: 'contacts.set-self', payload: { contact: id } })
}

/* Aus der Karte: das echte Agentenprofil im Reiter Agenten. */
async function openAgent(id: string): Promise<void> {
  const name = profiles.find((one) => one.id === id)?.name ?? id
  card.value = undefined
  contactsTab.value = false
  document.querySelector<HTMLButtonElement>('[data-inbox-tab="agents"]')?.click()
  await until(() => document.querySelector('.agent-directory'))
  const rows = document.querySelectorAll<HTMLButtonElement>('.agent-directory tbody td:first-child button')
  ;[...rows].find((button) => button.textContent?.includes(name))?.click()
}

/* Aus der Karte: die echte neue Unterhaltung; den Empfänger vorzubelegen ist Teil von Ticket 07. */
async function write(address: string): Promise<void> {
  card.value = undefined
  record({ channel: 'inbox.new-chat (Empfänger vorbelegt)', payload: { to: [address] } })
  if (!inbox.value) await actions.openPage('inbox')
  contactsTab.value = false
  document.querySelector<HTMLButtonElement>('[data-inbox-tab="messages"]')?.click()
  await until(() => document.querySelector('[data-inbox-create]'))
  document.querySelector<HTMLButtonElement>('[data-inbox-create]')?.click()
}

function openProfileContact(id: string): void {
  card.value = id
}
</script>

<template>
  <App />
  <Teleport v-if="nav" :to="nav">
    <button
      class="inbox-tab contacts-tab"
      type="button"
      :aria-current="contactsTab ? 'page' : undefined"
      @click="contactsTab = true"
    >
      {{ words.tab }}
    </button>
  </Teleport>
  <Teleport v-if="inbox && contactsTab" :to="inbox">
    <ContactList
      :key="state + query + entries.length"
      :entries="entries"
      :profiles="profiles"
      :self="self"
      :initial-query="query"
      :match="findSelf(profile, entries)"
      @is-me="mapSelf"
      @open="card = $event"
      @create="edit = 'new'"
      @add-me="preview = 'create'"
    />
  </Teleport>
  <Teleport v-if="settings" :to="settings">
    <SettingsMyProfile
      v-model="profile"
      :entries="entries"
      :self="self"
      @add-me="preview = 'create'"
      @is-me="mapSelf"
      @update="preview = 'update'"
      @open="openProfileContact"
    />
  </Teleport>
  <template v-for="one in messages" :key="one.id">
    <template v-if="messageOf(one.id)">
      <Teleport :to="one.head">
        <InboxContactByline
          :message="messageOf(one.id)!"
          :entries="entries"
          :profiles="profiles"
          :self="self"
          @open="card = $event"
        />
      </Teleport>
      <Teleport :to="one.article">
        <InboxContactDeliveries :message="messageOf(one.id)!" :entries="entries" :self="self" @open="card = $event" />
      </Teleport>
    </template>
  </template>

  <ContactCard
    v-if="cardEntry"
    :key="cardEntry.contact.id"
    :entry="cardEntry"
    :problem="problemOf(cardEntry, entries, profileIds)"
    :profiles="profiles"
    :self="self"
    :connected="connected"
    @close="card = undefined"
    @open="card = $event"
    @edit="edit = card"
    @open-file="record({ channel: 'files.open', payload: { path: contactPath(cardEntry.contact.id) } })"
    @remove="remove(cardEntry.contact.id)"
    @open-agent="openAgent"
    @write="write"
  />
  <ContactEditDialog
    v-if="edit"
    :contact="edit === 'new' ? undefined : find(edit)?.contact"
    :entries="entries"
    :profiles="profiles"
    @close="edit = undefined"
    @save="save"
  />
  <ContactFileDialog
    v-if="preview"
    :contact="previewContact"
    :mode="preview"
    @close="preview = undefined"
    @confirm="writeSelf"
  />
</template>

<style>
/* Der Reiter „Kontakte“ steht neben den echten; beim Bau ist er ein Eintrag in `inboxTabs` (wie InboxToolbar.vue). */
.contacts-tab {
  font: inherit;
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--muted);
  padding: 10px 0;
  cursor: pointer;
  outline-offset: -2px;
}

.contacts-tab[aria-current],
.contacts-tab:hover {
  color: var(--text);
}

.contacts-tab[aria-current] {
  border-bottom-color: var(--accent);
}

/* „Einstellungen“ bleibt der letzte Reiter. */
.inbox .top nav [data-inbox-tab='settings'] {
  order: 1;
}

/* Steht der Reiter Kontakte vorn, ist kein echter Reiter mehr der aktuelle und sein Inhalt weicht. */
.inbox[data-contacts] nav .inbox-tab[aria-current]:not(.contacts-tab) {
  color: var(--muted);
  border-bottom-color: transparent;
}

.inbox[data-contacts] > :is(.inbox-body, .empty, .agent-directory, .jobs, .overview, .role-notice),
.inbox[data-contacts] [data-inbox-create] {
  display: none;
}

/* In den Nachrichten ersetzt die Kopfzeile mit Kontakten die bisherige. */
.message-head:has(> .contact-byline) > :is(.who, .role, .kind, .to) {
  display: none;
}
</style>
