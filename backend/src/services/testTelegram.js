import 'dotenv/config'
import { sendTelegramMessage } from './telegramService.js'

try {
  const result = await sendTelegramMessage(
    'Hello! Your AI Automation Platform is successfully connected to Telegram.'
  )

  console.log(result)
} catch (error) {
  console.error(error.message)
}