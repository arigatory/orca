import { join } from 'node:path'
import { resolveHomeDirOverride } from '../filesystem/home-path-expansion'

// GigaCode also falls back to Qwen's QWEN_HOME / QWEN_CODE_TRUSTED_FOLDERS_PATH; Orca does not,
// so GigaCode hooks and trust never land in a Qwen Code config (duplicate events, borrowed trust).

/** GigaCode's global settings dir: GIGACODE_HOME, else ~/.gigacode. */
export function gigacodeHomeConfigDir(
  env: Record<string, string | undefined>,
  home: string
): string {
  return resolveHomeDirOverride(env.GIGACODE_HOME, home) ?? join(home, '.gigacode')
}

/** GigaCode 26.11 getTrustedFoldersPath, minus its Qwen fallback. */
export function gigacodeTrustedFoldersPath(
  env: Record<string, string | undefined>,
  home: string
): string {
  return (
    resolveHomeDirOverride(env.GIGACODE_TRUSTED_FOLDERS_PATH, home) ??
    join(gigacodeHomeConfigDir(env, home), 'trustedFolders.json')
  )
}
