import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export interface HealthResponse {
  ok: true;
  service: 'eedhal-trust';
  timestamp: string;
}

export function GET(): NextResponse<HealthResponse> {
  return NextResponse.json(
    {
      ok: true,
      service: 'eedhal-trust',
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
