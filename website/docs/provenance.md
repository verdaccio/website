---
id: provenance
title: 'Signatures and provenance'
description: 'The experimental signatures flag: verify proxied packages with npm audit signatures, sign the packages published to Verdaccio, and accept npm publish --provenance.'
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

A registry can attach two things to a published version: a **registry signature**
(`dist.signatures`) over the package name, version and tarball integrity, and a **provenance
attestation** (`dist.attestations`) that links the tarball to the repository, commit and
workflow that built it. `npm audit signatures` verifies both. With the `signatures` flag,
Verdaccio serves them for proxied packages, signs the packages published to it and accepts
`npm publish --provenance`.

:::caution
This is an experimental feature behind the `signatures` flag, **7.x** only and not
available in **6.x**. It is off by default, and the flag, the routes it registers, the
`security.signing` section or their behaviour may change in a future release. See
[feature flags](config.md#experiments).
:::

## Enabling it {#enabling}

```yaml
flags:
  signatures: true

security:
  signing:
    key: /verdaccio/conf/signing-key.pem
```

`security.signing` is optional: without it Verdaccio only relays what its uplinks sign.
The key path is relative to the configuration file. The configuration is read at startup;
restart the registry after changing it. A key that cannot be read, that is not an EC P-256
key in PEM format, or whose `expires` date has passed stops the registry at startup instead
of serving unsigned packages; the error names the option that failed, for example
`security.signing.previous[0].key`.

### Checking that it works {#checking}

Three checks, from the registry to the client.

**The key is loaded.** At startup the registry logs the id of the active key:

```text
info --- registry signing key loaded SHA256:bMQLpMif...AnpPQ
```

**The key is served.** The registry's own key comes first, ahead of the uplink keys. An
`expires` of `null` means the key has no expiry date:

```bash
curl -s http://localhost:4873/-/npm/v1/keys
```

```text
{
  "keys": [
    { "expires": null, "keyid": "SHA256:bMQLpMif...AnpPQ", ... },
    { "expires": "2025-01-29T00:00:00.000Z", "keyid": "SHA256:jl3bwswu...1kzA", ... },
    { "expires": null, "keyid": "SHA256:DhQ8wR5A...C7U", ... }
  ]
}
```

**A client verifies it.** Publish a package, install it from the registry together with one
that comes from the uplink, and audit the project:

<Tabs groupId="package-manager">
<TabItem value="pnpm" label="pnpm" default>

```bash
pnpm audit signatures
```

</TabItem>
<TabItem value="npm" label="npm">

```bash
npm audit signatures
```

</TabItem>
</Tabs>

```text
3 packages have verified registry signatures
```

npm also warns that fetching the keys through TUF failed and that it asks the registry
directly. That is expected: TUF is only used for registry.npmjs.org.

If the second check only lists the uplink keys, the registry did not read the signing
configuration:

| Startup log                                                      | Cause                                                           |
| ---------------------------------------------------------------- | --------------------------------------------------------------- |
| `security.signing is ignored while flags.signatures is disabled` | The flag is off                                                 |
| Neither that warning nor `registry signing key loaded`           | `security` is not a top-level section of the configuration file |

The second case is silent because YAML gives no error: a `security` block indented under
another section, such as `server`, is read as part of that section and never reaches the
signing code. Check that `security:` starts at the first column.

## How it works {#how-it-works}

A registry signature is a statement by the registry: _this is the tarball I serve for this
name and version_. It is not a statement about who wrote the package. Three pieces make it
verifiable, and all three come from the registry the package is installed from:

| Piece       | Where it lives                       | What it is                                                     |
| ----------- | ------------------------------------ | -------------------------------------------------------------- |
| Integrity   | `dist.integrity` of the version      | The sha512 of the tarball                                      |
| Signature   | `dist.signatures` of the version     | `{ keyid, sig }`: an ECDSA P-256 signature and the key it used |
| Signing key | `GET /-/npm/v1/keys` on the registry | The public keys, each with its `keyid` and optional `expires`  |

The signed message is the text `<name>@<version>:<integrity>`, nothing else. For a package
`my-lib` at `1.0.0` it looks like this, and the result is stored in the version:

```text
my-lib@1.0.0:sha512-1nEqB1SDvmdZEfSU6ISR7bz3Mp1R6DTPcBS+lcyXZuxy8OQqBhc1WzZ7zwo6MpI06Tn7k3Old1oGVBMwoANw6A==
```

```json
"dist": {
  "integrity": "sha512-1nEqB1SD...oANw6A==",
  "signatures": [{ "keyid": "SHA256:48YNQPTq...CTpY", "sig": "MEUCIBhhsCcs...sgCIg=" }]
}
```

### What a signature covers {#what-is-signed}

| Covered by the signature                                         | Not covered                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| The tarball, through its sha512: one changed byte invalidates it | The rest of the packument: dependencies, scripts, README, dist-tags |
| The package name: a signature cannot be reused under another one | Later metadata changes, such as a deprecation or a change of owners |
| The version                                                      | Who wrote or built the package; that is [provenance](#publish)      |

In short, a signature says: _for this name and this version, the tarball is the one with
this hash_. It is what lets a client detect a tarball replaced in the storage or on the
way, not a review of what the package does.

### Which packages Verdaccio signs {#which-packages}

**Verdaccio signs only the versions that are published to it.** It never signs what it
proxies or caches from an uplink.

| Package                                             | Signed by                                         | Verified with                       |
| --------------------------------------------------- | ------------------------------------------------- | ----------------------------------- |
| Published to Verdaccio (`npm publish`)              | Verdaccio, at publish time                        | The Verdaccio key                   |
| Published before the key was configured             | Nobody, until `verdaccio-admin storage sign` runs | The Verdaccio key, once signed      |
| Proxied or cached from an uplink that signs (npmjs) | The uplink; Verdaccio keeps its signature as is   | The uplink key, relayed by the flag |
| Proxied or cached from an uplink that does not sign | Nobody                                            | Nothing: reported as missing        |

Signing a proxied package with the Verdaccio key would vouch for code the registry did not
publish, and would replace a signature that can be checked against its origin with one that
only says the package went through this server. For the same reason, a private package
that also has a `proxy` keeps the two kinds apart: the versions published locally are
signed by Verdaccio, the versions merged from the uplink keep the signature of the uplink.

If an uplink is a registry that does not sign its packages, such as another private
registry, `npm audit signatures` reports them as missing a registry signature and exits
with 1 while the flag is on. Verdaccio cannot fix that from the proxy side; the packages
have to be signed where they are published.

### Verifying {#verifying}

`npm audit signatures` and `pnpm audit signatures` run the same check for every installed
package. They ask for the keys **the registry they installed from**, never npmjs directly,
and pick the key by its `keyid`:

```mermaid
sequenceDiagram
    autonumber
    participant C as npm / pnpm
    participant V as Verdaccio
    participant U as Uplink (npmjs)

    C->>V: GET /-/npm/v1/keys
    V->>U: GET /-/npm/v1/keys (cached for an hour)
    U-->>V: keys of the uplink
    V-->>C: Verdaccio key first, then the uplink keys
    loop every installed package
        C->>V: GET packument
        V-->>C: dist.integrity, dist.signatures, time
        Note over C: find the key with the keyid of the signature
        Note over C: verify sig over name@version:integrity
        Note over C: compare the key expiry with the publish time
    end
    C-->>C: verified, missing or invalid
```

A package published to Verdaccio carries the signature of the Verdaccio key; a proxied
package carries the signature its uplink gave it. Both keys are in the same response, so a
project that mixes private and public packages verifies in one run.

This is also why the flag alone is not enough for a registry that hosts packages. Once a
registry serves keys, the client expects every package from it to be signed, and reports an
unsigned one as `missing registry signature`:

| Registry configuration           | Proxied packages                        | Packages published to Verdaccio          |
| -------------------------------- | --------------------------------------- | ---------------------------------------- |
| Flag off                         | Command aborts (`EMISSINGSIGNATUREKEY`) | Not audited: the registry serves no keys |
| Flag on, no `security.signing`   | Verified                                | Missing registry signature, exit code 1  |
| Flag on, with `security.signing` | Verified                                | Verified                                 |

### Signing on publish {#signing-on-publish}

With a signing key configured, Verdaccio signs each version at the moment it is published.
It does not trust the integrity declared by the client: it hashes the tarball it received.

```mermaid
sequenceDiagram
    autonumber
    participant C as npm publish
    participant V as Verdaccio
    participant S as Storage

    C->>V: PUT package (tarball, dist.integrity, dist.shasum)
    Note over V: hash the received tarball (sha512 and sha1)
    alt the client declared another integrity or shasum
        V-->>C: 400, nothing is stored
    else they match, or the client sent none
        Note over V: dist.integrity = computed hash
        Note over V: sign name@version:integrity with the private key
        Note over V: dist.signatures = [{ keyid, sig }]
        V->>S: store manifest and tarball
        V-->>C: 201 created
    end
```

The private key never leaves the server and is only read at startup. What is public is the
key id and the public key, both derived from it and served on `/-/npm/v1/keys`.

### Signing what was already published {#signing-existing}

Versions published before the key existed have no signature. `verdaccio-admin storage sign`
goes through the published packages and decides, version by version:

```mermaid
flowchart TD
    A["version of a package in the storage"] --> B{"published to this registry?"}
    B -->|"no, cached from an uplink"| K(["left as is: keeps the uplink signature"])
    B -->|yes| C{"has a valid signature of the active key?"}
    C -->|yes| S(["skipped"])
    C -->|no| D["read the tarball from the storage and hash it"]
    D --> E{"matches the integrity and shasum of the manifest?"}
    E -->|no| R(["reported, not signed, exit code 1"])
    E -->|yes| F["set dist.integrity, sign, store dist.signatures"]
    F --> G(["signed"])
```

The refusal in the middle is deliberate: a tarball that no longer matches its manifest is
exactly what a signature exists to expose, so the command reports it instead of covering
it with a fresh signature.

## Proxied packages {#proxied}

npm resolves signing keys **by registry host**: against Verdaccio it asks Verdaccio, not
npmjs, for `GET /-/npm/v1/keys`, and fetches attestation bundles from
`GET /-/npm/v1/attestations/<name>@<version>` on the registry it installed from. Without
the flag both routes answer 404 and the command aborts with `EMISSINGSIGNATUREKEY`.

With the flag on, `/-/npm/v1/keys` returns the signing keys of every configured uplink,
merged by key id and cached for an hour, and the attestations route relays the bundle of a
version from the uplink that proxies the package, under the same `access` rules as
`GET /<package>`. Proxied packages then verify exactly as against registry.npmjs.org.

Verdaccio never signs a proxied package: it keeps the uplink's signature, or none. See
[which packages Verdaccio signs](#which-packages).

## Packages published to Verdaccio {#signing}

npm treats a registry that publishes keys as one whose packages are all signed, so once the
flag is on every unsigned local package is reported as `missing registry signature` and
`npm audit signatures` exits with 1. `security.signing.key` is what makes them pass.

Generate an EC P-256 private key and point `security.signing.key` at it:

```bash
openssl ecparam -name prime256v1 -genkey -noout -out signing-key.pem
```

With the key configured, every version received by `npm publish`:

- gets a `dist.integrity` and a `dist.shasum` computed by Verdaccio from the tarball. A
  publish that declares a different sha512 or shasum is rejected with a 400 and nothing is
  stored. An `integrity` that lists several hashes is accepted when it includes the right
  sha512, and only that sha512 is kept;
- is rejected with a 400 as well when the name, the version or the tarball file name in the
  version metadata do not match the package being published, since those are what the
  signature vouches for;
- gets a `dist.signatures` entry over `<name>@<version>:<integrity>`, signed with the key.
  Signatures sent by the client are discarded, and later changes to a version, such as a
  deprecation, cannot replace the stored one.

Versions approved from [staged publishing](staged-publishing.md) go through the same
checks and are signed when they are approved.

Without `security.signing.key`, or with the flag off, a publish is stored as the client
sent it.

The public key is served by `/-/npm/v1/keys` ahead of the uplink keys. Its `keyid` is the
SSH fingerprint of the key, the same convention npmjs uses, so `ssh-keygen -lf` on the
public key shows the id npm will report.

Versions published before the key existed are signed with the admin CLI, which also
sets their `integrity`:

```bash
verdaccio-admin storage sign --dry-run   # list what would be signed
verdaccio-admin storage sign             # asks for confirmation, --yes skips it
```

It reads the same configuration as the registry (`--config`) and signs only versions
published to this Verdaccio, in packages the operator may `publish` (`--user`/`--token`,
anonymous otherwise). A version that already has a valid signature of the active key is
skipped, so the command can be run again at any time; publication dates, tags and the rest
of the metadata are left as they were. Each package is read, checked and written under its
storage lock.

It never signs a tarball that is missing or whose stored `integrity` or `shasum` does not
match its contents: those versions are reported and left unsigned, which is what a
signature is for. The command exits with code 1 when any version could not be signed, when
a package was skipped for lack of publish permission, or when the confirmation is declined;
the other versions are still signed.

Do it before the registry starts serving keys: stop the registry, back up the storage, add
the configuration, run `storage sign --dry-run` and then `storage sign`, fix whatever it
reports, and start the registry. Until the older versions are signed,
`npm audit signatures` reports them as missing a registry signature.

### Key rotation {#rotation}

Give the active key an `expires` date and keep the retired ones under `previous`:

```yaml
security:
  signing:
    key: /verdaccio/conf/signing-2026.pem
    expires: '2027-12-31T00:00:00.000Z'
    previous:
      - key: /verdaccio/conf/signing-2025.pem
        expires: '2026-12-31T00:00:00.000Z'
```

Previous keys are only published in `/-/npm/v1/keys`, never used to sign, so the public key
file is enough for them (`openssl pkey -in signing-2025.pem -pubout`). npm compares a
key's `expires` with the publish date of each version, so what was signed with a retired
key stays valid without re-signing. To drop a key for good, run `storage sign` to re-sign
with the active one and remove it from `previous`.

`expires` is a UTC timestamp such as `2027-12-31T00:00:00Z`. It is a hard limit for the
active key: Verdaccio does not start with an expired active key, and if the key expires
while the registry is running every publish is refused with a 503 until a new key is
configured and the registry restarted. Rotate before that date.

### Changing the key or turning the flag off {#changing}

Nothing is re-signed automatically: the key is read at startup and stored signatures are
only rewritten by `storage sign`. What a change does to `npm audit signatures`:

| Change                                    | New publishes                  | Versions already signed                                                                     |
| ----------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------- |
| New `key`, old one moved to `previous`    | Signed with the new key        | Keep verifying with the old key                                                             |
| New `key`, old one dropped                | Signed with the new key        | Fail: their key is no longer served. Run `storage sign` to re-sign them                     |
| `security.signing` removed, flag still on | Unsigned, reported as missing  | Fail: their key is no longer served                                                         |
| Flag turned off                           | Stored as the client sent them | Kept in the storage but no key is served, so the command aborts with `EMISSINGSIGNATUREKEY` |

Installing and publishing are not affected by any of these; only the audit command is.
Turning the flag back on with the same key makes the stored signatures verify again.

## Publishing with provenance {#publish}

`npm publish --provenance` (and `yarn npm publish --provenance`) sends two attachments: the
tarball and a `.sigstore` bundle with the attestation. Verdaccio checks that the statement's
subject is the published `<name>@<version>` with the tarball's sha512, stores the bundle
next to the tarball through the storage plugin, and sets `dist.attestations` to its own
`/-/npm/v1/attestations/<name>@<version>` route, which serves the bundle in the same format
as npmjs. The signature chain of the bundle is not verified by the registry; npm does that
on `audit signatures`.

`GET /-/package/<name>/visibility` reports a package as public when its `access` includes
`$all`, so npm does not require `--access public` to generate provenance.

Provenance is only generated by npm in a supported CI system (GitHub Actions, GitLab CI/CD);
elsewhere `--provenance` fails on the client before reaching the registry.

## Limitations {#limitations}

- **Chained registries.** A Verdaccio proxying another Verdaccio only gets keys and
  attestations if the upstream one has the flag on.
- **Key cache.** Uplink keys are cached for an hour; a key rotated upstream can take up to an
  hour to appear. The registry's own keys are read at startup and always served, also when
  an uplink cannot be reached.
- **One key file for all instances.** The key is not generated or stored by Verdaccio; in a
  multi-instance deployment every instance must read the same file, as with a TLS
  certificate.
