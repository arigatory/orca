import { join } from 'node:path'
import type { AcpLaunchSpec } from '../acp/launch/acp-launch-contract'
import { QWEN_CODE_ACP_DIALECT } from '../acp/acp-dialects/qwen-code-dialect'
import { directoryAccountBinding } from '../acp/launch/acp-account-binding'
import { deliverGigaCodeInstructions } from '../acp/launch/acp-instructions'
import { agentSessionSetupFor } from '../../shared/agent-session/lifecycle/launch/agent-session-setup-commands'
import {
  resumeInvocationFromOptions,
  type StructuredAgentSessionHistory
} from '../native-chat/conversation-adoption/structured-agent-cli-conversations'
import { discardGigaCodeListingSession } from './gigacode-listing-session-discard'
import { GIGACODE_TRANSCRIPT_IMPORT } from './gigacode-transcript-import'

// Chats and terminals share GIGACODE_HOME's session store.
const GIGACODE_SESSION_HISTORY: StructuredAgentSessionHistory = {
  rowAgents: ['gigacode'],
  rowSessionId: (link) => link.handle.nativeId,
  parseResumeArgs: (args) =>
    resumeInvocationFromOptions(args, {
      targetless: ['-c', '--continue'],
      markers: ['-r', '--resume']
    })
}

export const GIGACODE_LAUNCH_SPEC: AcpLaunchSpec = {
  agent: 'gigacode',
  command: 'gigacode',
  // `--acp` marks the client as GigaCode's own desktop app or IDE plugin and waits for the sign-in
  // it supplies; this deprecated alias serves ACP on the CLI's own sign-in (checked live on 26.11.141).
  args: () => ['--experimental-acp'],
  env: {},
  // GigaCode 26.11 keeps Qwen's ACP extensions (`_qwencode/*`, `craft/*`, `qwenQuestions`).
  dialect: QWEN_CODE_ACP_DIALECT,
  loginCommand: agentSessionSetupFor('gigacode')?.loginCommand ?? [],
  account: directoryAccountBinding('GIGACODE_HOME', (homePath) => join(homePath, '.gigacode')),
  // Its offline installer puts the launcher in ~/.gigacode/bin; earlier ones used ~/.local/bin.
  installDirectories: ({ homePath }) => [
    join(homePath, '.gigacode', 'bin'),
    join(homePath, '.local', 'bin')
  ],
  // GigaCode enforces its own modes and ships no bypass mode, so its chats offer no Full access.
  permissionModeConfig: { values: { ask: 'default', 'accept-edits': 'auto-edit' } },
  // Only a session lists the account's models. GigaCode cannot delete one over ACP, but a session
  // that never took a prompt is not saved to its history, so the listing only clears its log.
  modelDiscovery: {
    kind: 'session',
    listingNamesConfiguredModel: false,
    inPrivateFolder: true,
    discardSession: discardGigaCodeListingSession
  },
  instructions: deliverGigaCodeInstructions,
  instructionsInWorkspace: true,
  compaction: true,
  compactionInstructions: true,
  transcriptImport: GIGACODE_TRANSCRIPT_IMPORT,
  sessionHistory: GIGACODE_SESSION_HISTORY,
  // No session/delete: a naming task's session would land in the user's GigaCode history.
  keepsEverySession: true
}
