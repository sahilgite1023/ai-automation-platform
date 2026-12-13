import 'dotenv/config'
import { createInterface } from 'node:readline/promises'
import { runAgent } from './agentService.js'
import { sendTelegramMessage } from './telegramService.js'

try {
  const result = await runAgent(`
    Fetch 5 posts using the available tools.
    Analyze the retrieved posts.

    Prepare a short Telegram notification
    summarizing the data using the
    prepare_telegram_message tool.

    Do not claim that the message has been sent.
  `)

  const proposals = result.toolExecutions.filter(
    tool => tool.name === 'prepare_telegram_message'
  )

  if (proposals.length !== 1) {
    throw new Error('Expected exactly one notification proposal')
  }

  const proposal = proposals[0].result

  if (proposal.status !== 'pending_approval') {
    throw new Error('Invalid notification proposal')
  }

  console.log('\nProposed Telegram Message:')
  console.log(JSON.stringify(proposal.message))

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout
  })

  let answer

  try {
    answer = await rl.question(
      '\nApprove sending this message? (yes/no): '
    )
  } finally {
    rl.close()
  }

  if (answer.trim().toLowerCase() === 'yes') {
    const delivery = await sendTelegramMessage(
      proposal.message
    )

    console.log('Telegram Delivery:', delivery)
  } else {
    console.log('Action cancelled. No message sent.')
  }

} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}