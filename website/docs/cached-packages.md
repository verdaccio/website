---
id: cached-packages
title: 'Cached packages in the web UI'
description: 'List the packages cached from uplinks next to your private packages on the web UI home page, with the cachedPackages feature flag.'
---

The home page of the [web UI](web.md) lists only the packages published to your
registry. Packages that Verdaccio [caches from an uplink](caching.md), such as
npmjs, are not shown there.

With the `cachedPackages` flag, the home page lists both, and each package has a
badge that says where it comes from:

| Badge       | Meaning                    |
| ----------- | -------------------------- |
| **Private** | Published to this registry |
| **Cached**  | Stored here from an uplink |

:::info Available from 7.x — test it on 9.x
This feature ships in Verdaccio **7.x** and later. It is **not** available in
**6.x**, which does not receive new features.

To try it today, use the **9.x experimental** line, which is where it lands
first:

```bash
npm install -g verdaccio@next-9
# or
docker pull verdaccio/verdaccio:nightly-master
```

Experimental releases are **not production-ready** and are meant for testing and
early feedback. Node.js `>= 24` is required.
:::

:::caution
This is an experimental feature behind the `cachedPackages` flag. It is off by
default, and the flag, its endpoint or its behaviour may change in a future
release. See [feature flags](config.md#experiments).
:::

## Enable it {#enable}

```yaml
flags:
  cachedPackages: true
```

Restart Verdaccio after changing the flag. Installing and publishing packages
work the same with the flag on or off.

## Storage requirements {#storage}

The default file system storage and the `verdaccio-memory` plugin support this
feature.

Other [storage plugins](plugins.md) must implement the `search` method and return
the cached packages from it, not only the published ones. With a plugin that does
not, the page shows your private packages and no cached ones.

## Browsing the list {#browsing}

In the default order, private packages come first, followed by the cached ones, which
load 50 at a time as you scroll.

- **Filters and sorting only cover what is loaded.** The
  [bar above the list](web.md#package-list) does not look at cached packages that have not been loaded yet. Select
  **Load more packages** to extend the list while a filter is active.
- **A page can be empty.** If you cannot access any of the packages it covers,
  select **Load more packages** to continue.
- **Failed requests can be retried** without losing the packages already on
  screen.

## Who can see a cached package {#access}

The list follows the `access` rules of the [`packages`](packages.md) section, the
same as the rest of the web UI. Permissions are checked on every request, so
signing in or out changes what the list shows. When the web login is disabled, the
list shows what an anonymous user can access.

[Filter plugins](plugins.md#filter-configuration) also apply: the version displayed is the
`latest` one after filtering, and a package without it is not listed.

## How fresh the list is {#freshness}

Verdaccio reads the names of the cached packages in the background when it starts,
and reads the details of each package only when someone reaches it in the list.

- Packages cached, published or removed through the same Verdaccio process are
  updated right away. Reload the page to see them.
- When several instances share one storage, changes made by the others can take up
  to five minutes to appear in the list, and up to one hour for the details of a
  package already listed.

Each process keeps the details of up to 50,000 packages in memory.

## Endpoint {#endpoint}

The web UI reads the list from this endpoint, which exists only while the flag is
on:

```
GET /-/verdaccio/data/packages/cached?limit=50
```

| Parameter | Description                                                     |
| --------- | --------------------------------------------------------------- |
| `limit`   | Packages per page. Default `50`, maximum `100`                  |
| `after`   | The `next` value of the previous page. Omit it on the first one |

The response has the `packages` of the page and `next`, which is `null` on the last
page. Treat `next` as an opaque value: pass it back unchanged, URL-encoded, and do
not build your own. An empty `packages` array does not mean the end of the list;
continue until `next` is `null`.
