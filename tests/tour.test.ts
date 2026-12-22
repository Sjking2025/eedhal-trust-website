import { describe, it } from 'vitest';

describe('8-stop guided tour, Visit Map, and /visit/{stop}', () => {
  describe('happy path', () => {
    it.todo(
      'GT-01 (REQ-1): should expose all 8 canonical stops in order with Place before claim fields',
    );
    it.todo(
      'GT-02 (REQ-1, REQ-4): should SSR homepage with all 8 stops, persistent header, Visit Map, and #accounts-room deep link',
    );
    it.todo(
      'GT-03 (REQ-3): should render /visit/courtyard with Visit Map and sequential prev/next links',
    );
    it.todo(
      'GT-04 (REQ-6): should resolve all default fallbackStillUrl assets inside public/assets/images/',
    );
  });

  describe('edge cases & progressive enhancement', () => {
    it.todo(
      'GT-05 (REQ-2): should omit unpublished or media-less stops, renumber 1..N, and re-link prev/next cleanly',
    );
    it.todo(
      'GT-06 (REQ-1, NFR-1): should render full stop HTML and fallback still imgs cleanly with zero script dependencies',
    );
    it.todo(
      'GT-07 (REQ-5): should keep Gate clip muted <= 8s and restrict CSS transitions <= 400ms with reduced-motion media rule',
    );
  });

  describe('error cases & CMS validation', () => {
    it.todo(
      'GT-08 (REQ-3): should call notFound() (404) when requesting /visit/unpublished-stop',
    );
    it.todo(
      'GT-09 (REQ-2, REQ-5): should enforce tour_stops RBAC and reject videoDurationSeconds > 8 in TourStops collection',
    );
    it.todo(
      'GT-10 (REQ-2): should register tour-stops collection in Payload config',
    );
  });
});
