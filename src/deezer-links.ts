const ALLOWED_HOSTS = new Set(['www.deezer.com', 'deezer.com', 'account.deezer.com', 'link.deezer.com'])

export function parseDeezerLink(value: string): string | null {
  try {
    const url = new URL(value)
    if (
      url.protocol !== 'https:' ||
      !ALLOWED_HOSTS.has(url.hostname) ||
      url.username !== '' ||
      url.password !== '' ||
      url.port !== ''
    ) {
      return null
    }
    return url.href
  } catch {
    return null
  }
}

export function findDeezerLink(args: string[]): string | null {
  for (const arg of args) {
    const link = parseDeezerLink(arg)
    if (link !== null) return link
  }
  return null
}
