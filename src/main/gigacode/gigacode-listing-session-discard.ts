import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { AcpListingSession } from '../acp/discovery/acp-model-discovery-policy'
import { gigacodeProjectFolderName } from './gigacode-transcript-import'

// The id becomes a file name, so only GigaCode's own UUIDs are removed.
const SESSION_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** A session that never took a prompt leaves only its debug log (checked on 26.11.141); its chat
 *  file is removed too, in case a later release saves one at session/new. The process's startup
 *  log stays: GigaCode never reports that id. */
export async function discardGigaCodeListingSession({
  sessionId,
  cwd,
  accountHomePath
}: AcpListingSession): Promise<void> {
  if (!SESSION_ID.test(sessionId) || !cwd || !accountHomePath) {
    return
  }
  const chats = join(accountHomePath, 'projects', gigacodeProjectFolderName(cwd), 'chats')
  await Promise.all(
    [
      join(accountHomePath, 'debug', `${sessionId}.txt`),
      join(chats, `${sessionId}.jsonl`),
      join(chats, `${sessionId}.runtime.json`)
    ].map((path) => rm(path, { force: true }))
  )
}
