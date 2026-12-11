import { randomUUID } from 'node:crypto'
import { mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { applyEdits, modify, parse, type ParseError } from 'jsonc-parser'
import { isDefinitiveAbsence } from '../../shared/errors/definitive-filesystem-absence'
import { isPlainObject } from '../agent-hooks/installation/configuration/hooks-json-read'
import { renameWithWindowsRetry } from '../filesystem/windows-rename-retry'
import { gigacodeTrustedFoldersPath } from './gigacode-config-dir'

const TRUST_FOLDER = 'TRUST_FOLDER'

/** text is null when the file does not exist; unreadable or invalid files read as null. */
async function readTrustedFolders(
  path: string
): Promise<{ text: string | null; config: Record<string, unknown> } | null> {
  let text: string
  try {
    text = (await readFile(path, 'utf8')).replace(/^﻿/, '')
  } catch (error) {
    return isDefinitiveAbsence(error) ? { text: null, config: {} } : null
  }
  const errors: ParseError[] = []
  const config: unknown = parse(text, errors)
  return errors.length === 0 && isPlainObject(config) ? { text, config } : null
}

async function writeOwnerOnlyAtomically(path: string, contents: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`
  try {
    await writeFile(temporary, contents, { encoding: 'utf8', mode: 0o600 })
    await renameWithWindowsRetry(temporary, path)
  } finally {
    await rm(temporary, { force: true }).catch(() => undefined)
  }
}

/**
 * Trust a workspace for GigaCode's opt-in folder trust (`{ "<path>": "TRUST_FOLDER" }`).
 * An existing rule for the path, including DO_NOT_TRUST, is the user's choice and is kept.
 */
export async function markGigacodeWorkspaceTrusted(
  workspacePath: string,
  env: Record<string, string | undefined>,
  home: string
): Promise<void> {
  // Missing paths retain their supplied spelling.
  const canonicalPath = await realpath(workspacePath).catch(() => workspacePath)
  const path = gigacodeTrustedFoldersPath(env, home)
  const current = await readTrustedFolders(path)
  if (!current || Object.hasOwn(current.config, canonicalPath)) {
    return
  }
  // Edit the original text so user comments and formatting survive.
  const text = current.text ?? '{}'
  const edits = modify(text, [canonicalPath], TRUST_FOLDER, {
    formattingOptions: { insertSpaces: true, tabSize: 2 }
  })
  await writeOwnerOnlyAtomically(path, `${applyEdits(text, edits).trimEnd()}\n`)
}
