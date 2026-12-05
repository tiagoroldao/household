/**
 * A browser, roughly: fetch against the test server, keeping cookies and
 * sending Adonis's CSRF token, without following redirects. For flows the
 * API client can't follow (OpenID Connect hops between oidc-provider and
 * Adonis).
 */
export const BASE = process.env.APP_URL ?? 'http://localhost:3331'

export class Browser {
  cookies = new Map<string, string>()

  private remember(response: Response) {
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(';')
      const [name, ...rest] = pair.split('=')
      const value = rest.join('=')
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(header) || value === '')
        this.cookies.delete(name)
      else this.cookies.set(name, value)
    }
  }

  async request(path: string, init: RequestInit & { form?: Record<string, string> } = {}) {
    const url = path.startsWith('http') ? path : `${BASE}${path}`
    const headers = new Headers(init.headers)
    headers.set('Cookie', [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '))
    const xsrf = this.cookies.get('XSRF-TOKEN')
    if (xsrf) headers.set('X-XSRF-TOKEN', decodeURIComponent(xsrf))
    let body = init.body
    if (init.form) {
      headers.set('Content-Type', 'application/x-www-form-urlencoded')
      body = new URLSearchParams(init.form)
    }
    const response = await fetch(url, { ...init, headers, body, redirect: 'manual' })
    this.remember(response)
    return response
  }

  /** Follow redirects on this server; stop at one leaving it, and return its URL */
  async follow(path: string, init?: Parameters<Browser['request']>[1]) {
    let response = await this.request(path, init)
    let location: string | null = null
    while ([302, 303].includes(response.status)) {
      location = new URL(response.headers.get('location')!, BASE).href
      if (!location.startsWith(BASE)) return { response, location }
      response = await this.request(location)
    }
    return { response, location }
  }
}

/** The path of the interaction a page was reached through */
export function interactionPath(location: string | null) {
  const match = /\/interaction\/[^/?]+/.exec(location ?? '')
  if (!match) throw new Error(`Not an interaction: ${location}`)
  return match[0]
}
