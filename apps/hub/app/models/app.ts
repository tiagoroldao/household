import { AppSchema } from '#database/schema'
import type { AppManifest } from '@household/kit'

/** One of the household's apps: an OAuth client of the hub and a resource server */
export default class App extends AppSchema {
  static selfAssignPrimaryKey = true

  get parsedManifest(): AppManifest {
    return JSON.parse(this.manifest) as AppManifest
  }
}
