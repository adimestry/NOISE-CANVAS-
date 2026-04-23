import { GoogleGenAI } from "@google/genai";

export async function nameArtwork(audioData: number[]) {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
    
    // We'll send a summary of the audio data (e.g., average, max, variance)
    const avg = audioData.reduce((a, b) => a + b, 0) / audioData.length;
    const max = Math.max(...audioData);
    
    const prompt = `Based on these audio characteristics (Average Intensity: ${avg.toFixed(2)}, Max Peak: ${max.toFixed(2)}), 
    generate a poetic and minimalist title for a monochrome generative painting. 
    Also provide a one-sentence mood description. 
    Return as JSON: { "artwork_title": "...", "mood_description": "..." }`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    
    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    // Clean JSON if needed
    const jsonMatch = text.match(/\{.*\}/s);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return { artwork_title: "Untitled Resonance", mood_description: "A silent echo of sound." };
  } catch (error) {
    console.error("AI Naming Error:", error);
    return { artwork_title: "Sonic Fragment", mood_description: "An artifact of captured noise." };
  }
}
