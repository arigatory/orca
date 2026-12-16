/** True in a build made with ORCA_RESTRICTED_NETWORK=1, for networks that block most of the internet:
 *  Orca then starts no update check or other background request that work in a workspace does not need. */
export function isRestrictedNetworkBuild(): boolean {
  // Only the desktop main bundle gets the define; tests and other bundles read the global.
  return typeof ORCA_RESTRICTED_NETWORK !== 'undefined'
    ? ORCA_RESTRICTED_NETWORK
    : Reflect.get(globalThis, 'ORCA_RESTRICTED_NETWORK') === true
}
