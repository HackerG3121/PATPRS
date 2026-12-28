/**
 * PATPRS 2.0 — Future Ingestion Contract Stub (Windows & Android Agents)
 *
 * Intentionally DISABLED in PATPRS 2.0 MVP.
 * When Phases 9 (Windows) and 10 (Android) begin, desktop/mobile companion
 * agents will send authenticated, signed batches matching this schema into
 * `activities` using `source: 'windows_agent' | 'android_agent'`.
 */

const FutureIngestContract = {
  ENABLED: false,
  PLANNED_PAYLOAD_EXAMPLE: {
    device_id: 'win-laptop-01',
    source: 'windows_agent',
    events: [
      {
        external_id: 'win_win-laptop-01_2026-12-28T10:00:00+05:30',
        title: 'VS Code — PATPRS',
        activity_type: 'coding',
        start_time: '2026-12-28T10:00:00+05:30',
        end_time: '2026-12-28T10:25:00+05:30',
        duration_minutes: 25,
        meta_json: '{"app":"Code.exe"}',
      },
    ],
  },
};
