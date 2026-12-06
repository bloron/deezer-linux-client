import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { isAutostartEnabled, isInstalledDeb, setAutostartEnabled } from '../dist/autostart.js'

test('XDG autostart is opt-in and does not overwrite unrelated entries', () => {
  const configHome = mkdtempSync(join(tmpdir(), 'deezer-autostart-'))
  const previous = process.env.XDG_CONFIG_HOME
  process.env.XDG_CONFIG_HOME = configHome
  const entry = join(configHome, 'autostart', 'deezer-linux-client.desktop')

  try {
    assert.equal(isAutostartEnabled(), false)
    setAutostartEnabled(true)
    assert.equal(isAutostartEnabled(), true)
    assert.match(readFileSync(entry, 'utf8'), /Exec=\/usr\/bin\/deezer-linux-client --hidden/)
    const managedEntry = readFileSync(entry, 'utf8')
    setAutostartEnabled(true)
    setAutostartEnabled(false)
    assert.equal(isAutostartEnabled(), false)

    writeFileSync(entry, managedEntry.replace('Name=Linux Music Client', 'Name=Previous client'))
    assert.equal(isAutostartEnabled(), true)
    setAutostartEnabled(false)
    assert.equal(isAutostartEnabled(), false)

    writeFileSync(entry, '[Desktop Entry]\nName=Other application\n')
    assert.throws(() => setAutostartEnabled(true), /Unrecognized existing autostart entry/)
    assert.throws(() => setAutostartEnabled(false), /Unrecognized existing autostart entry/)
    assert.equal(readFileSync(entry, 'utf8'), '[Desktop Entry]\nName=Other application\n')
  } finally {
    if (previous === undefined) delete process.env.XDG_CONFIG_HOME
    else process.env.XDG_CONFIG_HOME = previous
    rmSync(configHome, { recursive: true, force: true })
  }
})

test('development executables are not treated as installed Debian packages', () => {
  assert.equal(isInstalledDeb(process.execPath), false)
})
