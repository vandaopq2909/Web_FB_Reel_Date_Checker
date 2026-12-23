import { parseReelSource } from '../lib/timestampParser';
import type { ReelParseResult } from '../lib/types';

export interface WorkerParseRequest {
  id: number;
  source: string;
}

export type WorkerParseResponse =
  | { id: number; ok: true; result: ReelParseResult }
  | { id: number; ok: false; error: string };

self.addEventListener('message', (event: MessageEvent<WorkerParseRequest>) => {
  const { id, source } = event.data;

  try {
    const result = parseReelSource(source);
    const response: WorkerParseResponse = { id, ok: true, result };
    self.postMessage(response);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Đã xảy ra lỗi không xác định khi phân tích mã nguồn.';
    const response: WorkerParseResponse = { id, ok: false, error: message };
    self.postMessage(response);
  }
});
