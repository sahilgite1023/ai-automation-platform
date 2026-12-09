export const sendTelegramMessage = async (message) => {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID

  if (!token || !chatId) {
    throw new Error('Telegram credentials are missing')
  }

  if (typeof message !== 'string' || !message.trim()) {
    throw new Error('Telegram message is required')
  }

  if (message.length > 4096) {
    throw new Error('Telegram message is too long')
  }

  let response

  try {
    response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chat_id: chatId,
          text: message
        }),
        signal: AbortSignal.timeout(10000),
        redirect: 'error'
      }
    )
  } catch {
    throw new Error('Telegram connection failed')
  }

  const data = await response.json()

  if (!response.ok || !data.ok) {
    throw new Error('Telegram message delivery failed')
  }

  return {
    success: true,
    messageId: data.result.message_id,
    message: data.result.text
  }
}