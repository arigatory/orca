import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { resolveHomeDirOverride } from '../filesystem/home-path-expansion'
import { directoryTranscriptImport } from '../native-chat/conversation-adoption/structured-agent-cli-conversations'
import { isTranscriptFile } from '../native-chat/transcript-discovery/transcript-file-presence'
import { gigacodeHomeConfigDir } from './gigacode-config-dir'

const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,127}$/

/** GigaCode 26.11 `sanitizeCwd`: the folder under `projects` that holds a cwd's sessions. */
export function gigacodeProjectFolderName(cwd: string, platform = process.platform): string {
  return (platform === 'win32' ? cwd.toLowerCase() : cwd).replace(/[^a-zA-Z0-9]/g, '-')
}

/** GigaCode saves `projects/<cwd folder>/chats/<session id>.jsonl`; chats and terminals share it. */
export const GIGACODE_TRANSCRIPT_IMPORT = directoryTranscriptImport({
  // GIGACODE_RUNTIME_DIR moves session data out of the account's config dir.
  conversationStore: ({ accountHomePath, launchEnv }) =>
    join(
      resolveHomeDirOverride(launchEnv.GIGACODE_RUNTIME_DIR, homedir()) ?? accountHomePath,
      'projects'
    ),
  // The chat's own home, then the one Session History lists GigaCode's conversations from.
  accountHomeCandidates: ({ selectedAccountHomePath }) => [
    ...new Set([selectedAccountHomePath, gigacodeHomeConfigDir(process.env, homedir())])
  ],
  // The workspace's own folder is probed first; a session started in another folder (a linked
  // workspace, a subfolder) is still found by name. `chats/archive` is never read.
  findTranscript: async ({ providerSessionId, store, workspaceCwd }) => {
    if (!SESSION_ID.test(providerSessionId)) {
      return null
    }
    const file = join('chats', `${providerSessionId}.jsonl`)
    const own = workspaceCwd ? gigacodeProjectFolderName(workspaceCwd) : ''
    // A shortcut only: an unusable name (too long for the file system) falls back to the scan.
    if (own && (await isTranscriptFile(join(store, own, file)).catch(() => false))) {
      return join(store, own, file)
    }
    let folders
    try {
      folders = await readdir(store, { withFileTypes: true })
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return null
      }
      throw error
    }
    for (const folder of folders) {
      const path = join(store, folder.name, file)
      if (folder.isDirectory() && folder.name !== own && (await isTranscriptFile(path))) {
        return path
      }
    }
    return null
  }
})
