import type { NextResponse } from 'next/server';
import { handleBulkUploadPost } from '@/media/bulkUploadHandlers';

export const dynamic = 'force-dynamic';

export function POST(request: Request): Promise<NextResponse> {
  return handleBulkUploadPost(request);
}
