import { ensurePayloadRuntimeEnv } from '@/payload.config';
import config from '@payload-config';
import {
  REST_DELETE,
  REST_GET,
  REST_OPTIONS,
  REST_PATCH,
  REST_POST,
  REST_PUT,
} from '@payloadcms/next/routes';

type RestHandler = ReturnType<typeof REST_GET>;

function withRuntimeEnvGuard(handler: RestHandler): RestHandler {
  return async (request, context) => {
    ensurePayloadRuntimeEnv();
    return handler(request, context);
  };
}

export const GET = withRuntimeEnvGuard(REST_GET(config));
export const POST = withRuntimeEnvGuard(REST_POST(config));
export const DELETE = withRuntimeEnvGuard(REST_DELETE(config));
export const PATCH = withRuntimeEnvGuard(REST_PATCH(config));
export const PUT = withRuntimeEnvGuard(REST_PUT(config));
export const OPTIONS = withRuntimeEnvGuard(REST_OPTIONS(config));
