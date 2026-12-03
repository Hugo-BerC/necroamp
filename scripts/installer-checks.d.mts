export const SECRET_PATTERNS: { name: string; re: RegExp }[];
export function findSecrets(text: string): string[];
export function checkDemoResources(
  demoDir: string,
  provenance: { tracks: { distributedFileName: string; originalSha256: string }[] },
): string[];
