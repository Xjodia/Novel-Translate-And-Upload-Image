import { GoogleGenAI } from '@google/genai';

async function test() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  try {
    const res = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: 'Write a very long story.',
      config: {
        maxOutputTokens: 65536
      }
    });
    console.log("Success!", res.text?.substring(0, 100));
  } catch (e) {
    console.error("Error:", e);
  }
}

test();
