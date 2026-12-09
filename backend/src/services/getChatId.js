import 'dotenv/config'

const token = process.env.TELEGRAM_BOT_TOKEN

if (!token) {
  throw new Error('Telegram bot token is missing')
}

const response = await fetch(
  `https://api.telegram.org/bot${token}/getUpdates`,
  {
    signal: AbortSignal.timeout(10000)
  }
)

const data = await response.json()

console.log('HTTP Status:', response.status)
console.log('Telegram Response:')
console.log(JSON.stringify(data, null, 2))

if (data.ok) {
  for (const update of data.result) {
    const chat = update.message?.chat

    if (chat?.type === 'private') {
      console.log('Chat ID:', chat.id)
    }
  }
}