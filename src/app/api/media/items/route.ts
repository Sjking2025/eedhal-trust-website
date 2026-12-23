import type { NextResponse } from 'next/server';
import {
  handleMediaItemsPatch,
  handleMediaItemsPost,
} from '@/media/mediaApiHandlers';

export const dynamic = 'force-dynamic';

export function POST(request: Request): Promise<NextResponse> {
  return handleMediaItemsPost(request);
}

export function PATCH(request: Request): Promise<NextResponse> {
  return handleMediaItemsPatch(request);
}
