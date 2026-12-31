import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { GUIDELINES } from '#mcp/guidelines'

export function registerPrompts(server: McpServer) {
  server.registerPrompt(
    'process_receipts',
    { description: 'Parse all pending receipts and report price changes.' },
    () => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Process all pending receipts in Basket following the server's receipt workflow and these guidelines. For each one, summarise: store, date, total, number of lines, new products created, price rises and items cheaper elsewhere. Ask me, in one message per receipt, about ambiguous lines, lines you could not read or match with confidence, and about weights the receipt doesn't print.\n\n${GUIDELINES}`,
          },
        },
      ],
    })
  )

  server.registerPrompt(
    'plan_shopping',
    {
      description: 'Decide where to buy the items of a shopping list.',
      argsSchema: { listName: z.string().optional() },
    },
    ({ listName }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Look at my ${listName ? `"${listName}"` : 'current'} shopping list in Basket, link unlinked items to products where possible, run compare_stores and tell me where to shop (one store vs. splitting), with expected cost and caveats about stale prices.`,
          },
        },
      ],
    })
  )
}
