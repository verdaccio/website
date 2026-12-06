---
id: provenance
title: 'Provenance of proxied packages'
sidebar_label: 'Proxied provenance'
description: 'Behind the experimental signatures flag, Verdaccio relays the provenance attestations of proxied packages. Publishing to Verdaccio with provenance is not supported yet.'
---

import AttestationsFlow from '@site/src/components/diagrams/AttestationsFlow';

A **provenance attestation** (`dist.attestations`) links the tarball of a published version
to the repository, the commit and the workflow that built it. It complements the
[registry signature](signatures.md): the signature says which tarball the registry serves,
the attestation says where that tarball was built. `npm audit signatures` verifies both.

Verdaccio supports provenance **for proxied packages only**: it relays the attestations its
uplinks hold, so they verify through the registry. It does not accept provenance for the
packages published to it; see [publishing with provenance](#publish).

:::caution
Relaying provenance is part of the experimental `signatures` flag, **7.x** only and not available in
**6.x**. It has no option of its own: [enable the flag](signatures.md#enabling) to use it.
The flag, the routes it registers or their behaviour may change in a future release.
:::

## Proxied packages {#proxied}

npm fetches attestation bundles from `GET /-/npm/v1/attestations/<name>@<version>` on the
registry it installed from, not from npmjs. Without the flag the route answers 404.

With the flag on, the route relays the bundle of a version from the uplink that proxies the
package, under the same `access` rules as `GET /<package>`. Attestations of proxied packages
then verify exactly as against registry.npmjs.org.

<AttestationsFlow />

## Publishing with provenance {#publish}

**Not supported yet.** Verdaccio relays the attestations of proxied packages, but it does
not accept them for the packages published to it.

`npm publish --provenance` builds the attestation on the client, in a supported CI system
(GitHub Actions, GitLab CI/CD), and sends it as a second attachment of the publish request,
a `<name>-<version>.sigstore` bundle next to the tarball. Against Verdaccio today:

| Step of the client                                    | What Verdaccio answers                             |
| ----------------------------------------------------- | -------------------------------------------------- |
| `GET /-/package/<name>/visibility`, before generating | 404, so npm asks for `--access public` to go on    |
| `PUT /<name>` with the tarball and the bundle         | 400 `unsupported registry call`; nothing is stored |
| `GET /-/npm/v1/attestations/<name>@<version>`         | 404 for a package published to Verdaccio           |

Publish without `--provenance` to a Verdaccio registry. The packages published to it are
covered by the [registry signature](signatures.md#signing) instead, which does not depend on
a CI system.

## Limitations {#limitations}

- **Proxied packages only.** Attestations are relayed from the uplink; see
  [publishing with provenance](#publish).
- **Chained registries.** A Verdaccio proxying another Verdaccio only gets attestations if
  the upstream one has the flag on.
- **Not verified by the registry.** Verdaccio relays the bundle as the uplink serves it; the
  signature chain is verified by the client.
