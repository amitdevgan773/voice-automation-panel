import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const { text } = await req.json();

    if (!text) {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 });
    }

    // Direct, ultra-fast Google Indian Female voice synthesizer
    const cleanText = encodeURIComponent(text.trim());
    const googleTtsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${cleanText}&tl=hi&client=tw-ob`;

    const audioRes = await fetch(googleTtsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!audioRes.ok) {
      throw new Error(`Google TTS returned status ${audioRes.status}`);
    }

    const audioBuffer = await audioRes.arrayBuffer();

    return new Response(audioBuffer, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.byteLength.toString(),
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('TTS Synthesizer Error:', error);
    return NextResponse.json({ error: 'Audio generation failed' }, { status: 500 });
  }
}