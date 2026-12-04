---
id: admin-cli
title: 'Admin CLI'
description: 'The alpha verdaccio-admin command: inspect, clean, check, copy and measure the storage of a Verdaccio registry from the command line.'
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

`verdaccio-admin` is a command line tool for the people who operate a registry. It is a
separate package, [`@verdaccio/admin-cli`](https://www.npmjs.com/package/@verdaccio/admin-cli),
and a separate binary from [`verdaccio`](cli.md), which only starts the server.

:::caution Alpha
The admin CLI is in **alpha**. It works on **7.x** only, it is published under the `next-9`
tag rather than `latest`, and its commands, options and output may change or be removed in
any release without a deprecation period. Every command prints a warning saying so. Try it
on a copy of your storage before relying on it, and keep a backup.
:::

## Installation {#installation}

Install the `next-9` tag; the `latest` tag of the package is a placeholder.

<Tabs groupId="package-manager">
<TabItem value="pnpm" label="pnpm" default>

```bash
pnpm add -g @verdaccio/admin-cli@next-9
```

</TabItem>
<TabItem value="npm" label="npm">

```bash
npm install -g @verdaccio/admin-cli@next-9
```

</TabItem>
</Tabs>

It needs Node.js 24 or newer, the same as Verdaccio 7.x, and should be the same release as
the registry it operates on.

## How it works {#how-it-works}

The CLI does not talk to a running registry over HTTP. It reads the same configuration file
as the server, loads the configured storage and authentication plugins, and works on the
storage directly.

```bash
verdaccio-admin storage stats --config /verdaccio/conf/config.yaml
```

| Option            | Description                                                                |
| ----------------- | -------------------------------------------------------------------------- |
| `--config` / `-c` | Configuration file; resolved like [`verdaccio --config`](cli.md) if absent |
| `--yes` / `-y`    | Skip the confirmation prompt, for scripts                                  |
| `--help` / `-h`   | Help of the CLI or of one command                                          |
| `--version`       | Version of the CLI                                                         |

Commands that change the storage ask for confirmation. Without a terminal they refuse to
run unless `--yes` is passed.

### Acting as a user {#operator}

`cache`, `view`, `doctor` and `sign` apply the [package access rules](packages.md) of the
configuration: a package is listed only if the operator has `access` to it and removed only
if the operator may `unpublish` it; `sign` only signs packages the operator may `publish`.
By default the operator is anonymous.

| Option          | Description                                                 |
| --------------- | ----------------------------------------------------------- |
| `--user` / `-u` | Log in as this user through the configured auth plugin      |
| `--password`    | Password for `--user`; prompted when omitted                |
| `--token`       | A JWT token of the registry, instead of `--user`/`password` |

`migrate`, `backup` and `stats` work on the whole storage and are governed by the
permissions of the file system instead.

## Storage commands {#storage}

| Command           | What it does                                                                             | Changes the storage |
| ----------------- | ---------------------------------------------------------------------------------------- | ------------------- |
| `storage cache`   | List the packages cached from uplinks, or remove them                                    | With `--clean`      |
| `storage view`    | Browse the cached packages interactively                                                 | On request          |
| `storage doctor`  | Find leftovers and inconsistencies, optionally fix                                       | With `--fix`        |
| `storage migrate` | Copy the storage and its database to another directory                                   | Writes the target   |
| `storage backup`  | Copy the storage to a new, empty location                                                | Writes the target   |
| `storage stats`   | Count packages and measure disk usage                                                    | No                  |
| `storage sign`    | Sign the versions published before a [signing key](provenance.md#signing) was configured | Yes                 |

### `storage cache` {#storage-cache}

Lists the packages that were cached from an uplink, with their number of versions and the
uplinks they came from. Packages published to the registry are never listed.

```bash
verdaccio-admin storage cache
verdaccio-admin storage cache --clean --dry-run   # preview
verdaccio-admin storage cache --clean             # asks for confirmation
```

`--clean` removes the cached packages the operator may unpublish; they are fetched again
from the uplink the next time a client asks for them.

### `storage view` {#storage-view}

An interactive browser of the cached packages: it shows the versions, uplinks and stale
download records of each entry and can delete one entry at a time. It needs a terminal.

```bash
verdaccio-admin storage view
```

### `storage doctor` {#storage-doctor}

Scans the storage and reports what should not be there or is missing:

| Problem                        | `--fix`     |
| ------------------------------ | ----------- |
| Temporary files left behind    | Removed     |
| Orphan tarballs, in no version | Removed     |
| Tarballs missing from disk     | Report only |
| Stale download records         | Report only |

```bash
verdaccio-admin storage doctor
verdaccio-admin storage doctor --fix
```

Without `--fix` nothing is changed.

### `storage migrate` {#storage-migrate}

Copies every package and the registry database to another directory, for example to move
the storage to a new disk.

```bash
verdaccio-admin storage migrate --to /new/storage
verdaccio-admin storage migrate --from /old/storage --to /new/storage --dry-run
```

| Option        | Description                                            |
| ------------- | ------------------------------------------------------ |
| `--to`        | Destination directory, required                        |
| `--from`      | Source directory; the configured storage by default    |
| `--overwrite` | Replace packages that already exist in the destination |
| `--dry-run`   | List what would be copied without copying              |

### `storage backup` {#storage-backup}

Copies the whole storage to a location that does not exist yet or is empty.

```bash
verdaccio-admin storage backup /backups/verdaccio-2026-12-03
```

Run `migrate` and `backup` with the registry stopped: a copy taken while packages are being
published can be inconsistent.

### `storage stats` {#storage-stats}

Prints how many packages the storage holds and how much disk space they use, and the number
of tarballs on disk.

```bash
verdaccio-admin storage stats
```

### `storage sign` {#storage-sign}

Signs the versions published to the registry that the active signing key has not signed
yet. It needs the `signatures` flag and a `security.signing.key`; the page on
[signatures and provenance](provenance.md#signing) explains what is signed and when to run
it.

```bash
verdaccio-admin storage sign --dry-run
verdaccio-admin storage sign --yes
```

It applies the `publish` rule of each package to the operator, never signs a tarball that
does not match the hashes of its manifest, and exits with code 1 when something could not
be signed.

## Limitations {#limitations}

- **File system storage.** `doctor`, `migrate`, `backup` and `stats` need the default file
  system storage. `cache` and `view` need a storage plugin that can list its packages. With
  another storage plugin the command stops with a message.
- **Not coordinated with a running registry.** Commands that remove or copy files do not
  pause the server. Prefer a maintenance window for anything other than the read-only
  commands.
- **Alpha.** There is no compatibility promise yet; pin the version you tested if you use it
  in scripts.

Feedback is welcome in [GitHub Discussions](https://github.com/verdaccio/verdaccio/discussions).
