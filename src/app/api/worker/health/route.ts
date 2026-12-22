import type { NextResponse } from 'next/server';
import { handleWorkerHealthGet } from '@/worker/workerHealthHandler';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<NextResponse> {
  return handleWorkerHealthGet(request);
}
