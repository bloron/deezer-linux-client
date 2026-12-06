import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { loadCloseBehavior, saveCloseBehavior } from '../dist/preferences.js'

test('closing hides by default and the choice survives a restart', () => {
  const userData = mkdtempSync(join(tmpdir(), 'deezer-preferences-'))
  try {
    assert.equal(loadCloseBehavior(userData), 'hide')
    saveCloseBehavior(userData, 'quit')
    assert.equal(loadCloseBehavior(userData), 'quit')
    assert.deepEqual(JSON.parse(readFileSync(join(userData, 'preferences.json'), 'utf8')), {
      closeBehavior: 'quit'
    })
    saveCloseBehavior(userData, 'hide')
    assert.equal(loadCloseBehavior(userData), 'hide')
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})

test('invalid preferences fall back to hiding the window', () => {
  const userData = mkdtempSync(join(tmpdir(), 'deezer-preferences-'))
  try {
    writeFileSync(join(userData, 'preferences.json'), '{"closeBehavior":"invalid"}')
    assert.equal(loadCloseBehavior(userData), 'hide')
  } finally {
    rmSync(userData, { recursive: true, force: true })
  }
})
