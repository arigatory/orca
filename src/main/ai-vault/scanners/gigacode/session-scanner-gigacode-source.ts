import { homedir } from 'node:os'
import { join } from 'node:path'
import { resolveHomeDirOverride } from '../../../filesystem/home-path-expansion'
import { gigacodeHomeConfigDir } from '../../../gigacode/gigacode-config-dir'
import type { AiVaultAgentSource } from '../../discovery/session-scanner-agent-sources'
import { sessionRootDirs } from '../../discovery/session-scanner-roots'

// GIGACODE_RUNTIME_DIR moves session data out of the config dir; Qwen's fallbacks stay unread, as for hooks.
function gigacodeProjectsDir(): string {
  const home = homedir()
  return join(
    resolveHomeDirOverride(process.env.GIGACODE_RUNTIME_DIR, home) ??
      gigacodeHomeConfigDir(process.env, home),
    'projects'
  )
}

/** Scans `<runtime dir>/projects/<folder slug>/chats/<session id>.jsonl` (layout read from GigaCode 26.11.141). */
export const GIGACODE_AGENT_SOURCE: AiVaultAgentSource = {
  rootDirs: (options, wslHomeDirs) =>
    sessionRootDirs(options.gigacodeProjectsDir ?? gigacodeProjectsDir(), wslHomeDirs, [
      '.gigacode',
      'projects'
    ]),
  extensions: ['.jsonl'],
  // A project also holds memory, and chats/archive holds the sessions GigaCode itself hides.
  directoryPredicate: (name, depth) => depth === 0 || (depth === 1 && name === 'chats'),
  filePredicate: (filePath) => /[\\/]chats[\\/][^\\/]+$/.test(filePath)
}
