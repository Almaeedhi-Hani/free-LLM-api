import { NextResponse } from 'next/server';

// Retired 2026-12-20 by owner decision: the autonomous "secret weapon"
// automation was removed. Public site, admin review and stored content
// are unaffected. This endpoint intentionally does no work.
export const dynamic = 'force-dynamic';

function retired() {
  return NextResponse.json(
    { error: 'automation_retired', message: 'This automation endpoint has been retired.' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function DELETE() { return retired(); }
export async function GET() { return retired(); }
export async function PATCH() { return retired(); }
export async function POST() { return retired(); }
