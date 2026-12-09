import { GoogleGenAI } from "@google/genai";

export const generateAIResponse = async (prompt, schema = null) => {

    if (!process.env.GEMINI_API_KEY) {
        throw new Error("Gemini API key is missing");
    }

    const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY
    });

    const model = process.env.GEMINI_MODEL
        || "gemini-3.5-flash-lite";

    const options = {
        model,
        input: prompt,
        store: false
    };

    if (schema) {
        options.response_format = {
            type: "text",
            mime_type: "application/json",
            schema
        };
    }

    console.log("Structured output enabled:", Boolean(schema));

    const interaction = await ai.interactions.create(options);

    const text = interaction.output_text;

    if (typeof text !== "string" || !text.trim()) {
        throw new Error("Gemini returned an empty response");
    }

    return {
        model,
        text
    };
};