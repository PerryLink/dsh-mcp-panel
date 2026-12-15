// Version/document single-source check for dsh-mcp-panel.
// Fails when a README's "current version" disagrees with package.json, when the
// marketplace compatibility list omits the two host lines we actually test, or
// when the plugin manifest drops its format version.
// Warnings (not failures) cover a README without a version line, CHANGELOG and
// engines.node drift, and duplicate compatibility entries.
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const version = pkg.version
const failures = []
const warnings = []

// README.md and README-en.md are the published primary editions; the other three
// translations carry the same line when they have one. Any version line that is
// present must agree, so a partial translation cannot drift silently.
const READMES = ['README.md', 'README-en.md', 'README-es.md', 'README-pt.md', 'README-hi.md']
const REQUIRED = new Set(['README.md', 'README-en.md'])
const CURRENT_VERSION = /(?:当前版本|Current version|Versión actual|Versão atual|वर्तमान संस्करण)[^\d`]{0,24}`?\s*v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/iu

for (const file of READMES) {
  if (!fs.existsSync(path.join(root, file))) {
    warnings.push(`${file}: not found, skipped`)
    continue
  }
  const text = fs.readFileSync(path.join(root, file), 'utf8')
  const match = text.match(CURRENT_VERSION)
  if (match === null) {
    warnings.push(`${file}: no "current version" line found`)
  } else if (match[1] !== version) {
    failures.push(`${file}: says ${match[1]}, package.json says ${version}`)
  }
}

if (pkg.dsh?.manifestVersion !== 1) {
  failures.push(`dsh.manifestVersion must be 1, got ${JSON.stringify(pkg.dsh?.manifestVersion)}`)
}

const dshVersions = pkg.dshWorkshop?.compatibility?.dshVersions
if (!Array.isArray(dshVersions)) {
  warnings.push('dshWorkshop.compatibility.dshVersions is missing')
} else {
  for (const required of ['0.2.2-rc.5', '0.2.3-alpha.4', '0.3.0-rc.2']) {
    if (!dshVersions.includes(required)) failures.push(`dshVersions is missing ${required}`)
  }
  if (new Set(dshVersions).size !== dshVersions.length) {
    warnings.push('dshVersions contains duplicates')
  }
}

const dshEngine = pkg.engines?.dsh
if (typeof dshEngine !== 'string' || dshEngine.trim() === '') {
  failures.push('engines.dsh is missing')
} else if (dshEngine.includes('||')) {
  failures.push(`engines.dsh must be a single range, got "${dshEngine}"`)
}

const nodeEngine = pkg.engines?.node
if (nodeEngine !== '^24.22.3 || >=26.13.1') {
  warnings.push(`engines.node is "${nodeEngine ?? '<missing>'}"; host requires "^24.22.3 || >=26.13.1"`)
}

if (fs.existsSync(path.join(root, 'CHANGELOG.md'))) {
  const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')
  if (!changelog.includes(version) && !changelog.includes('[Unreleased]')) {
    warnings.push(`CHANGELOG.md has neither ${version} nor [Unreleased]`)
  }
}

for (const warning of warnings) console.warn(`warn  ${warning}`)
for (const failure of failures) console.error(`FAIL  ${failure}`)
if (failures.length > 0) {
  console.error(`\nversion sync: ${failures.length} failure(s), ${warnings.length} warning(s)`)
  process.exit(1)
}
console.log(`version sync: ok (${version}), ${warnings.length} warning(s)`)
