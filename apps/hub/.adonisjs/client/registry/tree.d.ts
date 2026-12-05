/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  health: typeof routes['health']
  discovery: typeof routes['discovery']
  api: {
    introspect: typeof routes['api.introspect']
    people: typeof routes['api.people']
    links: typeof routes['api.links']
  }
  links: {
    open: typeof routes['links.open']
  }
  session: {
    create: typeof routes['session.create']
    store: typeof routes['session.store']
    destroy: typeof routes['session.destroy']
  }
  invites: {
    show: typeof routes['invites.show']
    accept: typeof routes['invites.accept']
    store: typeof routes['invites.store']
    destroy: typeof routes['invites.destroy']
  }
  interaction: {
    show: typeof routes['interaction.show']
    login: typeof routes['interaction.login']
    consent: typeof routes['interaction.consent']
    abort: typeof routes['interaction.abort']
  }
  home: typeof routes['home']
  people: {
    index: typeof routes['people.index']
    store: typeof routes['people.store']
  }
  access: {
    index: typeof routes['access.index']
    tokens: {
      store: typeof routes['access.tokens.store']
      destroy: typeof routes['access.tokens.destroy']
    }
    connections: {
      destroy: typeof routes['access.connections.destroy']
    }
  }
  clients: {
    redirect: typeof routes['clients.redirect'] & {
      allow: typeof routes['clients.redirect.allow']
    }
    index: typeof routes['clients.index']
    store: typeof routes['clients.store']
    update: typeof routes['clients.update']
    destroy: typeof routes['clients.destroy']
  }
  apps: {
    index: typeof routes['apps.index']
    store: typeof routes['apps.store']
    refresh: typeof routes['apps.refresh']
    rotate: typeof routes['apps.rotate']
    destroy: typeof routes['apps.destroy']
  }
}
