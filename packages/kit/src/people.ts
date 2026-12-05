import { householdConfig, hubClientAuth } from './config.js'

/**
 * The household's people, from the hub (standard, section 5.5). Apps store
 * person ids, never their own copy of people.
 */
export type Person = { id: string; name: string; isChild: boolean; uri: string }

const CACHE_MS = 5 * 60_000
let cache: { people: Person[]; until: number } | undefined
let testPeople: Person[] | undefined

export function setPeopleForTests(people: Person[] | undefined) {
  testPeople = people
  cache = undefined
}

export async function listPeople(): Promise<Person[]> {
  if (testPeople) return testPeople
  if (cache && cache.until > Date.now()) return cache.people
  const config = householdConfig()
  const response = await fetch(`${config.hubUrl}/api/people`, {
    headers: { Authorization: hubClientAuth(config), Accept: 'application/json' },
  })
  if (!response.ok) throw new Error(`The hub answered ${response.status} for people`)
  const people = (await response.json()) as Person[]
  cache = { people, until: Date.now() + CACHE_MS }
  return people
}

/** Person ids to names, for reading; unknown ids keep their id */
export async function personNames(ids: string[]): Promise<Record<string, string>> {
  const people = await listPeople()
  return Object.fromEntries(ids.map((id) => [id, people.find((p) => p.id === id)?.name ?? id]))
}
