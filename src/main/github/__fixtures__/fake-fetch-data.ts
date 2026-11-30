/**
 * Synthetic GitHub REST responses shaped after the public REST documentation. They use made-up
 * owners and repositories and contain no real token, client ID or personal data.
 */
export const repoFixture = {
  id: 1,
  name: 'spectral-amp',
  full_name: 'necro-test/spectral-amp',
  owner: { login: 'necro-test', id: 2, avatar_url: 'https://example.invalid/a.png' },
  description: 'A test repository.',
  private: false,
  fork: false,
  archived: false,
  stargazers_count: 7,
  forks_count: 1,
  open_issues_count: 2,
  language: 'TypeScript',
  updated_at: '2026-11-01T10:00:00Z',
  pushed_at: '2026-11-01T09:00:00Z',
  default_branch: 'main',
  size: 120,
  license: { spdx_id: 'MIT', name: 'MIT License' },
  url: 'https://api.github.com/repos/necro-test/spectral-amp',
};

export const searchFixture = {
  total_count: 45,
  incomplete_results: false,
  items: [repoFixture, { ...repoFixture, name: 'crypt-player', owner: { login: 'necro-test' } }],
};

export const branchesFixture = [
  { name: 'main', protected: true, commit: { sha: 'a1' } },
  { name: 'feature/eq', protected: false, commit: { sha: 'b2' } },
];

export const rootDirFixture = [
  { type: 'file', name: 'README.md', path: 'README.md', sha: 'r1', size: 40 },
  { type: 'dir', name: 'src', path: 'src', sha: 's1', size: 0 },
  { type: 'file', name: 'package.json', path: 'package.json', sha: 'p1', size: 300 },
  { type: 'dir', name: '.github', path: '.github', sha: 'g1', size: 0 },
  { type: 'submodule', name: 'vendor', path: 'vendor', sha: 'v1', size: 0 },
  // Hostile entries that must be dropped.
  { type: 'file', name: '..', path: '..', sha: 'x1', size: 1 },
  { type: 'file', name: 'evil', path: '../evil', sha: 'x2', size: 1 },
];

function base64(text: string): string {
  return Buffer.from(text, 'utf8')
    .toString('base64')
    .replace(/(.{60})/g, '$1\n');
}

export function fileFixture(path: string, text: string) {
  const name = path.split('/').at(-1) ?? path;
  return {
    type: 'file',
    name,
    path,
    sha: 'f1',
    size: Buffer.byteLength(text, 'utf8'),
    encoding: 'base64',
    content: base64(text),
  };
}

export const binaryFileFixture = {
  type: 'file',
  name: 'logo.png',
  path: 'logo.png',
  sha: 'b1',
  size: 6,
  encoding: 'base64',
  content: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]).toString('base64'),
};

export const largeFileFixture = {
  type: 'file',
  name: 'big.bin',
  path: 'big.bin',
  sha: 'l1',
  size: 5 * 1024 * 1024,
  encoding: 'none',
  content: '',
};

export const workflowsFixture = {
  total_count: 2,
  workflows: [
    { id: 11, name: 'CI', path: '.github/workflows/ci.yml', state: 'active' },
    { id: 12, name: 'Release', path: '.github/workflows/release.yml', state: 'active' },
  ],
};

function run(id: number, status: string, conclusion: string | null) {
  return {
    id,
    workflow_id: 11,
    name: 'CI',
    display_title: `Run ${id}`,
    head_branch: 'main',
    event: 'push',
    status,
    conclusion,
    run_number: id,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-11-01T10:05:00Z',
    html_url: `https://github.com/necro-test/spectral-amp/actions/runs/${id}`,
  };
}

export const runsFixture = {
  total_count: 5,
  workflow_runs: [
    run(1, 'queued', null),
    run(2, 'in_progress', null),
    run(3, 'completed', 'success'),
    run(4, 'completed', 'failure'),
    run(5, 'completed', 'cancelled'),
  ],
};

export const deviceCodeFixture = {
  device_code: 'test-device-code',
  user_code: 'WDJB-MJHT',
  verification_uri: 'https://github.com/login/device',
  expires_in: 900,
  interval: 5,
};

/** Clearly fake token used only by mocked device-flow tests. */
export const FAKE_TOKEN = 'test-token-not-real';
export const FAKE_CLIENT_ID = 'Iv1.testclientid0';
