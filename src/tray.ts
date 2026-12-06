import { execFile } from 'node:child_process'

import { app, BrowserWindow, Menu, nativeImage, Tray } from 'electron'

type PlayerCommand = 'PlayPause' | 'Next' | 'Previous'

const MPRIS_SERVICE = `org.mpris.MediaPlayer2.chromium.instance${process.pid}`
const MPRIS_PATH = '/org/mpris/MediaPlayer2'
const MPRIS_PLAYER = 'org.mpris.MediaPlayer2.Player'

function sendPlayerCommand(command: PlayerCommand): void {
  execFile(
    'busctl',
    ['--user', 'call', MPRIS_SERVICE, MPRIS_PATH, MPRIS_PLAYER, command],
    { timeout: 3000 },
    (error) => {
      if (error) {
        console.error(`Commande MPRIS ${command} indisponible :`, error.message)
      }
    }
  )
}

function createTrayIcon(): Electron.NativeImage {
  const size = 24
  const pixels = Buffer.alloc(size * size * 4)
  const bars = [
    { left: 4, top: 9, right: 7, bottom: 20 },
    { left: 10, top: 4, right: 13, bottom: 20 },
    { left: 16, top: 7, right: 19, bottom: 20 }
  ]

  for (const { left, top, right, bottom } of bars) {
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const offset = (y * size + x) * 4
        // Linux NativeImage bitmaps use BGRA pixel order.
        pixels[offset] = 255
        pixels[offset + 1] = 200
        pixels[offset + 2] = 135
        pixels[offset + 3] = 255
      }
    }
  }

  return nativeImage.createFromBitmap(pixels, { width: size, height: size })
}

export function createTray(
  window: BrowserWindow,
  preferenceItems: Electron.MenuItemConstructorOptions[]
): { tray: Tray; menu: Menu } {
  const tray = new Tray(createTrayIcon())

  tray.setToolTip('Client musical Linux')
  const menu = Menu.buildFromTemplate([
    {
      label: 'Afficher la fenêtre',
      click: () => {
        window.show()
        window.focus()
      }
    },
    { label: 'Masquer la fenêtre', click: () => window.hide() },
    { type: 'separator' },
    { label: 'Lecture / pause', click: () => sendPlayerCommand('PlayPause') },
    { label: 'Morceau suivant', click: () => sendPlayerCommand('Next') },
    { label: 'Morceau précédent', click: () => sendPlayerCommand('Previous') },
    { type: 'separator' },
    { label: 'Préférences', enabled: false },
    ...preferenceItems,
    { type: 'separator' },
    { label: 'Quitter', click: () => app.quit() }
  ])
  tray.setContextMenu(menu)

  tray.on('click', () => {
    if (window.isVisible()) {
      window.hide()
    } else {
      window.show()
      window.focus()
    }
  })

  return { tray, menu }
}
