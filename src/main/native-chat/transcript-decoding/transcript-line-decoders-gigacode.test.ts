import { describe, expect, it } from 'vitest'
import { gigacodeProjectFolderName } from '../../gigacode/gigacode-transcript-import'
import { decodeGigaCodeTranscriptLine } from './transcript-line-decoders-gigacode'

// Record shapes from a GigaCode 26.11.141 session file.
const LINES = [
  {
    type: 'user',
    uuid: 'u1',
    provenance: 'real_user',
    timestamp: '2026-12-11T00:25:02.000Z',
    message: { role: 'user', parts: [{ text: 'create b.txt' }] }
  },
  { type: 'system', subtype: 'ui_telemetry', uuid: 's1', provenance: 'system' },
  {
    type: 'assistant',
    uuid: 'a1',
    model: 'GigaCode',
    message: {
      role: 'model',
      parts: [
        { text: 'The user wants a file', thought: true },
        { text: '\n\nWriting it.' },
        { functionCall: { id: 'c1', name: 'write_file', args: { file_path: '/w/b.txt' } } }
      ]
    }
  },
  {
    type: 'tool_result',
    uuid: 'r1',
    message: {
      role: 'user',
      parts: [{ functionResponse: { id: 'c1', name: 'write_file', response: { output: 'ok' } } }]
    }
  },
  {
    type: 'tool_result',
    uuid: 'r2',
    message: {
      role: 'user',
      parts: [{ functionResponse: { id: 'c2', name: 'read_file', response: { error: 'gone' } } }]
    }
  },
  {
    type: 'user',
    uuid: 'g1',
    subtype: 'goal_runtime',
    provenance: 'goal_runtime',
    message: { role: 'user', parts: [{ text: 'keep going' }] }
  }
]

describe('GigaCode transcript records', () => {
  it('keeps prompts, replies and tool runs, and drops thoughts and injected turns', () => {
    const decoded = LINES.map((line) => decodeGigaCodeTranscriptLine(JSON.stringify(line)))
    expect(decoded.map((record) => record?.recordId ?? null)).toEqual([
      'u1',
      null,
      'a1',
      'r1',
      'r2',
      null
    ])
    expect(decoded[0]?.message).toEqual({
      id: 'u1',
      role: 'user',
      blocks: [{ type: 'text', text: 'create b.txt' }],
      timestamp: 1796948702000,
      source: 'transcript'
    })
    expect(decoded[2]?.message).toMatchObject({
      role: 'assistant',
      model: 'GigaCode',
      blocks: [
        { type: 'text', text: 'Writing it.' },
        { type: 'tool-call', name: 'write_file', input: { file_path: '/w/b.txt' }, callId: 'c1' }
      ]
    })
    expect(decoded[3]?.message).toMatchObject({
      role: 'tool',
      blocks: [{ type: 'tool-result', output: 'ok', callId: 'c1' }]
    })
    expect(decoded[4]?.message.blocks).toEqual([
      { type: 'tool-result', output: 'gone', callId: 'c2', isError: true }
    ])
  })

  it('names a folder the way GigaCode does on each platform', () => {
    expect(gigacodeProjectFolderName('/Users/dev/my repo_1', 'darwin')).toBe('-Users-dev-my-repo-1')
    expect(gigacodeProjectFolderName('C:\\Work\\Проект', 'win32')).toBe('c--work-------')
  })
})
