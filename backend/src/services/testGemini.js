import "dotenv/config";

import {
    generateAIResponse
} from "./geminiService.js";

try {

    const result = await generateAIResponse(
        "Explain what an AI automation platform is in 3 short points."
    );

    console.log("Gemini connected successfully");

    console.log("Model:", result.model);

    console.log("AI Response:");
    console.log(result.text);

} catch (error) {

    console.error("Gemini execution failed");

    console.error("Error:", error.message);
}