import { describe, it } from 'vitest';

describe('Consent-gated media galleries, AVIF/WebP pipeline, and 1-hour purge', () => {
  describe('happy path', () => {
    it.todo(
      'MG-01 (REQ-2): should generate 400/800/1200/2000 px AVIF and WebP derivatives using focal points with zero EXIF',
    );
    it.todo(
      'MG-02 (REQ-5): should render /gallery, /gallery/{album}, and AccessibleLightbox with shareable ?photo link',
    );
    it.todo(
      'MG-03 (REQ-3): should render tap-to-load youtube-nocookie.com video facades and captioned <= 3 MB local clips on /videos',
    );
    it.todo(
      'MG-04 (REQ-4): should support bulk upload batches up to 100 consented photos',
    );
  });

  describe('edge cases & resumption', () => {
    it.todo(
      'MG-05 (REQ-4): should resume interrupted 100-photo bulk upload mid-batch with zero lost or duplicated items',
    );
    it.todo(
      'MG-06 (REQ-1): should omit unconsented, unpublished, or alt-missing media items from public galleries',
    );
  });

  describe('error cases & 1-hour consent withdrawal purge', () => {
    it.todo(
      'MG-07 (REQ-1): should reject publishing without alt text, consentStatus=recorded, or minor consentRef with HTTP 422',
    );
    it.todo(
      'MG-08 (REQ-3): should reject local clips exceeding 3 MB or videos missing captions',
    );
    it.todo(
      'MG-09 (REQ-6): should unpublish, purge derivatives, invalidate routes, and schedule <= 60m job on consent withdrawal',
    );
    it.todo(
      'MG-10 (REQ-1): should register media-albums and media-items collections in Payload config with media RBAC',
    );
  });
});
