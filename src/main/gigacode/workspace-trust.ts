import { realpathSync } from 'node:fs'
import { applyEdits, modify, parse, type ParseError } from 'jsonc-parser'
import { isDefinitiveAbsence } from '../../shared/errors/definitive-filesystem-absence'
import { isPlainObject } from '../agent-hooks/installation/configuration/hooks-json-read'
import { writeHooksJson } from '../agent-hooks/installation/configuration/hooks-json-write'
import { readObservedFileSync } from '../filesystem/file-content-observation'
import { gigacodeTrustedFoldersPath } from './gigacode-config-dir'

const TRUST_FOLDER = 'TRUST_FOLDER'

/** text is null when the file does not exist; unreadable or invalid files read as null. */
function readTrustedFolders(
  path: string
): { text: string | null; config: Record<string, unknown> } | null {
  let text: string
  try {
    text = readObservedFileSync(path, 'utf8').replace(/^﻿/, '')
  } catch (error) {
    return isDefinitiveAbsence(error) ? { text: null, config: {} } : null
  }
  const errors: ParseError[] = []
  const config: unknown = parse(text, errors)
  return errors.length === 0 && isPlainObject(config) ? { text, config } : null
}

/**
 * Trust a workspace for GigaCode's opt-in folder trust (`{ "<path>": "TRUST_FOLDER" }`).
 * An existing rule for the path, including DO_NOT_TRUST, is the user's choice and is kept.
 */
export function markGigacodeWorkspaceTrusted(
  workspacePath: string,
  env: Record<string, string | undefined>,
  home: string
): void {
  let canonicalPath = workspacePath
  try {
    canonicalPath = realpathSync.native(workspacePath)
  } catch {
    // Missing paths retain their supplied spelling.
  }
  const path = gigacodeTrustedFoldersPath(env, home)
  const current = readTrustedFolders(path)
  if (!current || Object.hasOwn(current.config, canonicalPath)) {
    return
  }
  const text = current.text ?? '{}'
  const edits = modify(text, [canonicalPath], TRUST_FOLDER, {
    formattingOptions: { insertSpaces: true, tabSize: 2 }
  })
  writeHooksJson(
    path,
    { ...current.config, [canonicalPath]: TRUST_FOLDER },
    { serialized: applyEdits(text, edits), defaultMode: 0o600 }
  )
}
