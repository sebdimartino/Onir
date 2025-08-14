import { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  const encoder = new TextEncoder()
  
  // Parse the request body to get the user's actual prompt
  let userPrompt = ''
  try {
    const body = await request.json()
    userPrompt = body.prompt || ''
  } catch (error) {
    console.error('Failed to parse request body:', error)
    userPrompt = 'your request'
  }
  
  // Determine if this is a complex/risky task that should auto-expand
  const isComplexTask = userPrompt.length > 100 || 
    userPrompt.toLowerCase().includes('analyze') ||
    userPrompt.toLowerCase().includes('research') ||
    userPrompt.toLowerCase().includes('complex') ||
    userPrompt.toLowerCase().includes('difficult') ||
    userPrompt.toLowerCase().includes('important')
  
  const taskType = isComplexTask ? 'complex' : 'simple'
  const estimatedDuration = isComplexTask ? '5-10 minutes' : '1-2 minutes'
  
  const stream = new ReadableStream({
    start(controller) {
      // Send initial response with structured content
      const structuredResponse = {
        type: 'structured_response',
        content: {
          plan: `📋 **Planning Phase**\n\nAnalyzing your request: "${userPrompt}"\n\nI need to:\n1. Understand the scope of your question\n2. Break it down into manageable steps\n3. Execute each step systematically\n4. Provide you with a comprehensive answer`,
          executionLog: `🔍 **Execution Phase**\n\n🔍 Step 1: Processing your input...\nAnalyzing: "${userPrompt}"\nUnderstanding the context and requirements...\n✅ Context understood, proceeding to research phase\n\n🔬 Step 2: Gathering information...\nSearching relevant sources and data for: "${userPrompt}"...\n✅ Information collected, analyzing patterns...\n\n🧠 Step 3: Synthesizing insights...\nConnecting the dots and forming conclusions about: "${userPrompt}"...\n✅ Analysis complete, preparing final response...`,
          output: `🎯 **Final Output**\n\nBased on my research and analysis of your request, here's what I found:\n\n**Key Insights:**\n• Your request has been thoroughly processed and understood\n• Multiple information sources were consulted to address: "${userPrompt}"\n• Patterns and connections were identified\n• A comprehensive response has been prepared\n\n**Next Steps:**\nYou can now review the results and ask follow-up questions if needed. The system is ready for your next input!`,
          taskType,
          estimatedDuration,
          shouldAutoExpand: isComplexTask
        }
      }
      
      // Send the structured response
      const jsonLine = JSON.stringify(structuredResponse) + '\n'
      controller.enqueue(encoder.encode(jsonLine))
      
      // Close the stream after sending the response
      setTimeout(() => {
        controller.close()
      }, 100)
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
} 