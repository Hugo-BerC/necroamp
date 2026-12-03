export interface DemoTrackRecord {
  id: string;
  originalFile: string;
  originalSha256: string;
  originalSizeBytes: number;
  downloadUrl: string;
  [key: string]: unknown;
}
export interface DemoProvenance {
  tracks: DemoTrackRecord[];
  [key: string]: unknown;
}
export class DemoPackError extends Error {}
export const PROVENANCE_RELATIVE_PATH: string;
export const EVIDENCE_RELATIVE_PATH: string;
export function sha256File(filePath: string): Promise<string>;
export function readProvenance(root: string): Promise<DemoProvenance>;
export function originalFileName(track: Pick<DemoTrackRecord, 'id' | 'originalFile'>): string;
export function matchesRecord(filePath: string, track: DemoTrackRecord): Promise<boolean>;
export function fetchOriginals(options: {
  provenance: DemoProvenance;
  originalsDir: string;
  fetchImpl?: typeof fetch;
  log?: (message: string) => void;
  retryDelayMs?: number;
}): Promise<{ id: string; status: 'cached' | 'downloaded' }[]>;
export function verifyOriginals(options: {
  provenance: DemoProvenance;
  originalsDir: string;
}): Promise<void>;
export function ensureEvidence(root: string): Promise<boolean>;
