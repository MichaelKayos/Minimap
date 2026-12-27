import { pullRequests as de } from './de/pull-requests'
import { pullRequests as en } from './en/pull-requests'
import { prChecks as checksDe } from './de/pr-checks'
import { prChecks as checksEn } from './en/pr-checks'
import { prDependencies as depsDe } from './de/pr-dependencies'
import { prDependencies as depsEn } from './en/pr-dependencies'

/** Auch Arbeitsstände, Tickets und der Chat verwenden diese Texte. */
export const pullRequestMessages = {
  de: { pullRequests: de, prChecks: checksDe, prDependencies: depsDe },
  en: { pullRequests: en, prChecks: checksEn, prDependencies: depsEn }
}
