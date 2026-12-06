import { join } from 'node:path'

import { app, BrowserWindow, Menu, MenuItem, session, shell } from 'electron'

import { isInstalledDeb } from './autostart.js'
import { findDeezerLink, parseDeezerLink } from './deezer-links.js'
import { loadCloseBehavior, saveCloseBehavior } from './preferences.js'
import type { CloseBehavior } from './preferences.js'
import { createPreferenceItems, updatePreferenceLabels } from './preferences-menu.js'
import { createTray } from './tray.js'

const DEEZER_URL = 'https://www.deezer.com/'
let mainWindow: BrowserWindow | null = null
let appTray: Electron.Tray | null = null
let trayMenu: Menu | null = null
let applicationMenu: Menu | null = null
let isQuitting = false
let showOnReady = false
let closeBehavior: CloseBehavior = 'hide'
let pendingLink = findDeezerLink(process.argv)

function isDeezerPage(value: string): boolean {
  return parseDeezerLink(value) !== null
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

function createMainWindow(initialUrl: string): BrowserWindow {
  let closeRequested = false
  const window = new BrowserWindow({
    show: false,
    autoHideMenuBar: true,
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
    if (!isQuitting && appTray !== null && closeBehavior === 'hide') {
      event.preventDefault()
      window.hide()
      return
    }
    closeRequested = true
  })
  // Deezer may cancel beforeunload while playing. Honor an explicit request
  // to quit, but keep its unload handler for ordinary page navigation.
  window.webContents.on('will-prevent-unload', (event) => {
    if (closeRequested || isQuitting) {
      event.preventDefault()
    }
  })
  window.on('closed', () => {
    mainWindow = null
    if (!isQuitting && closeBehavior === 'quit') {
      app.quit()
    }
  })

  if (process.env.DEEZER_DEBUG === '1') {
    window.webContents.openDevTools({ mode: 'detach' })
  }

  void window.loadURL(initialUrl).catch((error: unknown) => {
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
  app.on('second-instance', (_event, argv) => {
    const link = findDeezerLink(argv)
    if (link !== null) {
      pendingLink = link
      if (mainWindow && !mainWindow.isDestroyed()) {
        void mainWindow.loadURL(link).catch((error: unknown) => {
          console.error('Impossible d’ouvrir le lien Deezer :', error)
        })
      }
    }
    showOnReady = true
    showMainWindow()
  })

  void app.whenReady().then(() => {
    const installedDeb = app.isPackaged && process.platform === 'linux' && isInstalledDeb(process.execPath)
    const startHidden = installedDeb && process.argv.includes('--hidden')
    const userData = app.getPath('userData')
    closeBehavior = loadCloseBehavior(userData)
    configureNavigation()
    mainWindow = createMainWindow(pendingLink ?? DEEZER_URL)

    const preferenceActions = {
      getCloseBehavior: () => closeBehavior,
      setCloseBehavior: (behavior: CloseBehavior) => {
        saveCloseBehavior(userData, behavior)
        closeBehavior = behavior
      }
    }
    const refreshPreferences = (): void => {
      if (applicationMenu) {
        updatePreferenceLabels(applicationMenu, installedDeb, preferenceActions)
        Menu.setApplicationMenu(applicationMenu)
      }
      if (trayMenu && appTray) {
        updatePreferenceLabels(trayMenu, installedDeb, preferenceActions)
        // Linux requires resetting a tray menu after changing its items.
        appTray.setContextMenu(trayMenu)
      }
    }
    const preferenceItems = createPreferenceItems(installedDeb, preferenceActions, refreshPreferences)
    applicationMenu = Menu.getApplicationMenu() ?? Menu.buildFromTemplate([
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' }
    ])
    applicationMenu.append(new MenuItem({
      label: 'Préférences',
      submenu: Menu.buildFromTemplate(preferenceItems)
    }))
    Menu.setApplicationMenu(applicationMenu)

    try {
      const created = createTray(mainWindow, preferenceItems)
      appTray = created.tray
      trayMenu = created.menu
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
  if (appTray === null || closeBehavior === 'quit') {
    app.quit()
  }
})
