import assert from 'node:assert/strict'
import { test } from 'node:test'

import { findDeezerLink, parseDeezerLink } from '../dist/deezer-links.js'

test('accepts shared Deezer albums and playlists', () => {
  assert.equal(parseDeezerLink('https://www.deezer.com/fr/album/123?utm_source=share'), 'https://www.deezer.com/fr/album/123?utm_source=share')
  assert.equal(parseDeezerLink('https://deezer.com/playlist/456'), 'https://deezer.com/playlist/456')
  assert.equal(parseDeezerLink('https://link.deezer.com/s/abc123'), 'https://link.deezer.com/s/abc123')
  assert.equal(findDeezerLink(['/opt/Client musical Linux/deezer-linux-client', '--hidden', 'https://www.deezer.com/track/1']), 'https://www.deezer.com/track/1')
})

test('rejects external, deceptive and unsupported links', () => {
  for (const value of [
    'https://notdeezer.com/album/123',
    'https://www.deezer.com.evil.example/album/123',
    'https://www.deezer.com@evil.example/album/123',
    'https://user@www.deezer.com/album/123',
    'http://www.deezer.com/album/123',
    'https://www.deezer.com:8443/album/123',
    'javascript:alert(1)',
    'deezer://album/123',
    '/etc/passwd'
  ]) {
    assert.equal(parseDeezerLink(value), null, value)
  }
  assert.equal(findDeezerLink(['--hidden', 'https://example.com/']), null)
})
