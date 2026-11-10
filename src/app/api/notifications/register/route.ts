import { NextRequest, NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, deviceToken, platform } = body;

    if (!userId || !deviceToken || !platform) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, deviceToken, platform' },
        { status: 400 }
      );
    }

    if (!['ios', 'android'].includes(platform)) {
      return NextResponse.json(
        { error: 'Invalid platform. Must be ios or android' },
        { status: 400 }
      );
    }

    await sql`
      INSERT INTO device_tokens (user_id, token, platform, created_at, updated_at)
      VALUES ($1, $2, $3, NOW(), NOW())
      ON CONFLICT (user_id, token) 
      DO UPDATE SET updated_at = NOW()
    `;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error registering device token:', error);
    return NextResponse.json(
      { error: 'Failed to register device token' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, deviceToken } = body;

    if (!userId || !deviceToken) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, deviceToken' },
        { status: 400 }
      );
    }

    await sql`
      DELETE FROM device_tokens 
      WHERE user_id = $1 AND token = $2
    `;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing device token:', error);
    return NextResponse.json(
      { error: 'Failed to remove device token' },
      { status: 500 }
    );
  }
}
