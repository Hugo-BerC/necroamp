import { GITHUB_LIMITS } from '@shared/github';

export const API_BASE = 'https://api.github.com';
export const DEVICE_CODE_URL = 'https://github.com/login/device/code';
export const ACCESS_TOKEN_URL = 'https://github.com/login/oauth/access_token';
export const DEVICE_GRANT_TYPE = 'urn:ietf:params:oauth:grant-type:device_code';

/** Pinned REST API version (ASSUMED current; verify against docs.github.com, see notes). */
export const GITHUB_API_VERSION = '2022-11-28';

function seg(value: string): string {
  return encodeURIComponent(value);
}

function withQuery(
  path: string,
  query: Readonly<Record<string, string | number | undefined>>,
): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined) params.set(name, String(value));
  }
  const text = params.toString();
  return `${API_BASE}${path}${text === '' ? '' : `?${text}`}`;
}

/** Builds every request URL from validated parts. Each path segment is percent-encoded. */
export const endpoints = {
  searchRepos: (query: string, page: number) =>
    withQuery('/search/repositories', {
      q: query,
      per_page: GITHUB_LIMITS.perPageDefault,
      page,
    }),
  repo: (owner: string, repo: string) => withQuery(`/repos/${seg(owner)}/${seg(repo)}`, {}),
  branches: (owner: string, repo: string, page: number) =>
    withQuery(`/repos/${seg(owner)}/${seg(repo)}/branches`, {
      per_page: GITHUB_LIMITS.perPageMax,
      page,
    }),
  contents: (owner: string, repo: string, segments: readonly string[], ref: string) =>
    withQuery(
      `/repos/${seg(owner)}/${seg(repo)}/contents${segments.length === 0 ? '' : `/${segments.map(seg).join('/')}`}`,
      { ref },
    ),
  readme: (owner: string, repo: string, segments: readonly string[], ref: string) =>
    withQuery(
      `/repos/${seg(owner)}/${seg(repo)}/readme${segments.length === 0 ? '' : `/${segments.map(seg).join('/')}`}`,
      { ref },
    ),
  workflows: (owner: string, repo: string) =>
    withQuery(`/repos/${seg(owner)}/${seg(repo)}/actions/workflows`, {
      per_page: GITHUB_LIMITS.perPageMax,
    }),
  runs: (owner: string, repo: string, page: number, workflowId?: number, branch?: string) =>
    withQuery(
      workflowId === undefined
        ? `/repos/${seg(owner)}/${seg(repo)}/actions/runs`
        : `/repos/${seg(owner)}/${seg(repo)}/actions/workflows/${workflowId}/runs`,
      { per_page: GITHUB_LIMITS.perPageDefault, page, branch },
    ),
  user: () => withQuery('/user', {}),
  myRepos: (page: number) =>
    withQuery('/user/repos', {
      per_page: GITHUB_LIMITS.perPageDefault,
      page,
      sort: 'updated',
    }),
} as const;

/** Public web URLs for `github:open-external` targets, built from validated parts. */
export const webUrls = {
  repo: (owner: string, repo: string) => `https://github.com/${seg(owner)}/${seg(repo)}`,
  file: (owner: string, repo: string, ref: string, segments: readonly string[]) =>
    `https://github.com/${seg(owner)}/${seg(repo)}/blob/${ref.split('/').map(seg).join('/')}/${segments.map(seg).join('/')}`,
  run: (owner: string, repo: string, runId: number) =>
    `https://github.com/${seg(owner)}/${seg(repo)}/actions/runs/${runId}`,
} as const;

/** `true` when the `Link` header announces a next page. */
export function hasNextLink(link: string | null): boolean {
  return link !== null && /<[^>]*>;\s*rel="next"/.test(link);
}
