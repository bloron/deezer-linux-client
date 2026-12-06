import { app, BrowserWindow, session, shell } from 'electron'

const DEEZER_URL = 'https://www.deezer.com/'
const ALLOWED_HOSTS = new Set(['www.deezer.com', 'deezer.com', 'account.deezer.com'])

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

function createMainWindow(): void {
  const mainWindow = new BrowserWindow({
    title: 'Client musical Linux',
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

  if (process.env.DEEZER_DEBUG === '1') {
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  }

  void mainWindow.loadURL(DEEZER_URL).catch((error: unknown) => {
    console.error('Impossible de charger Deezer :', error)
  })
}

void app.whenReady().then(() => {
  configureNavigation()
  createMainWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  app.quit()
})
