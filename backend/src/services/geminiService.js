import { GoogleGenAI } from '@google/genai';

export const generateAIResponse = async (prompt, schema = null, options = {}) => {
  const resolvedApiKey = options.apiKey || process.env.GEMINI_API_KEY;
  if (!resolvedApiKey) {
    throw new Error('Gemini API key is missing');
  }

  const ai = options.aiClient || new GoogleGenAI({
    apiKey: resolvedApiKey
  });

  const model = options.model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

  const requestOptions = {
    model,
    input: prompt,
    store: false
  };

  if (schema) {
    requestOptions.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema
    };
  }

  const interaction = await ai.interactions.create(requestOptions);

  const text = interaction.output_text;

  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('Gemini returned an empty response');
  }

  return {
    model,
    text,
    usage: interaction.usage || null
  };
};
