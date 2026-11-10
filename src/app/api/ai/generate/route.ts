import { NextResponse } from 'next/server';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, multimodal, systemPrompt } = body;

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    let requestBody: any;

    if (multimodal && multimodal.data) {
      // Multimodal request with image
      requestBody = {
        contents: [{
          parts: [
            {
              inlineData: {
                mimeType: multimodal.mimeType || 'image/jpeg',
                data: multimodal.data
              }
            },
            { text: prompt }
          ]
        }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        }
      };
    } else {
      // Text-only request
      const contents = [
        {
          role: 'user',
          parts: [{ text: prompt }]
        }
      ];

      if (systemPrompt) {
        contents.unshift({
          role: 'model',
          parts: [{ text: systemPrompt }]
        });
      }

      requestBody = {
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        }
      };
    }

    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Gemini API error:', error);
      return NextResponse.json({ error: `Gemini API error: ${error}` }, { status: response.status });
    }

    const data = await response.json();

    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      return NextResponse.json({ text: data.candidates[0].content.parts[0].text });
    }

    return NextResponse.json({ error: 'No response from Gemini' }, { status: 500 });
  } catch (error: any) {
    console.error('API route error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
