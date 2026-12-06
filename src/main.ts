import { join } from 'node:path'

import { app, BrowserWindow, session, shell } from 'electron'

import { isInstalledDeb } from './autostart.js'
import { createTray } from './tray.js'

const DEEZER_URL = 'https://www.deezer.com/'
const ALLOWED_HOSTS = new Set(['www.deezer.com', 'deezer.com', 'account.deezer.com'])
let mainWindow: BrowserWindow | null = null
let appTray: Electron.Tray | null = null
let isQuitting = false
let showOnReady = false

function isDeezerPage(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && ALLOWED_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

function openExternalHttps(value: string): void {
  try {
    if (new URL(value).protocol === 'https:') {
      void shell.openExternal(value).catch((error: unknown) => {
        console.error('Impossible d’ouvrir le lien externe :', error)
      })
    }
  } catch {
    // Ignore unsupported URLs rather than passing them to the operating system.
  }
}

function configureNavigation(): void {
  // Keep the real Chromium version while removing Electron-specific product tokens.
  // This only affects browser identification; it does not add unsupported media features.
  const browserUserAgent = session.defaultSession
    .getUserAgent()
    .replace(/\s(?:linux-music-client|Electron)\/[^\s]+/g, '')
  session.defaultSession.setUserAgent(browserUserAgent)

  app.on('web-contents-created', (_event, contents) => {
    const handleNavigation = (event: Electron.Event, url: string): void => {
      if (!isDeezerPage(url)) {
        event.preventDefault()
        openExternalHttps(url)
      }
    }

    contents.on('will-navigate', handleNavigation)
    contents.on('will-redirect', handleNavigation)

    contents.setWindowOpenHandler(({ url }) => {
      if (isDeezerPage(url)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true
            }
          }
        }
      }

      openExternalHttps(url)
      return { action: 'deny' }
    })
  })

  // Electron grants permissions by default when no handler is registered.
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => {
    callback(false)
  })
}

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    show: false,
    title: 'Client musical Linux',
    icon: join(app.getAppPath(), 'assets', 'icon.png'),
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.on('close', (event) => {
    if (!isQuitting && appTray !== null) {
      event.preventDefault()
      window.hide()
    }
  })

  if (process.env.DEEZER_DEBUG === '1') {
    window.webContents.openDevTools({ mode: 'detach' })
  }

  void window.loadURL(DEEZER_URL).catch((error: unknown) => {
    console.error('Impossible de charger Deezer :', error)
  })

  return window
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore()
  }

  mainWindow.show()
  mainWindow.focus()
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showOnReady = true
    showMainWindow()
  })

  void app.whenReady().then(() => {
    const installedDeb = app.isPackaged && process.platform === 'linux' && isInstalledDeb(process.execPath)
    const startHidden = installedDeb && process.argv.includes('--hidden')
    configureNavigation()
    mainWindow = createMainWindow()
    try {
      appTray = createTray(mainWindow, installedDeb)
    } catch (error) {
      console.error('Icône de tray indisponible :', error)
    }

    if (!startHidden || appTray === null || showOnReady) {
      showMainWindow()
    }
    app.on('activate', showMainWindow)
  })
}

app.on('before-quit', () => {
  isQuitting = true
})

app.on('window-all-closed', () => {
  if (appTray === null) {
    app.quit()
  }
})
