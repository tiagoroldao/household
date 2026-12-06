/**
 * Facts: the structured part of an entry, next to the member's words
 * (GLOSSARY.md, docs/adr/0001-facets-facts-threads.md). Each has a type
 * from this registry, which says its facet, its fields and whether it is
 * about a person. The registry is code: a new type is a change here, so
 * the vocabulary doesn't drift the way free tags do. Pure, so pages use it
 * to show facts too.
 */
import type { Facet } from './entries.js'

export type FactField =
  | { name: string; kind: 'text'; required?: boolean; description: string }
  | { name: string; kind: 'number'; required?: boolean; unit?: string; description: string }
  | {
      name: string
      kind: 'choice'
      options: readonly string[]
      required?: boolean
      description: string
    }

export type FactType = {
  facet: Facet
  label: string
  description: string
  /** The fact is about one person (a child's temperature), not the household */
  aboutPerson: boolean
  fields: FactField[]
}

export const FACT_TYPES = {
  'health.temperature': {
    facet: 'health',
    label: 'Temperature',
    description: 'A body temperature taken',
    aboutPerson: true,
    fields: [
      { name: 'value', kind: 'number', required: true, description: 'The reading, e.g. 38.6' },
      {
        name: 'unit',
        kind: 'choice',
        options: ['C', 'F'],
        required: true,
        description: 'C or F',
      },
      { name: 'method', kind: 'text', description: 'How it was taken: ear, forehead, armpit…' },
    ],
  },
  'health.symptom': {
    facet: 'health',
    label: 'Symptom',
    description: 'A symptom noticed: cough, rash, vomiting, ear pain…',
    aboutPerson: true,
    fields: [
      { name: 'name', kind: 'text', required: true, description: 'The symptom, e.g. "cough"' },
      {
        name: 'severity',
        kind: 'choice',
        options: ['mild', 'moderate', 'severe'],
        description: 'mild, moderate or severe, when said',
      },
    ],
  },
  'health.medication': {
    facet: 'health',
    label: 'Medication',
    description: 'A dose of a medicine given or taken',
    aboutPerson: true,
    fields: [
      {
        name: 'name',
        kind: 'text',
        required: true,
        description: 'The medicine, e.g. "paracetamol"',
      },
      { name: 'dose', kind: 'number', description: 'How much, e.g. 5' },
      { name: 'unit', kind: 'text', description: 'Unit of the dose: ml, mg, tablet, drop…' },
      { name: 'reason', kind: 'text', description: 'What it was for, e.g. "fever"' },
    ],
  },
  'health.diagnosis': {
    facet: 'health',
    label: 'Diagnosis',
    description: 'What a doctor (or the member) said it is: "otitis", "flu"',
    aboutPerson: true,
    fields: [
      { name: 'name', kind: 'text', required: true, description: 'The condition' },
      { name: 'by', kind: 'text', description: 'Who said so: a doctor, a clinic, "us"' },
    ],
  },
  'health.appointment': {
    facet: 'health',
    label: 'Appointment',
    description: 'A visit to a doctor, a clinic, an emergency room',
    aboutPerson: true,
    fields: [
      { name: 'with', kind: 'text', required: true, description: 'The doctor or place' },
      { name: 'reason', kind: 'text', description: 'Why' },
      { name: 'outcome', kind: 'text', description: 'What came of it, briefly' },
    ],
  },
  'health.vaccination': {
    facet: 'health',
    label: 'Vaccination',
    description: 'A vaccine given',
    aboutPerson: true,
    fields: [
      { name: 'vaccine', kind: 'text', required: true, description: 'The vaccine' },
      { name: 'dose', kind: 'number', description: 'Which dose of the series: 1, 2…' },
    ],
  },
  'health.measurement': {
    facet: 'health',
    label: 'Measurement',
    description: 'Weight, height or head size',
    aboutPerson: true,
    fields: [
      {
        name: 'what',
        kind: 'choice',
        options: ['weight', 'height', 'head'],
        required: true,
        description: 'weight, height or head (circumference)',
      },
      { name: 'value', kind: 'number', required: true, description: 'The value' },
      { name: 'unit', kind: 'text', required: true, description: 'kg, cm…' },
    ],
  },
  'milestone': {
    facet: 'milestones',
    label: 'Milestone',
    description: 'A first or a turning point for someone',
    aboutPerson: true,
    fields: [{ name: 'what', kind: 'text', required: true, description: 'e.g. "first steps"' }],
  },
} satisfies Record<string, FactType>

export type FactTypeName = keyof typeof FACT_TYPES

export const FACT_TYPE_NAMES = Object.keys(FACT_TYPES) as FactTypeName[]

export function factType(name: string): FactType | undefined {
  return (FACT_TYPES as Record<string, FactType>)[name]
}

export type FactData = Record<string, string | number>

/**
 * A fact's data checked against its type: the fields it knows, required
 * ones present, numbers numbers, choices among their options. Returns the
 * cleaned data (unknown fields dropped, text trimmed) or the problems.
 */
export function checkFactData(
  type: string,
  data: Record<string, unknown>
): { data: FactData } | { problems: string[] } {
  const spec = factType(type)
  if (!spec) return { problems: [`Unknown fact type "${type}"`] }
  const problems: string[] = []
  const clean: FactData = {}
  const known = new Set(spec.fields.map((f) => f.name))
  for (const key of Object.keys(data)) {
    if (!known.has(key)) problems.push(`${type} has no field "${key}"`)
  }
  for (const field of spec.fields) {
    const value = data[field.name]
    if (value === undefined || value === null || value === '') {
      if (field.required) problems.push(`${type} needs ${field.name}`)
      continue
    }
    if (field.kind === 'number') {
      const n = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(n)) problems.push(`${type}.${field.name} is a number`)
      else clean[field.name] = n
    } else if (field.kind === 'choice') {
      if (!field.options.includes(String(value))) {
        problems.push(`${type}.${field.name} is one of ${field.options.join(', ')}`)
      } else clean[field.name] = String(value)
    } else {
      const text = String(value).trim()
      if (text) clean[field.name] = text
    }
  }
  return problems.length ? { problems } : { data: clean }
}

/**
 * Facts that only took the entry's day or person follow it when the entry
 * changes: a fact on the entry's old day moves to its new day, and when an
 * entry about one person becomes about another one person, facts about the
 * first move to the second. Facts given another day, or about someone else,
 * stay. Used when an entry changes without its facts (update_entry) and by
 * the entry form as it is edited.
 */
export function followEntry<F extends { day: string; person: string | null }>(
  facts: F[],
  before: { day: string; people: readonly string[] },
  after: { day: string; people: readonly string[] }
): F[] {
  const from = before.people.length === 1 ? before.people[0] : null
  const to = after.people.length === 1 ? after.people[0] : null
  const swap = from !== null && to !== null && from !== to
  return facts.map((f) => ({
    ...f,
    day: f.day === before.day ? after.day : f.day,
    person: swap && f.person === from ? to : f.person,
  }))
}

/** A fact as a person reads it: "38.6 °C (ear)", "paracetamol 5 ml for fever" */
export function describeFact(type: string, data: FactData): string {
  const d = (key: string) => (data[key] === undefined ? '' : String(data[key]))
  switch (type) {
    case 'health.temperature':
      return `${d('value')} °${d('unit')}${d('method') ? ` (${d('method')})` : ''}`
    case 'health.medication':
      return [
        d('name'),
        [d('dose'), d('unit')].filter(Boolean).join(' '),
        d('reason') && `for ${d('reason')}`,
      ]
        .filter(Boolean)
        .join(' ')
    case 'health.symptom':
      return [d('name'), d('severity') && `(${d('severity')})`].filter(Boolean).join(' ')
    case 'health.diagnosis':
      return [d('name'), d('by') && `by ${d('by')}`].filter(Boolean).join(' ')
    case 'health.appointment':
      return [d('with'), d('reason') && `for ${d('reason')}`, d('outcome') && `· ${d('outcome')}`]
        .filter(Boolean)
        .join(' ')
    case 'health.vaccination':
      return [d('vaccine'), d('dose') && `dose ${d('dose')}`].filter(Boolean).join(', ')
    case 'health.measurement':
      return `${d('what')} ${d('value')} ${d('unit')}`
    default:
      return Object.values(data).join(', ')
  }
}
