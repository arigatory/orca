import { describe, expect, it } from 'vitest'
import { createGigacodeSessionResumeState } from './session-scanner-gigacode-parser'

const SESSION_ID = '0ccb795e-3715-4240-8b6f-3f00944f84d7'
const FILE = {
  path: `/home/dev/.gigacode/projects/-repo/chats/${SESSION_ID}.jsonl`,
  mtimeMs: 1_700_000_000_000,
  modifiedAt: '2026-12-10T23:58:00.000Z'
}

// Record shapes as GigaCode 26.11.141 writes them.
function record(type: string, second: number, extra: Record<string, unknown>) {
  return JSON.stringify({
    uuid: `uuid-${second}`,
    parentUuid: null,
    sessionId: SESSION_ID,
    timestamp: `2026-12-10T23:56:${String(second).padStart(2, '0')}.000Z`,
    type,
    cwd: '/repo',
    version: '26.11.141',
    gitBranch: 'main',
    ...extra
  })
}

function parse(lines: string[]) {
  const state = createGigacodeSessionResumeState(FILE)
  for (const line of lines) {
    state.consumeLine(line)
  }
  return state.finalize('linux')
}

const TURN = [
  record('user', 0, {
    provenance: 'real_user',
    message: { role: 'user', parts: [{ text: 'Create b.txt with the text b' }] }
  }),
  record('system', 1, {
    provenance: 'system',
    subtype: 'ui_telemetry',
    systemPayload: { uiEvent: { response_text: 'telemetry copy of the reply' } }
  }),
  record('assistant', 2, {
    provenance: 'assistant_output',
    model: 'GigaCode',
    message: {
      role: 'model',
      parts: [
        { text: 'The user wants a file.', thought: true },
        { text: '\n\n' },
        { functionCall: { id: 'call_1', name: 'write_file', args: { file_path: '/repo/b.txt' } } }
      ]
    },
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, totalTokenCount: 120 }
  }),
  record('tool_result', 3, {
    provenance: 'tool_result',
    message: {
      role: 'user',
      parts: [
        { functionResponse: { id: 'call_1', name: 'write_file', response: { output: 'Wrote' } } }
      ]
    }
  }),
  record('user', 4, {
    provenance: 'goal_runtime',
    subtype: 'goal_runtime',
    message: { role: 'user', parts: [{ text: 'Goal runtime reminder' }] }
  }),
  record('assistant', 5, {
    provenance: 'assistant_output',
    model: 'GigaCode',
    message: {
      role: 'model',
      parts: [{ text: 'File created.', thought: true }, { text: '\n\nCreated b.txt.' }]
    },
    usageMetadata: { totalTokenCount: 130 }
  })
]

describe('GigaCode session parser', () => {
  it('lists only what the user and GigaCode said, under the session name', async () => {
    expect(await parse(TURN)).toMatchObject({
      agent: 'gigacode',
      sessionId: SESSION_ID,
      title: 'Create b.txt with the text b',
      cwd: '/repo',
      branch: 'main',
      model: 'GigaCode',
      createdAt: '2026-12-10T23:56:00.000Z',
      updatedAt: '2026-12-10T23:56:05.000Z',
      messageCount: 2,
      totalTokens: 250,
      previewMessages: [
        { role: 'user', text: 'Create b.txt with the text b' },
        { role: 'assistant', text: 'Created b.txt.' }
      ],
      resumeCommand: `cd '/repo' && gigacode --resume '${SESSION_ID}'`
    })

    const renamed = await parse([
      ...TURN,
      record('system', 6, {
        provenance: 'system',
        subtype: 'custom_title',
        systemPayload: { customTitle: 'Add b.txt', titleSource: 'auto' }
      })
    ])
    expect(renamed?.title).toBe('Add b.txt')
    expect(renamed?.updatedAt).toBe('2026-12-10T23:56:05.000Z')
  })
})
