import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const size = 256
const rows = Buffer.alloc((size * 4 + 1) * size)
const bars = [
  { left: 67, top: 108, right: 93, bottom: 190 },
  { left: 115, top: 65, right: 141, bottom: 190 },
  { left: 163, top: 88, right: 189, bottom: 190 }
]

for (let y = 0; y < size; y += 1) {
  for (let x = 0; x < size; x += 1) {
    const offset = y * (size * 4 + 1) + 1 + x * 4
    const cornerX = Math.max(36 - x, 0, x - 219)
    const cornerY = Math.max(36 - y, 0, y - 219)
    const inside = cornerX * cornerX + cornerY * cornerY < 36 * 36
    const bar = bars.some(
      ({ left, top, right, bottom }) => x >= left && x < right && y >= top && y < bottom
    )

    if (inside) {
      rows[offset] = bar ? 135 : 24
      rows[offset + 1] = bar ? 200 : 20
      rows[offset + 2] = bar ? 255 : 37
      rows[offset + 3] = 255
    }
  }
}

function crc32(data) {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const name = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, checksum])
}

const header = Buffer.alloc(13)
header.writeUInt32BE(size, 0)
header.writeUInt32BE(size, 4)
header[8] = 8
header[9] = 6

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(rows)),
  chunk('IEND', Buffer.alloc(0))
])
const output = fileURLToPath(new URL('../assets/icon.png', import.meta.url))
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, png)
