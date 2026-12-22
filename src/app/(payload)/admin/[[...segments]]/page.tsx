import type { Metadata } from 'next';
import config from '@payload-config';
import { generatePageMetadata, RootPage } from '@payloadcms/next/views';

import { importMap } from '../importMap.js';

type Args = {
  params: Promise<{
    segments?: string[];
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function normalizeParams(
  paramsPromise: Args['params']
): Promise<{ segments: string[] }> {
  return paramsPromise.then((resolved) => ({
    segments: resolved.segments ?? [],
  }));
}

function normalizeSearchParams(
  searchParamsPromise: Args['searchParams']
): Promise<Record<string, string | string[]>> {
  return searchParamsPromise.then((resolved) => {
    const normalized: Record<string, string | string[]> = {};
    for (const [key, value] of Object.entries(resolved)) {
      if (value !== undefined) {
        normalized[key] = value;
      }
    }
    return normalized;
  });
}

export const generateMetadata = ({ params, searchParams }: Args): Promise<Metadata> =>
  generatePageMetadata({
    config,
    params: normalizeParams(params),
    searchParams: normalizeSearchParams(searchParams),
  });

const Page = ({ params, searchParams }: Args) =>
  RootPage({
    config,
    importMap,
    params: normalizeParams(params),
    searchParams: normalizeSearchParams(searchParams),
  });

export default Page;
