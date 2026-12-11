import { homedir } from 'node:os'
import { ClaudeHookService } from '../claude/hook-service'
import type { ClaudeManagedHookPlan } from '../claude/hooks/claude-managed-hook-events'
import type { ClaudeCompatibleHookSettings } from '../claude/hooks/hook-settings'
import { QWEN_CODE_HOOK_EVENTS } from '../qwen-code/hook-service'
import { gigacodeHomeConfigDir } from './gigacode-config-dir'

// GigaCode 26.11 keeps Qwen's hook enum and settings.json `hooks` shape.
export const GIGACODE_MANAGED_HOOK_PLAN: ClaudeManagedHookPlan = {
  install: QWEN_CODE_HOOK_EVENTS.map((eventName) => ({ eventName, definition: {} })),
  retire: [],
  statusLine: 'leave'
}

export const GIGACODE_HOOK_SETTINGS: ClaudeCompatibleHookSettings = {
  configDirName: '.gigacode',
  scriptBaseName: 'gigacode-hook',
  usesWindowsCompatLauncher: true,
  windowsHookShell: 'powershell',
  defaultConfigDir: () => gigacodeHomeConfigDir(process.env, homedir())
}

export const gigacodeHookService = new ClaudeHookService({
  agent: 'gigacode',
  source: 'gigacode',
  displayName: 'GigaCode',
  settings: GIGACODE_HOOK_SETTINGS,
  hookPlan: GIGACODE_MANAGED_HOOK_PLAN
})
