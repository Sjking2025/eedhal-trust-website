import { describe, it } from 'vitest';

describe('Mobile bottom bar, hurry summary, and 30-day resume state', () => {
  describe('happy path', () => {
    it.todo(
      'HM-01 (REQ-3): should save Stop 3 state and return valid resume banner data within 30 days',
    );
    it.todo(
      'HM-02 (REQ-2): should load and render I am in a hurry summary with registrations, latest ledger entry, and Give CTA',
    );
    it.todo(
      'HM-03 (REQ-1): should render mobile bottom bar with Previous, current stop name, Next, and Give >= 44px',
    );
  });

  describe('edge cases', () => {
    it.todo(
      'HM-04 (REQ-3): should ignore and purge expired (> 30 days) resume timestamps',
    );
    it.todo(
      'HM-05 (REQ-1): should hide mobile bottom bar automatically on /give routes or open input keyboard',
    );
    it.todo(
      'HM-06 (REQ-3): should discard resume state referencing an unpublished tour stop',
    );
  });

  describe('error cases', () => {
    it.todo(
      'HM-07 (REQ-3): should recover and clear corrupted localStorage JSON without throwing',
    );
    it.todo(
      'HM-08 (REQ-2): should fall back cleanly when ledger database query is unavailable or fails',
    );
  });
});
