import { ensurePayloadRuntimeEnv } from '@/payload.config';
import config from '@payload-config';
import { GRAPHQL_PLAYGROUND_GET } from '@payloadcms/next/routes';

const getHandler = GRAPHQL_PLAYGROUND_GET(config);

export async function GET(request: Request): Promise<Response> {
  ensurePayloadRuntimeEnv();
  return getHandler(request);
}
