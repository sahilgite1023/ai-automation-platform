import 'dotenv/config'
import { GoogleGenAI } from '@google/genai'
import { tools, executeTool } from '../tools/toolRegistry.js'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
})

const model = process.env.GEMINI_MODEL

try {
  const history = [
    {
      type: 'user_input',
      content: [
        {
          type: 'text',
          text: 'Use the appropriate tool to calculate the total revenue for 37 products priced at 249 rupees each. Explain the result.'
        }
      ]
    }
  ]

  // First request to Gemini
  const interaction = await ai.interactions.create({
    model,
    input: history,
    tools,
    store: false
  })

  // Preserve Gemini's response steps
  history.push(...interaction.steps)

  const functionCalls = interaction.steps.filter(
    step => step.type === 'function_call'
  )

  if (functionCalls.length === 0) {
    throw new Error('AI did not request any tool')
  }

  for (const call of functionCalls) {
    console.log('Selected Tool:', call.name)
    console.log('Arguments:', call.arguments)

    const result = await executeTool(
      call.name,
      call.arguments
    )

    console.log('Tool Result:', result)

    // Add the tool result to conversation history
    history.push({
      type: 'function_result',
      name: call.name,
      call_id: call.id,
      result: [
        {
          type: 'text',
          text: JSON.stringify(result)
        }
      ]
    })
  }

  // Second request to Gemini
  const finalInteraction = await ai.interactions.create({
    model,
    input: history,
    tools,
    store: false
  })

  if (finalInteraction.steps?.some(
    step => step.type === 'function_call'
  )) {
    console.log('AI requested another tool call')
  } else {
    console.log('Final AI Response:')
    console.log(finalInteraction.output_text)
  }

} catch (error) {
  console.error(error.message)
}