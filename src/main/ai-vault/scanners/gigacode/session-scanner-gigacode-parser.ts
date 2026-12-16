import { createInterface } from 'node:readline'
import { openTranscriptReadStream } from '../../../native-chat/transcript-filesystem/wsl-transcript-fs-access'
import type { AiVaultSession } from '../../../../shared/ai-vault/contracts/ai-vault-types'
import type {
  FileWithMtime,
  ResumableSessionParseState,
  SessionAccumulator
} from '../../session-scanner-types'
import type { TranscriptMessageSink } from '../../transcripts/session-transcript-consumers'
import {
  accumulatorFoldResumeState,
  createAccumulator,
  sessionIdFromFileName,
  updateLatestLocation,
  updateTimeline
} from '../../parsing/session-scanner-accumulator'
import { addSessionContent } from '../../parsing/session-scanner-messages'
import { arrayValue, asRecord } from '../../parsing/session-record-fields'
import { extractString } from '../../../../shared/text/trimmed-string'
import { ownRetainedString } from '../../../../shared/text/own-retained-string'
import { parseJsonObject } from '../../parsing/session-json-object'
import {
  extractContentText,
  normalizeTitleText
} from '../../parsing/session-scanner-text-normalization'

/** GigaCode 26.11 stores Gemini-style `parts`; these are the block shapes the shared decoder reads. */
function gigacodeContentBlocks(message: unknown): unknown[] {
  return arrayValue(asRecord(message)?.parts).flatMap((value): unknown[] => {
    const part = asRecord(value)
    if (!part) {
      return []
    }
    if (typeof part.text === 'string') {
      // A tool-only reply still carries a blank text part.
      return part.text.trim()
        ? [{ type: part.thought === true ? 'thinking' : 'text', text: part.text }]
        : []
    }
    const call = asRecord(part.functionCall)
    if (call) {
      return [{ type: 'tool_use', name: call.name, input: call.args }]
    }
    const result = asRecord(asRecord(part.functionResponse)?.response)
    return result ? [{ type: 'tool_result', content: result.output ?? result.error }] : []
  })
}

function consumeGigacodeRecordLine(accumulator: SessionAccumulator, line: string): void {
  const record = parseJsonObject(line)
  if (!record) {
    return
  }
  updateLatestLocation(accumulator, record)
  if (record.type === 'system') {
    // Generated and `/rename` titles share this record; GigaCode repeats the current one as the file grows.
    if (record.subtype === 'custom_title') {
      const title = extractString(asRecord(record.systemPayload)?.customTitle)
      accumulator.title = (title && normalizeTitleText(title)) || accumulator.title
    }
    return
  }
  const blocks = gigacodeContentBlocks(record.message)
  if (record.type === 'user') {
    // Goal and notification turns are GigaCode's own injections, not prompts.
    if (record.provenance !== undefined && record.provenance !== 'real_user') {
      return
    }
    updateTimeline(accumulator, record.timestamp)
    if (addSessionContent(accumulator, 'user', blocks, record.timestamp)) {
      accumulator.messageCount++
      accumulator.fallbackTitle ??= extractContentText(blocks)
    }
    return
  }
  if (record.type === 'assistant') {
    updateTimeline(accumulator, record.timestamp)
    if (addSessionContent(accumulator, 'assistant', blocks, record.timestamp)) {
      accumulator.messageCount++
    }
    const model = extractString(record.model)
    if (model && model !== accumulator.model) {
      accumulator.model = ownRetainedString(model)
    }
    const tokens = asRecord(record.usageMetadata)?.totalTokenCount
    accumulator.totalTokens += typeof tokens === 'number' && Number.isFinite(tokens) ? tokens : 0
    return
  }
  // Tool output only feeds transcript readers; a listing never shows it.
  if (record.type === 'tool_result' && accumulator.messages.active) {
    addSessionContent(accumulator, 'tool', blocks, record.timestamp)
  }
}

/** The file name is the id `gigacode --resume` takes; a forked session's records keep the name too. */
export function createGigacodeSessionResumeState(
  file: FileWithMtime,
  messages?: TranscriptMessageSink
): ResumableSessionParseState {
  return accumulatorFoldResumeState(
    createAccumulator({
      agent: 'gigacode',
      file,
      sessionId: sessionIdFromFileName(file.path),
      messages
    }),
    consumeGigacodeRecordLine
  )
}

export async function parseGigacodeSessionFile(
  file: FileWithMtime,
  platform: NodeJS.Platform = process.platform,
  messages?: TranscriptMessageSink
): Promise<AiVaultSession | null> {
  const stream = openTranscriptReadStream(file.path, { encoding: 'utf-8' }, 'scan')
  const lines = createInterface({ input: stream, crlfDelay: Infinity })
  const state = createGigacodeSessionResumeState(file, messages)
  try {
    for await (const line of lines) {
      state.consumeLine(line)
    }
    return await state.finalize(platform)
  } finally {
    lines.close()
    stream.destroy()
  }
}
