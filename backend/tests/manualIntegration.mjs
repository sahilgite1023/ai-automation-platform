/**
 * Optional manual integration test against real Gemini and Telegram services.
 * Requires valid GEMINI_API_KEY (and optionally TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID) in backend/.env.
 * Run manually: node tests/manualIntegration.mjs
 */
import 'dotenv/config';
import { runAgent } from '../src/services/agentService.js';
import { generateAIResponse } from '../src/services/geminiService.js';

const main = async () => {
  if (!process.env.GEMINI_API_KEY) {
    console.log('Skipping real Gemini test: GEMINI_API_KEY is not set.');
    return;
  }

  console.log('1. Testing real Gemini text generation...');
  const textRes = await generateAIResponse('Reply with the single word: READY');
  console.log('Gemini text response:', textRes.text.trim(), '| usage:', textRes.usage);

  console.log('2. Testing real Autonomous Agent tool calling...');
  const agentRes = await runAgent(
    'Use add_numbers to compute 42 + 58, then get_current_datetime, and summarize both.',
    ['add_numbers', 'get_current_datetime'],
    { maxIterations: 4, maxToolCalls: 4 }
  );
  console.log('Agent output:', agentRes.text);
  console.log('Tool executions:', agentRes.toolExecutions.length);
  console.log('Token usage:', agentRes.tokenUsage);
};

main().catch((err) => {
  console.error('Manual integration test failed:', err.message);
  process.exitCode = 1;
});
