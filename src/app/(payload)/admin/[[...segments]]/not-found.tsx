import type { Metadata } from 'next';
import config from '@payload-config';
import { generatePageMetadata, NotFoundPage } from '@payloadcms/next/views';

import { importMap } from '../importMap.js';

type Args = {
  params?: Promise<{
    segments?: string[];
  }>;
  searchParams?: Promise<{
    [key: string]: string | string[];
  }>;
};

const defaultParams = Promise.resolve({ segments: [] as string[] });
const defaultSearchParams = Promise.resolve({} as { [key: string]: string | string[] });

export const generateMetadata = (args?: Args): Promise<Metadata> =>
  generatePageMetadata({
    config,
    params: args?.params?.then((p) => ({ segments: p.segments ?? [] })) ?? defaultParams,
    searchParams: args?.searchParams ?? defaultSearchParams,
  });

const NotFound = (args?: Args) =>
  NotFoundPage({
    config,
    importMap,
    params: args?.params?.then((p) => ({ segments: p.segments ?? [] })) ?? defaultParams,
    searchParams: args?.searchParams ?? defaultSearchParams,
  });

export default NotFound;
