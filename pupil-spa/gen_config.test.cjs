const assert = require('node:assert/strict')
const { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { afterEach, beforeEach, test } = require('node:test')

let fixtureRoot
let workingDirectory

beforeEach(() => {
  fixtureRoot = mkdtempSync(path.join(tmpdir(), 'mtc-pupil-config-'))
  workingDirectory = path.join(fixtureRoot, 'pupil-spa')
  mkdirSync(workingDirectory)
  copyFileSync(path.join(__dirname, 'gen_config.sh'), path.join(workingDirectory, 'gen_config.sh'))
})

afterEach(() => {
  rmSync(fixtureRoot, { recursive: true })
})

function generateConfig (env = {}) {
  return spawnSync('/bin/sh', ['./gen_config.sh'], {
    cwd: workingDirectory,
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8'
  })
}

function readConfig () {
  return JSON.parse(readFileSync(path.join(workingDirectory, 'config.json'), 'utf8'))
}

const environments = [
  ['https://devauth-as-mtc.azurewebsites.net', 'https://devadmin-as-mtc.azurewebsites.net'],
  ['https://testauth-as-mtc.azurewebsites.net', 'https://testadmin-as-mtc.azurewebsites.net'],
  ['https://pp-auth.multiplication-tables-check.service.gov.uk', 'https://pp-admin.multiplication-tables-check.service.gov.uk'],
  ['https://auth.multiplication-tables-check.service.gov.uk', 'https://admin.multiplication-tables-check.service.gov.uk']
]

for (const [apiBaseUrl, adminBaseUrl] of environments) {
  for (const adminValue of [undefined, '', 'http://localhost:3001', 'http://localhost:3001/']) {
    test(`maps ${apiBaseUrl} with admin URL ${JSON.stringify(adminValue)}`, () => {
      const env = { PUPIL_API_BASE_URL: apiBaseUrl }
      if (adminValue !== undefined) env.ADMIN_BASE_URL = adminValue
      const result = generateConfig(env)
      assert.equal(result.status, 0, result.stderr)
      assert.deepEqual(
        { apiBaseUrl: readConfig().apiBaseUrl, adminBaseUrl: readConfig().adminBaseUrl },
        { apiBaseUrl, adminBaseUrl }
      )
    })
  }

  test(`maps ${apiBaseUrl} with a trailing slash`, () => {
    const result = generateConfig({ PUPIL_API_BASE_URL: `${apiBaseUrl}/` })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(readConfig().adminBaseUrl, adminBaseUrl)
    assert.equal(readConfig().apiBaseUrl, `${apiBaseUrl}/`)
  })
}

test('preserves local development defaults', () => {
  const result = generateConfig()
  assert.equal(result.status, 0, result.stderr)
  assert.equal(readConfig().adminBaseUrl, 'http://localhost:3001')
  assert.equal(readConfig().apiBaseUrl, 'http://localhost:3003')
})

for (const apiBaseUrl of [environments[0][0], environments[3][0], 'https://custom-api.example.org']) {
  test(`preserves an explicit admin URL with ${apiBaseUrl}`, () => {
    const result = generateConfig({
      PUPIL_API_BASE_URL: apiBaseUrl,
      ADMIN_BASE_URL: 'https://custom-admin.example.org'
    })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(readConfig().adminBaseUrl, 'https://custom-admin.example.org')
  })
}

test('rejects unknown API environments instead of generating a localhost admin URL', () => {
  const result = generateConfig({ PUPIL_API_BASE_URL: 'https://unknown-api.example.org' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Cannot determine admin URL/)
  assert.equal(existsSync(path.join(workingDirectory, 'config.json')), false)
})

test('rejects an unresolved pipeline variable rather than publishing it', () => {
  const result = generateConfig({ ADMIN_BASE_URL: '$(Env-AdminUrl)' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /ADMIN_BASE_URL must be an absolute HTTP or HTTPS URL/)
  assert.equal(existsSync(path.join(workingDirectory, 'config.json')), false)
})
