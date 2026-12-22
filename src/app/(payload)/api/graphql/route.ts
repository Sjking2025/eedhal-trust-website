import { ensurePayloadRuntimeEnv } from '@/payload.config';
import config from '@payload-config';
import { GRAPHQL_POST, REST_OPTIONS } from '@payloadcms/next/routes';

const postHandler = GRAPHQL_POST(config);
const optionsHandler = REST_OPTIONS(config);

export async function POST(request: Request): Promise<Response> {
  ensurePayloadRuntimeEnv();
  return postHandler(request);
}

export async function OPTIONS(request: Request): Promise<Response> {
  ensurePayloadRuntimeEnv();
  return optionsHandler(request, {
    params: Promise.resolve({ slug: ['graphql'] }),
  });
}
