/** Global config folders of agents that read Claude-compatible `hooks` in settings.json. */
export type ClaudeCompatibleConfigDirName =
  | '.claude'
  | '.openclaude'
  | '.qoder'
  | '.qoder-cn'
  | '.qwen'
  | '.gigacode'
  | '.codebuddy'

export type ClaudeCompatibleHookScriptBaseName =
  | 'claude-hook'
  | 'openclaude-hook'
  | 'qoder-hook'
  | 'qoder-cn-hook'
  | 'qwen-code-hook'
  | 'gigacode-hook'
  | 'codebuddy-hook'
