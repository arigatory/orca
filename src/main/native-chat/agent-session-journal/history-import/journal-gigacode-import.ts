import { sessionIdFromFileName } from '../../../ai-vault/parsing/session-scanner-accumulator'
import { decodeGigaCodeTranscriptLine } from '../../transcript-decoding/transcript-line-decoders-gigacode'
import type { JournalPayloadLimits } from '../item-lifecycle/journal-payload-bounds'
import {
  adoptedTranscriptSourceObserver,
  type AdoptedTranscriptSource
} from './adopted-transcript-source'
import { MAX_LEGACY_IMPORT_RECORD_BYTES } from './journal-legacy-transcript-stream'
import {
  prepareRecordIdTranscriptImport,
  type RecordIdImportResult
} from './journal-record-id-import'

/** A GigaCode session's newest history; every record has a stable `uuid`, so those are the
 *  journal's record ids. An adoption also proves the records name the session and its folder. */
export async function prepareGigaCodeImport(
  sessionId: string,
  options: { filePath?: string; source?: AdoptedTranscriptSource; signal?: AbortSignal },
  limits: JournalPayloadLimits,
  retainedBytes: number
): Promise<RecordIdImportResult> {
  const { filePath, source } = options
  if (!filePath) {
    return { ok: false, error: `No transcript found for gigacode session ${sessionId}` }
  }
  if (sessionIdFromFileName(filePath) !== sessionId) {
    return {
      ok: false,
      error: 'The saved conversation does not match the requested provider identity.'
    }
  }
  const observer = source
    ? adoptedTranscriptSourceObserver({
        agent: 'gigacode',
        filePath,
        source,
        signal: options.signal,
        maxSourceBytes: MAX_LEGACY_IMPORT_RECORD_BYTES
      })
    : null
  return prepareRecordIdTranscriptImport({
    agent: 'gigacode',
    sessionId,
    filePath,
    decode: decodeGigaCodeTranscriptLine,
    ...(observer ? { observe: observer.observe, validate: observer.validate } : {}),
    signal: options.signal,
    limits,
    retainedBytes
  })
}
