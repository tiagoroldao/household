import { listPeople, personNames } from '@household/kit'
import RuleError from '#exceptions/rule_error'
import type { PersonOption, PersonRef } from '#shared/views'

/**
 * The household's people come from the hub (standard, 5.5): chores store
 * their ids, never a copy. Children are people too and get chores.
 */

export async function peopleOptions(): Promise<PersonOption[]> {
  const people = await listPeople()
  return people.map((p) => ({ id: p.id, name: p.name, isChild: p.isChild }))
}

/** Refuses an id the hub doesn't know: people are never invented */
export async function assertPerson(id: string) {
  const people = await listPeople()
  if (!people.some((p) => p.id === id)) {
    throw new RuleError(
      `Unknown person id "${id}". Use an id from the household's people (the hub's list_people).`
    )
  }
}

/** Person ids to references with names; unknown ids keep their id as name */
export async function personRefs(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((id): id is string => !!id))]
  const names = await personNames(unique)
  return (id: string | null | undefined): PersonRef | null =>
    id ? { id, name: names[id] ?? id } : null
}
