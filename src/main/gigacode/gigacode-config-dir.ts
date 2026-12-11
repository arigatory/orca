import { join } from 'node:path'
import { resolveHomeDirOverride } from '../filesystem/home-path-expansion'

/** GigaCode copies GIGACODE_HOME into QWEN_HOME at startup, then reads QWEN_HOME; settings and hooks live here. */
export function gigacodeHomeConfigDir(
  env: Record<string, string | undefined>,
  home: string
): string {
  return (
    resolveHomeDirOverride(env.GIGACODE_HOME, home) ??
    resolveHomeDirOverride(env.QWEN_HOME, home) ??
    join(home, '.gigacode')
  )
}

/** GigaCode 26.11 getTrustedFoldersPath. */
export function gigacodeTrustedFoldersPath(
  env: Record<string, string | undefined>,
  home: string
): string {
  return (
    resolveHomeDirOverride(env.GIGACODE_TRUSTED_FOLDERS_PATH, home) ??
    resolveHomeDirOverride(env.QWEN_CODE_TRUSTED_FOLDERS_PATH, home) ??
    join(gigacodeHomeConfigDir(env, home), 'trustedFolders.json')
  )
}
