import { withContract } from '../define'
import { harnessDetails } from '../../contract/harness-details'
import { harnessDetailsPlugin } from './index'
export const harnessDetailsWithContract = withContract(harnessDetailsPlugin, { harnessDetails })
