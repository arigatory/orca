import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { markGigacodeWorkspaceTrusted } from './workspace-trust'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

it('adds TRUST_FOLDER under GIGACODE_HOME, keeping comments and every existing rule', () => {
  const home = makeTempDir('orca-gigacode-trust-home-')
  const workspace = makeTempDir('orca-gigacode-trust-ws-')
  const denied = makeTempDir('orca-gigacode-trust-denied-')
  const gigacodeHome = join(makeTempDir('orca-gigacode-trust-account-'), 'account')
  mkdirSync(gigacodeHome, { recursive: true })
  const path = join(gigacodeHome, 'trustedFolders.json')
  writeFileSync(path, `{\n  // mine\n  "${denied}": "DO_NOT_TRUST"\n}\n`)

  markGigacodeWorkspaceTrusted(workspace, { GIGACODE_HOME: gigacodeHome }, home)
  markGigacodeWorkspaceTrusted(denied, { GIGACODE_HOME: gigacodeHome }, home)

  const text = readFileSync(path, 'utf8')
  expect(text).toContain('// mine')
  expect(JSON.parse(text.replace('// mine', ''))).toEqual({
    [denied]: 'DO_NOT_TRUST',
    [realpathSync.native(workspace)]: 'TRUST_FOLDER'
  })
  expect(existsSync(join(home, '.gigacode'))).toBe(false)
})

it('leaves an unparseable trust file untouched', () => {
  const home = makeTempDir('orca-gigacode-trust-home-')
  const workspace = makeTempDir('orca-gigacode-trust-ws-')
  mkdirSync(join(home, '.gigacode'))
  const path = join(home, '.gigacode', 'trustedFolders.json')
  writeFileSync(path, '{ broken')

  markGigacodeWorkspaceTrusted(workspace, {}, home)

  expect(readFileSync(path, 'utf8')).toBe('{ broken')
})
