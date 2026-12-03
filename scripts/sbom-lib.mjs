// Pure CycloneDX 1.6 SBOM builder for NecroAmp (no filesystem, git or process access), so it can be unit tested.
// Input: the output of "pnpm list --prod --depth Infinity --json" and "pnpm licenses list --prod --json".
// Output: a deterministic CycloneDX 1.6 JSON string. Same inputs always give byte-identical output.
import { createHash } from 'node:crypto';
import { Enums, Models, SPDX, Serialize, Spec } from '@cyclonedx/cyclonedx-library';
import { PackageURL } from 'packageurl-js';

export const SBOM_SPEC = Spec.Spec1dot6;

/** Deterministic urn:uuid (RFC 4122 layout, version 5 style) derived from the source commit. */
export function serialNumberFromCommit(commit) {
  const h = createHash('sha256').update(`necroamp-sbom:${commit}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `urn:uuid:${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

function npmPurl(name, version) {
  const scoped = name.startsWith('@');
  const [namespace, base] = scoped ? name.slice(1).split('/') : [undefined, name];
  return new PackageURL(
    'npm',
    namespace === undefined ? undefined : `@${namespace}`,
    base,
    version,
  );
}

function makeLicense(id) {
  if (SPDX.isSupportedSpdxId(id)) return new Models.SpdxLicense(id);
  if (/^\(?[A-Za-z0-9.+-]+( (OR|AND|WITH) [A-Za-z0-9.+-]+)+\)?$/.test(id)) {
    return new Models.LicenseExpression(id);
  }
  return new Models.NamedLicense(id);
}

/** Flattens the pnpm dependency tree into unique name@version nodes with their direct dependency edges. */
export function flattenInventory(inventory) {
  const nodes = new Map();
  const roots = [];
  const visit = (deps) => {
    const refs = [];
    for (const [name, dep] of Object.entries(deps ?? {})) {
      const key = `${name}@${dep.version}`;
      refs.push(key);
      let node = nodes.get(key);
      if (node === undefined) {
        node = { name, version: dep.version, depends: new Set() };
        nodes.set(key, node);
      }
      for (const child of visit(dep.dependencies)) node.depends.add(child);
    }
    return refs;
  };
  const project = inventory[0] ?? {};
  for (const ref of visit(project.dependencies)) roots.push(ref);
  return { nodes, roots, project };
}

/**
 * @typedef {object} DemoTrack
 * @property {string} id
 * @property {string} title
 * @property {string} artist
 * @property {string} sourceUrl
 * @property {string} licenceUrl
 * @property {string} originalSha256 SHA-256 of the distributed file (tracks are copied unmodified, only renamed)
 * @property {string} distributedFileName
 * @property {string} format
 */

/**
 * @param {object} input
 * @param {Array<object>} input.inventory parsed "pnpm list --prod --depth Infinity --json"
 * @param {Record<string, Array<{name: string, versions: string[], author?: string, homepage?: string}>>} input.licenses
 *   parsed "pnpm licenses list --prod --json" (license id -> packages)
 * @param {{name: string, version: string, license: string, homepage?: string}} input.app
 * @param {{name: string, version: string, license: string}} input.electron
 * @param {string} input.commit source commit (40 hex characters)
 * @param {number} input.sourceDateEpoch seconds since the epoch
 * @param {string} input.toolVersion version of @cyclonedx/cyclonedx-library
 * @param {Array<DemoTrack>} [input.demoTracks] bundled demo music tracks (docs/demo-music/provenance.json "tracks")
 */
export function buildSbomJson({
  inventory,
  licenses,
  app,
  electron,
  commit,
  sourceDateEpoch,
  toolVersion,
  demoTracks = [],
}) {
  const licenseOf = new Map();
  for (const [id, packages] of Object.entries(licenses)) {
    for (const pkg of packages) {
      for (const version of pkg.versions) {
        licenseOf.set(`${pkg.name}@${version}`, { id, author: pkg.author, homepage: pkg.homepage });
      }
    }
  }
  const { nodes, roots } = flattenInventory(inventory);
  const bom = new Models.Bom();
  bom.serialNumber = serialNumberFromCommit(commit);
  bom.metadata.timestamp = new Date(sourceDateEpoch * 1000);
  const tool = new Models.Component(Enums.ComponentType.Library, 'cyclonedx-library', {
    group: '@cyclonedx',
    version: toolVersion,
    bomRef: `tool-cyclonedx-library@${toolVersion}`,
  });
  bom.metadata.tools.components.add(tool);

  const appComponent = new Models.Component(Enums.ComponentType.Application, app.name, {
    version: app.version,
    bomRef: `pkg:npm/${app.name}@${app.version}`,
    purl: npmPurl(app.name, app.version),
    licenses: new Models.LicenseRepository([makeLicense(app.license)]),
    description: `Source commit ${commit}`,
  });
  if (app.homepage !== undefined) {
    appComponent.externalReferences.add(
      new Models.ExternalReference(app.homepage, Enums.ExternalReferenceType.Website),
    );
  }
  bom.metadata.component = appComponent;

  const refs = new Map();
  const make = (type, name, version, license, extra = {}) => {
    const purl = npmPurl(name, version);
    const component = new Models.Component(type, name, {
      version,
      bomRef: purl.toString(),
      purl,
      scope: Enums.ComponentScope.Required,
      licenses: new Models.LicenseRepository(license === undefined ? [] : [makeLicense(license)]),
      ...extra,
    });
    bom.components.add(component);
    refs.set(`${name}@${version}`, component);
    return component;
  };
  for (const [key, node] of nodes) {
    const lic = licenseOf.get(key);
    const component = make(Enums.ComponentType.Library, node.name, node.version, lic?.id);
    if (lic?.author) component.author = lic.author;
    if (lic?.homepage) {
      component.externalReferences.add(
        new Models.ExternalReference(lic.homepage, Enums.ExternalReferenceType.Website),
      );
    }
  }
  // Electron is a devDependency used by the packager, but its runtime (Chromium, Node.js) ships in every installer.
  const electronComponent = make(
    Enums.ComponentType.Framework,
    electron.name,
    electron.version,
    electron.license,
    {
      description:
        'Electron runtime bundled in every installer. It carries Chromium and Node.js and ships its own LICENSE and LICENSES.chromium.html.',
    },
  );
  const linkAll = (target, keys) => {
    for (const k of keys) {
      const dep = refs.get(k);
      if (dep !== undefined) target.dependencies.add(dep.bomRef);
    }
  };
  linkAll(appComponent, roots);
  appComponent.dependencies.add(electronComponent.bomRef);
  for (const [key, node] of nodes) linkAll(refs.get(key), node.depends);

  // Bundled demo music (resources/demo-music): audio data, not code. Each track is CC0 1.0 per its uploader's declaration.
  for (const track of demoTracks) {
    const bomRef = `demo-music:${track.id}`;
    const data = new Models.Component(Enums.ComponentType.Data, track.title, {
      bomRef,
      version: track.originalSha256.slice(0, 12),
      author: track.artist,
      scope: Enums.ComponentScope.Required,
      licenses: new Models.LicenseRepository([makeLicense('CC0-1.0')]),
      hashes: new Models.HashDictionary([[Enums.HashAlgorithm['SHA-256'], track.originalSha256]]),
      description: `Demo music track ${track.distributedFileName} (${track.format}), shipped in resources/demo-music and in necroamp-demo-music.zip.`,
    });
    data.externalReferences.add(
      new Models.ExternalReference(track.sourceUrl, Enums.ExternalReferenceType.Website),
    );
    data.externalReferences.add(
      new Models.ExternalReference(track.licenceUrl, Enums.ExternalReferenceType.License),
    );
    bom.components.add(data);
    appComponent.dependencies.add(data.bomRef);
  }

  const serializer = new Serialize.JsonSerializer(new Serialize.JSON.Normalize.Factory(SBOM_SPEC));
  return `${serializer.serialize(bom, { sortLists: true, space: 2 })}\n`;
}
