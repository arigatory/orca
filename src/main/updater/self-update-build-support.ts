import { app } from 'electron'
import type { UpdateStatus } from '../../shared/updater/update-status-types'
import { updaterCodedMessage } from '../../shared/updater/updater-failure-copy'
import { isRestrictedNetworkBuild } from '../network/restricted-network-build'

/** Whether this build updates itself: a restricted-network build never contacts the release feed. */
export function buildSupportsSelfUpdate(): boolean {
  return app.isPackaged && !isRestrictedNetworkBuild()
}

/** What a check the user asked for reports in a build that does not update itself. */
export function selfUpdateUnsupportedStatus(): UpdateStatus {
  // Whoever distributes a packaged build without self-update also updates it.
  return app.isPackaged
    ? { state: 'error', ...updaterCodedMessage('teamUpdatePolicy'), userInitiated: true }
    : { state: 'not-available', userInitiated: true }
}
