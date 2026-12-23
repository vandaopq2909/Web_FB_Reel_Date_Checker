export type TimestampFieldKey =
  | 'post_context.publish_time'
  | 'publish_time'
  | 'creation_time'
  | 'datePublished'
  | 'other_unix';

export type TimestampUnit = 'seconds' | 'milliseconds';

export interface ParsedTimestampEntry {
  field: TimestampFieldKey;
  sourceKey: string;
  label: string;
  rawTimestamp: number;
  unixSeconds: number;
  unixMs: number;
  unit: TimestampUnit;
  priority: number;
  dateVN: string;
  timeVN: string;
  dateTimeVN: string;
  contextHint?: string;
}

export interface ParseErrorInfo {
  code: 'EMPTY' | 'TOO_SHORT' | 'NOT_FACEBOOK' | 'NOT_FOUND';
  title: string;
  message: string;
  suggestions: string[];
}

export interface ReelParseResult {
  found: boolean;
  primary: ParsedTimestampEntry | null;
  allTimestamps: ParsedTimestampEntry[];
  creationTime: ParsedTimestampEntry | null;
  publishTime: ParsedTimestampEntry | null;
  diffSeconds: number | null;
  diffExplanation: string | null;
  reelId: string | null;
  isLikelyFacebookSource: boolean;
  inputLength: number;
  durationMs: number;
  error: ParseErrorInfo | null;
  warnings: string[];
}
