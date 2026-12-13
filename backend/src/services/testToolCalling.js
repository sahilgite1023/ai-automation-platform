import 'dotenv/config'
import { GoogleGenAI } from '@google/genai'
import { tools, executeTool } from '../tools/toolRegistry.js'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
})

try {
  const interaction = await ai.interactions.create({
    model: process.env.GEMINI_MODEL,
    input: 'Use the appropriate tool to add 150 and 250.',
    tools,
    store: false
  })

  const functionCalls = (interaction.steps || []).filter(
    step => step.type === 'function_call'
  )

  if (functionCalls.length === 0) {
    console.log('AI did not request any tool')
    console.log('AI Response:', interaction.output_text)
  } else {
    for (const call of functionCalls) {
      console.log('Selected Tool:', call.name)
      console.log('Arguments:', call.arguments)

      const result = await executeTool(
        call.name,
        call.arguments
      )

      console.log('Tool Result:', result)
    }
  }
} catch (error) {
  console.error(error.message)
}