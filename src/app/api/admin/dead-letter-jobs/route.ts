import type { NextResponse } from 'next/server';
import {
  handleDeadLetterGet,
  handleDeadLetterPost,
} from '@/worker/deadLetterAdminHandler';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Promise<NextResponse> {
  return handleDeadLetterGet(request);
}

export function POST(request: Request): Promise<NextResponse> {
  return handleDeadLetterPost(request);
}
