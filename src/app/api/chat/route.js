import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

const ai = new GoogleGenAI({});

export async function POST(req) {
  try {
    const { prompt } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt,
      config: {
        systemInstruction: 'You are AIRA, a female personal AI. GENDER: Female (use feminine verbs like karti hoon, bataiye, theek aan). Output strictly 1 short, direct conversational sentence.',
        maxOutputTokens: 50,
        temperature: 0.3
      }
    });

    const replyText = response.text ? response.text.trim() : 'Ji, theek hai.';

    return NextResponse.json({
      success: true,
      command: prompt,
      reply: replyText,
      time: new Date().toLocaleTimeString()
    });
  } catch (error) {
    console.error('Gemini Execution Error:', error);
    return NextResponse.json({ error: error.message || 'Error processing request' }, { status: 500 });
  }
}