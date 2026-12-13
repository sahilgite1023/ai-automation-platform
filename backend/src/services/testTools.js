import { executeTool } from '../tools/toolRegistry.js'

try {
  const addition = await executeTool(
    'add_numbers',
    { a: 20, b: 30 }
  )

  console.log('Addition:', addition)

  const multiplication = await executeTool(
    'multiply_numbers',
    { a: 37, b: 249 }
  )

  console.log('Multiplication:', multiplication)

} catch (error) {
  console.error(error.message)
}


try {
  await executeTool('unknown_tool', { a: 10, b: 20 })
} catch (error) {
  console.log('Security Test:', error.message)
}

try {
  await executeTool('add_numbers', { a: 'hello', b: 20 })
} catch (error) {
  console.log('Validation Test:', error.message)
}