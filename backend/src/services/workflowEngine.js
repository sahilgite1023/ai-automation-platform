import { executeNode } from './nodeExecutor.js'
export const getExecutionOrder = (nodes, edges) => {
  const adjacencyList = new Map()
  const indegree = new Map()

  // Initialize all nodes
  for (const node of nodes) {
    adjacencyList.set(node.id, [])
    indegree.set(node.id, 0)
  }

  // Build graph connections
  for (const edge of edges) {
    if (!adjacencyList.has(edge.source) || !adjacencyList.has(edge.target)) {
      throw new Error('Invalid edge connection')
    }

    adjacencyList.get(edge.source).push(edge.target)

    indegree.set(edge.target, indegree.get(edge.target) + 1)
  }

  // Find nodes with no incoming connections
  const queue = []

  for (const [nodeId, degree] of indegree) {
    if (degree === 0) {
      queue.push(nodeId)
    }
  }

  const executionOrder = []

  // Process nodes in dependency order
  while (queue.length > 0) {
    const currentNode = queue.shift()

    executionOrder.push(currentNode)

    for (const nextNode of adjacencyList.get(currentNode)) {
      indegree.set(nextNode, indegree.get(nextNode) - 1)

      if (indegree.get(nextNode) === 0) {
        queue.push(nextNode)
      }
    }
  }

  // Detect circular dependencies
  if (executionOrder.length !== nodes.length) {
    throw new Error('Workflow contains a circular dependency')
  }

  return executionOrder
}

export const executeWorkflow = async (nodes, edges) => {
  const nodeMap = new Map()
  const incoming = new Map()
  const outgoing = new Map()

  // Initialize maps
  for (const node of nodes) {
    if (nodeMap.has(node.id)) {
      throw new Error('Duplicate node ID')
    }

    nodeMap.set(node.id, node)
    incoming.set(node.id, [])
    outgoing.set(node.id, [])
  }

  const executionOrder = getExecutionOrder(nodes, edges)

  // Store connections
  for (const edge of edges) {
    incoming.get(edge.target).push(edge)
    outgoing.get(edge.source).push(edge)
  }

  // Validate manual trigger
  const triggers = nodes.filter(node => node.type === 'manualTrigger')

  if (triggers.length !== 1 || incoming.get(triggers[0].id).length !== 0) {
    throw new Error('Workflow requires one root manual trigger')
  }

  // Validate workflow structure
  for (const node of nodes) {
    const supportedTypes = [
      'manualTrigger',
      'httpRequest',
      'aiAgent',
      'condition',
      'telegram'
    ]

    if (!supportedTypes.includes(node.type)) {
      throw new Error(`Unsupported node type: ${node.type}`)
    }

    if (node.type !== 'manualTrigger' && incoming.get(node.id).length !== 1) {
      throw new Error('Each non-trigger node requires one incoming edge')
    }

    const connections = outgoing.get(node.id)

    if (node.type === 'condition') {
      const handles = new Set()

      for (const edge of connections) {
        if (
          !['true', 'false'].includes(edge.sourceHandle) ||
          handles.has(edge.sourceHandle)
        ) {
          throw new Error('Invalid condition branch')
        }

        handles.add(edge.sourceHandle)
      }
    } else {
      if (
        connections.length > 1 ||
        connections.some(edge => edge.sourceHandle != null)
      ) {
        throw new Error('Invalid non-condition connections')
      }
    }
  }

  const results = []
  const executed = new Map()

  // Execute nodes
  for (const nodeId of executionOrder) {
    const node = nodeMap.get(nodeId)
    const parentEdge = incoming.get(nodeId)[0]

    let input = null

    if (parentEdge) {
      const parent = executed.get(parentEdge.source)

      if (!parent) {
        console.log(`Skipping node: ${nodeId}`)
        continue
      }

      const parentNode = nodeMap.get(parentEdge.source)

      if (parentNode.type === 'condition') {
        const selectedBranch = String(parent.output.matched)

        if (parentEdge.sourceHandle !== selectedBranch) {
          console.log(`Skipping node: ${nodeId}`)
          continue
        }
      }

      input = parent.nextInput
    }

    console.log(`Executing node: ${node.type}`)

    const output = await executeNode(node, input)

    results.push({
      nodeId: node.id,
      type: node.type,
      output
    })

    executed.set(nodeId, {
      output,
      nextInput: node.type === 'condition' ? input : output
    })
  }

  return results
}
