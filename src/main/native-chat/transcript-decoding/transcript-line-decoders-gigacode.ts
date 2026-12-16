import type {
  NativeChatBlock,
  NativeChatMessage
} from '../../../shared/native-chat/native-chat-types'
import { extractString } from '../../../shared/text/trimmed-string'
import { parseJsonObject } from '../../ai-vault/parsing/session-json-object'
import { arrayValue, asRecord } from '../../ai-vault/parsing/session-record-fields'
import { timestampMs } from '../../ai-vault/parsing/session-record-time'
import { claudeContentBlocks, toolResultOutput } from './transcript-record-blocks'

const ROLES = { user: 'user', assistant: 'assistant', tool_result: 'tool' } as const

/** GigaCode 26.11 stores Gemini-style `parts`. Thoughts stay out: the chat resumes inside
 *  GigaCode's own conversation, which still holds them. */
function gigacodeBlocks(message: unknown): NativeChatBlock[] {
  return arrayValue(asRecord(message)?.parts).flatMap((value): NativeChatBlock[] => {
    const part = asRecord(value)
    if (!part) {
      return []
    }
    if (typeof part.text === 'string') {
      return part.thought === true ? [] : claudeContentBlocks([{ type: 'text', text: part.text }])
    }
    const call = asRecord(part.functionCall)
    if (call) {
      const callId = extractString(call.id)
      return [
        {
          type: 'tool-call',
          name: extractString(call.name) ?? 'tool',
          input: call.args,
          ...(callId ? { callId } : {})
        }
      ]
    }
    const answer = asRecord(part.functionResponse)
    const response = asRecord(answer?.response)
    if (!answer || !response) {
      return []
    }
    const callId = extractString(answer.id)
    const failed = response.output === undefined && response.error !== undefined
    return [
      {
        type: 'tool-result',
        output: toolResultOutput(failed ? response.error : response.output),
        ...(callId ? { callId } : {}),
        ...(failed ? { isError: true } : {})
      }
    ]
  })
}

/** One GigaCode session record as chat history: the person's prompts, the model's replies and its
 *  tool runs. GigaCode's own records (titles, snapshots) and the turns it injects (goals,
 *  notifications) stay out. */
export function decodeGigaCodeTranscriptLine(
  line: string
): { recordId: string; message: NativeChatMessage } | null {
  const record = parseJsonObject(line)
  const id = extractString(record?.uuid)
  const type = record?.type
  if (!record || !id || (type !== 'user' && type !== 'assistant' && type !== 'tool_result')) {
    return null
  }
  if (type === 'user' && record.provenance !== undefined && record.provenance !== 'real_user') {
    return null
  }
  const blocks = gigacodeBlocks(record.message)
  if (blocks.length === 0) {
    return null
  }
  const parsedTime = timestampMs(record.timestamp)
  const model = type === 'assistant' ? extractString(record.model) : null
  return {
    recordId: id,
    message: {
      id,
      role: ROLES[type],
      blocks,
      timestamp: Number.isFinite(parsedTime) ? parsedTime : null,
      source: 'transcript',
      ...(model ? { model } : {})
    }
  }
}
