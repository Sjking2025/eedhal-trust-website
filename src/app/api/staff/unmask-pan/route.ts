import { handleUnmaskPanPost } from '@/auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleUnmaskPanPost(request);
}
