import 'dotenv/config'
import { runAgent } from './agentService.js'

try {
  const result = await runAgent(`
    Use the available tools to:

    1. Retrieve the current date and time.
    2. Fetch 5 posts from the external API.
    3. Analyze the returned posts.
    4. Generate a short report containing:
       - Current date and time
       - Total available posts
       - Number of retrieved posts
       - Summary of retrieved posts
  `)

  console.log('\nFinal Agent Result:')
  console.log(JSON.stringify(result, null, 2))

} catch (error) {
  console.error(error.message)
}