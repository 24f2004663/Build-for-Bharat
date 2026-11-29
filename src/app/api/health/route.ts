import { NextResponse } from 'next/server';

export async function GET() {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.API_KEY);
  return NextResponse.json({
    status: 'ok',
    service: 'dawaisunao',
    prototype: true,
    deterministicCore: true,
    optionalGeminiConfigured: hasGeminiKey,
    timestamp: new Date().toISOString(),
  });
}
