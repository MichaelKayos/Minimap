import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { AccountState, AccountView } from '../../../shared/accounts/account'
import type { LoginAction, LoginMethod, LoginOptions } from '../../../shared/accounts/login'
import { loginProblem, type LoginOutcome } from '../settings/accounts'
import { useMessages } from './use-i18n'

/**
 * Der Ablauf des An- oder Abmeldens, gleich in Kontenliste und Startdialog (mehrere-konten/07, 08; Q17, D14): Bietet
 * die CLI mehrere Arten an, wählt der Nutzer zuerst (`choosing`), dann läuft der Befehl im Terminal. Scheitert er,
 * bleibt es mit dem Grund stehen; startete keiner, gibt es keins. Bei Wahl und Fehler geht der Fokus an den Knopf mit
 * `ref="close"`. `done` kommt nur, wenn das Konto nach dem Anmelden nicht mehr abgemeldet ist.
 */
export function useAccountLogin(
  { account, action }: { account: AccountView; action: LoginAction },
  done: (state: AccountState | undefined) => void
) {
  const t = useMessages()
  const methods = ref<readonly LoginMethod[]>()
  const method = ref<LoginMethod>()
  const outcome = ref<LoginOutcome>()
  const close = useTemplateRef<HTMLButtonElement>('close')
  const refused = computed(() => !!outcome.value && 'reason' in outcome.value)
  const choosing = computed(() => action === 'sign-in' && !method.value && (methods.value?.length ?? 0) > 1)
  const terminal = computed(() => !!methods.value && !choosing.value && !refused.value)
  const problem = computed(() => outcome.value && loginProblem(t.value.accounts, account.name, action, outcome.value))

  async function focusClose(): Promise<void> {
    await nextTick()
    close.value?.focus()
  }

  /** Beginnt mit dem, was die CLI anbietet, oder nennt, warum es nicht geht. */
  function begin(options: LoginOptions | Extract<LoginOutcome, { reason: unknown }>): void {
    if ('reason' in options) return ended(options)
    if (action === 'sign-in' && !options.methods.length) return ended({ reason: 'not-offered' })
    methods.value = options.methods
    if (options.methods.length === 1) method.value = options.methods[0]
    if (choosing.value) void focusClose()
  }

  function ended(result: LoginOutcome): void {
    const still = action === 'sign-in' && 'done' in result && result.state?.kind === 'signed-out'
    if ('done' in result && result.done && !still) return done(result.state)
    outcome.value = result
    void focusClose()
  }

  return { methods, method, choosing, terminal, problem, begin, ended }
}
