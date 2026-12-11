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

it('adds TRUST_FOLDER under GIGACODE_HOME, keeping comments and every existing rule', async () => {
  const home = makeTempDir('orca-gigacode-trust-home-')
  const workspace = makeTempDir('orca-gigacode-trust-ws-')
  const denied = makeTempDir('orca-gigacode-trust-denied-')
  const gigacodeHome = join(makeTempDir('orca-gigacode-trust-account-'), 'account')
  mkdirSync(gigacodeHome, { recursive: true })
  const path = join(gigacodeHome, 'trustedFolders.json')
  writeFileSync(path, `{\n  // mine\n  "${denied}": "DO_NOT_TRUST"\n}\n`)

  await markGigacodeWorkspaceTrusted(workspace, { GIGACODE_HOME: gigacodeHome }, home)
  await markGigacodeWorkspaceTrusted(denied, { GIGACODE_HOME: gigacodeHome }, home)

  const text = readFileSync(path, 'utf8')
  expect(text).toContain('// mine')
  expect(JSON.parse(text.replace('// mine', ''))).toEqual({
    [denied]: 'DO_NOT_TRUST',
    [realpathSync.native(workspace)]: 'TRUST_FOLDER'
  })
  expect(existsSync(join(home, '.gigacode'))).toBe(false)
})

it('leaves an unparseable trust file untouched', async () => {
  const home = makeTempDir('orca-gigacode-trust-home-')
  const workspace = makeTempDir('orca-gigacode-trust-ws-')
  mkdirSync(join(home, '.gigacode'))
  const path = join(home, '.gigacode', 'trustedFolders.json')
  writeFileSync(path, '{ broken')

  await markGigacodeWorkspaceTrusted(workspace, {}, home)

  expect(readFileSync(path, 'utf8')).toBe('{ broken')
})

it("ignores Qwen's QWEN_HOME so GigaCode trust never lands in a Qwen config", async () => {
  const home = makeTempDir('orca-gigacode-trust-home-')
  const workspace = makeTempDir('orca-gigacode-trust-ws-')
  const qwenHome = makeTempDir('orca-gigacode-trust-qwen-')

  await markGigacodeWorkspaceTrusted(workspace, { QWEN_HOME: qwenHome }, home)

  expect(existsSync(join(qwenHome, 'trustedFolders.json'))).toBe(false)
  expect(JSON.parse(readFileSync(join(home, '.gigacode', 'trustedFolders.json'), 'utf8'))).toEqual({
    [realpathSync.native(workspace)]: 'TRUST_FOLDER'
  })
})
