import 'dotenv/config'
import { runAgent } from './agentService.js'

try {
  const result = await runAgent(
    `Use the available tools to calculate the price of
    15 products costing 200 rupees each.
    Then use another tool to add 500 rupees
    for delivery to the calculated amount.
    Explain the final result.`
  )

  console.log('\nFinal Agent Result:')
  console.log(JSON.stringify(result, null, 2))

} catch (error) {
  console.error(error.message)
}