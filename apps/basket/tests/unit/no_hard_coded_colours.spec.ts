import { test } from '@japa/runner'
import { ESLint } from 'eslint'

const RULE = 'household/no-hard-coded-colours'

/** The colours this repo's ESLint config reports in a file of `inertia/` */
async function coloursIn(source: string, filePath = 'inertia/pages/colour_rule_probe.vue') {
  const eslint = new ESLint()
  const [result] = await eslint.lintText(source, { filePath })
  return result.messages
    .filter((message) => message.ruleId === RULE)
    .map((message) => /"(.+?)"/.exec(message.message)?.[1])
}

const script = (body: string) => `<script setup lang="ts">\n${body}\n</script>\n`

test.group('Lint: no hard-coded colours', (group) => {
  // Loading ESLint and its config takes a few seconds
  group.each.timeout(30_000)

  test('flags hex values, colour functions and arbitrary colours', async ({ assert }) => {
    assert.deepEqual(
      await coloursIn(
        script(
          [
            "export const border = { border: '1px solid #ccc' }",
            "export const colour = { color: '#c0392b' }",
            "export const classes = 'bg-[#fff] border-[var(--x)]'",
          ].join('\n')
        )
      ),
      ['#ccc', '#c0392b', '#fff']
    )
    assert.deepEqual(await coloursIn('<template><p style="color: rgb(0 0 0)" /></template>'), [
      'rgb(',
    ])
  })

  test('flags Tailwind palette colours', async ({ assert }) => {
    assert.deepEqual(
      await coloursIn('<template><p class="text-red-600 md:bg-slate-50" /></template>'),
      ['text-red-600']
    )
  })

  test('passes tokens, issue references and anchors', async ({ assert }) => {
    assert.deepEqual(
      await coloursIn(
        [
          script("export const note = 'see #12'\nexport const classes = 'bg-card text-price-up'"),
          '<template><a href="#add" class="text-muted-foreground">{{ note }}</a></template>',
        ].join('\n')
      ),
      []
    )
  })
})
