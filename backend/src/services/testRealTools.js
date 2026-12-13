import { executeTool } from '../tools/toolRegistry.js'

try {
  const datetime = await executeTool(
    'get_current_datetime',
    {}
  )

  console.log('Current Date and Time:', datetime)

  const posts = await executeTool(
    'fetch_posts',
    { limit: 3 }
  )

  console.log('Total Posts:', posts.totalPosts)
  console.log('Returned Posts:', posts.returnedPosts)
  console.log('Posts:', posts.posts)

} catch (error) {
  console.error(error.message)
}