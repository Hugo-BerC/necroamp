export const SBOM_SPEC: unknown;
export function serialNumberFromCommit(commit: string): string;
export function flattenInventory(inventory: readonly unknown[]): {
  nodes: Map<string, { name: string; version: string; depends: Set<string> }>;
  roots: string[];
  project: unknown;
};
export interface BuildSbomInput {
  inventory: readonly unknown[];
  licenses: Record<
    string,
    { name: string; versions: string[]; author?: string; homepage?: string }[]
  >;
  app: { name: string; version: string; license: string; homepage?: string };
  electron: { name: string; version: string; license: string };
  commit: string;
  sourceDateEpoch: number;
  toolVersion: string;
}
export function buildSbomJson(input: BuildSbomInput): string;
