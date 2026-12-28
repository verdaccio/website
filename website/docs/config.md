---
id: configuration
title: 'Configuration File'
description: 'The config.yaml reference: storage, authentication, uplinks, package access, the token secret, server and security settings, notifications, logging, filters and feature flags.'
---

This file is the cornerstone of Verdaccio where you can modify the default behaviour, enable plugins and extend features.

A default configuration file `config.yaml` is created the very first time you run `verdaccio`. You can find the most recent version of the default configuration [here](https://github.com/verdaccio/verdaccio/blob/master/packages/config/src/conf/default.yaml).

## Default Configuration {#default-configuration}

The default configuration has support for **scoped** packages and allows any user to **access** all packages, but only authenticated users to **publish** or **unpublish**.

```yaml
storage: ./storage

auth:
  htpasswd:
    file: ./htpasswd

uplinks:
  npmjs:
    url: https://registry.npmjs.org/

packages:
  '@*/*':
    access: $all
    publish: $authenticated
    unpublish: $authenticated
    proxy: npmjs
  '**':
    access: $all
    publish: $authenticated
    unpublish: $authenticated
    proxy: npmjs

middlewares:
  audit:
    enabled: true

log:
  type: stdout
  format: pretty
  level: http
```

## Sections {#sections}

The following sections explain what each property means and their different options.

### Storage {#storage}

Is the location of the default storage. **Verdaccio is by default based on local file system**.

```yaml
storage: ./storage
```

> The environment variable `VERDACCIO_STORAGE_PATH` can be used to replace the location of the storage (only for the default storage; it does not apply to plugins unless they implement it independently).

### The `.verdaccio-db` database {#.verdaccio-db}

The tiny database is used to store private packages published by the user. The database is based on a JSON file that contains
the list of private packages published and the secret token used for the token signature.
It is created automatically when starting the application for the first time.

The location of the database is based on the `config.yaml` folder location, for instance:

If the `config.yaml` is located in `/some_local_path/config.yaml`, the database will be created in `/some_local_path/storage/.verdaccio-db`.

:::info

For users who have been using Verdaccio for an extended period and the `.verdaccio-db` file already exist the secret
may be **64 characters** long. However, for newer installations, the length will be generated as **32 characters** long.

The secret **must be exactly 32 characters** on every supported version. What happens when
it is not depends on the line:

- On **7.x**, the application **fails to start**, with `Invalid storage secret key length,
must be 32 characters long but is N`.
- On **6.x**, the default is to **silently generate a new secret instead of failing**,
  because `security.api.migrateToSecureLegacySignature` defaults to `true` there. The
  registry starts, but **every token issued with the old secret stops working**. Set that
  property to `false` if you would rather have 6.x fail loudly and fix the secret
  yourself.

#### How to upgrade the token secret at the storage?

:warning: **If the secret is updated will invalidate all previous generated tokens.**

##### Option 1: Manually

Go to the [storage location](cli.md) and edit manually the secret to be 32 characters long.

##### Option 2: Automatically

The `migrateToSecureLegacySignature` property is used to generate a new secret token if the length is 64 characters.

```
security:
  api:
    migrateToSecureLegacySignature: true
```

The token will be automatically updated to 32 characters long and the application will start without any issues.
The property won't have any other effect on the application and could be removed after the secret is updated.

:::

_The `.verdaccio-db` file database is only available if user does not use a custom storage_, by default verdaccio uses a tiny database to store private packages the `storage` property is defined in the `config.yaml` file.
The location might change based on your operating system. [Read the CLI section](cli.md) for more details about the location of files.

The structure of the database is based in JSON file, for instance:

```json
{
  "list": ["package1", "@scope/pkg2"],
  "secret": "secret_token_32_characters_long"
}
```

- `list`: Is an array with the list of the private packages published, any item on this list is considered being published by the user.
- `secret`: The secret field is used for the token signature and verification, either for _JWT_ or legacy token signature.

### Plugins {#plugins}

Is the location of the plugin directory. Useful for Docker/Kubernetes-based deployments.

```yaml
plugins: ./plugins
```

### Authentication {#authentication}

The authentication setup is done here. The default auth is based on `htpasswd` and is built in. You can modify this behaviour via [plugins](plugins.md). For more information about this section read the [auth page](auth.md).

```yaml
auth:
  htpasswd:
    file: ./htpasswd
    max_users: 1000
```

### Token signature {#token}

The default token signature is based on the Advanced Encryption Standard (AES) with the algorithm `aes-256-ctr`, known as _legacy_. It's important to note that legacy tokens are not designed to expire. If expiration functionality is needed, it is recommended to use _JSON Web Tokens (JWT)_ instead.

### Security {#security}

The security block permits customization of the token signature with two options. The configuration is divided into
two sections, `api` and `web`. When using JWT on `api`, it must be defined; otherwise, the legacy token signature (`aes-256-ctr`) will be utilized.

#### How to the token is generated?

The token signature requires a **secret token** generated by custom plugin that creates the `.verdaccio-db` database or in case a custom storage is used,
the secret token is fetched from the plugin implementation itself. In any case the _secret token_ is required to start the application.

#### Legacy Token Signature

The `legacy` property is used to enable the legacy token signature. **By default is enabled**. The legacy feature only applies to the API, the web UI uses JWT by default.

:::info `migrateToSecureLegacySignature` is **6.x** only
`security.api.migrateToSecureLegacySignature` exists **only on 6.x**, where it defaults to
**`true`**: a stored secret whose length is not 32 characters is replaced with a freshly
generated one at startup, which **invalidates every previously issued token**. Set it to
`false` to get a startup error instead and migrate on your own terms.

The property was **removed in 7.x**, where a secret of the wrong length is always a
startup error. Older releases needed it because the legacy signature used
`crypto.createDecipher`, deprecated as `[DEP0106]`; every supported version now uses
`createDecipheriv` with a 256-bit key, which is why the length is strict.

:::

```yaml
security:
  api:
    legacy: true # by default is true even if this section is not defined
```

#### Basic login {#basic-login}

:::info Available from 7.x
Ships in **7.x** and later. **Not available in 6.x**, which accepts HTTP Basic authentication on every
route and has no such option.
:::

Verdaccio 7 no longer accepts `Authorization: Basic` on the API: only Bearer tokens are valid. The one
exception is the login routes, `GET` and `PUT /-/user/org.couchdb.user:<name>`. When the account
already exists, the client receives `409` from the `PUT` and retries with the credentials in a Basic
header (`npm login` on the second `PUT`, `yarn npm login` on the `GET` as well). `pnpm login` sends it on
a single `PUT`, also when the user does not exist yet. Without the exception none of them could obtain
a token from the CLI.

`basicLogin` controls that exception. It is **enabled by default**; the password is checked behind the same
rate limit and [two-factor](two-factor-authentication.md) challenge as any other login, and every other
route keeps answering `401` to a Basic header.

```yaml
security:
  api:
    basicLogin: false # by default is true even if this section is not defined
```

With `basicLogin: false`, `npm login` for an existing user fails with `401` and `need: Bearer`. Users
then obtain a token through the [web login](web-login.md) flow or from the web UI, and the `.npmrc` uses
`_authToken`.

#### JWT Token Signature

To enable a new [JWT (JSON Web Tokens)](https://jwt.io/) signature, the `jwt` block needs to be added to the `api` section; `jwt` is utilized by default in `web`.

By using the JWT signature is also possible to customize the [signature](https://github.com/auth0/node-jsonwebtoken#jwtsignpayload-secretorprivatekey-options-callback) and the token [verification](https://github.com/auth0/node-jsonwebtoken#jwtverifytoken-secretorpublickey-options-callback) with your own properties.

```yaml
security:
  api:
    jwt:
      sign:
        expiresIn: 29d
      verify:
        someProp: [value]
  web:
    sign:
      expiresIn: 1h # 1 hour by default
    verify:
      someProp: [value]
```

### Server {#server}

A set of properties to modify the behavior of the server application, specifically the API (Express.js).

> You can specify HTTP/1.1 server keep alive timeout in seconds for incoming connections.
> A value of 0 makes the http server behave similarly to Node.js versions prior to 8.0.0, which did not have a keep-alive timeout.
> WORKAROUND: Through given configuration you can workaround following issue https://github.com/verdaccio/verdaccio/issues/301. Set to 0 in case 60 is not enough.

```yaml
server:
  keepAliveTimeout: 60
```

#### Legacy auth cache {#legacy-auth-cache}

Available since Verdaccio `6.10.0`.

The `legacyAuthCache` option caches successful legacy token authentication results for a short period of time. This avoids running password verification through the authentication plugin for every request that reuses the same legacy bearer token.

The cache is disabled by default. Enable it only when you accept that changed or revoked credentials may remain valid until the cached entry expires.

```yaml
server:
  legacyAuthCache:
    enabled: true
    ttlMs: 15000
    maxEntries: 1000
```

| Property   | Type    | Required | Default | Description                                              |
| ---------- | ------- | -------- | ------- | -------------------------------------------------------- |
| enabled    | boolean | No       | false   | Enables the legacy token authentication cache.           |
| ttlMs      | number  | No       | 15000   | Time in milliseconds before a cached validation expires. |
| maxEntries | number  | No       | 1000    | Maximum number of cached legacy tokens.                  |

#### Dotfile requests {#dotfiles}

:::info Available from 7.x
Ships in **7.x** and later. **Not available in 6.x**, which does not receive new features.
:::

Controls how requests whose path contains a dotfile segment — `/.env`,
`/.git/config`, `/.well-known/…` — are answered. It mirrors the semantics of
`serve-static`'s option of the same name.

```yaml
server:
  dotfiles: ignore
```

| Value    | Behaviour                                                 |
| -------- | --------------------------------------------------------- |
| `ignore` | answers `404`, as if the path did not exist (**default**) |
| `deny`   | answers `403`                                             |
| `allow`  | passes the request through to the rest of the middleware  |

`ignore` is the default because it does not confirm to a scanner that the path
exists. Choose `deny` only if you prefer an explicit refusal in your logs, and
`allow` only if something in your setup legitimately serves dotfile paths.

#### Hiding static asset logs {#hide-static-logs}

:::info Available from 7.x
Ships in **7.x** and later. **Not available in 6.x**, which does not receive new features.
:::

Requests for the web UI assets (`/-/static/*`) are noisy and rarely interesting.
They are hidden from the logger by default:

```yaml
server:
  hideStaticLogs: true
```

Set it to `false` to log them like any other request. They are always available
regardless of this setting by running with `DEBUG=verdaccio:middleware:log`.

#### Hiding successful ping logs {#hide-ping-logs}

:::info Available from 7.x
Ships in **7.x** and later. **Not available in 6.x**, which does not receive new features.
:::

Health checks hitting `/-/ping` produce one log line per probe, which on a Kubernetes
readiness probe means a line every few seconds. Successful pings are hidden by default:

```yaml
server:
  hidePingLogs: true
```

Only **successful** pings are hidden. A ping answering `>= 400` is still logged, so a
failing health check never becomes invisible. As with `hideStaticLogs`, `DEBUG=verdaccio:middleware:log`
shows them regardless.

#### CORS {#cors}

:::info Available from 7.x
Ships in **7.x** and later. **Not available in 6.x**, which does not receive new features.
:::

Verdaccio answers every request with permissive CORS headers
(`Access-Control-Allow-Origin: *`). `server.cors` replaces that with your own
options, passed straight to the [`cors`
middleware](https://github.com/expressjs/cors#configuration-options):

```yaml
server:
  cors:
    origin: 'https://apps.example.com'
    methods: ['GET', 'PUT']
    allowedHeaders: ['Authorization']
    exposedHeaders: ['X-Custom-Header']
    credentials: true
    maxAge: 600
```

| Property               | Type                             | Default when `cors` is omitted   | Description                                                       |
| ---------------------- | -------------------------------- | -------------------------------- | ----------------------------------------------------------------- |
| `origin`               | string, boolean, regexp or array | `*`                              | Which origins may read the response.                              |
| `methods`              | string or array                  | `GET,HEAD,PUT,PATCH,POST,DELETE` | Methods advertised in the preflight response.                     |
| `allowedHeaders`       | string or array                  | reflects the requested headers   | Request headers the browser may send.                             |
| `exposedHeaders`       | string or array                  | none                             | Response headers the browser may read.                            |
| `credentials`          | boolean                          | `false`                          | Adds `Access-Control-Allow-Credentials`.                          |
| `maxAge`               | number                           | not sent                         | Seconds a browser may cache the preflight.                        |
| `preflightContinue`    | boolean                          | `false`                          | Passes the preflight to the next handler instead of answering it. |
| `optionsSuccessStatus` | number                           | `204`                            | Status for a successful preflight.                                |

Omit the whole section to keep the current behavior — the defaults above are the
`cors` middleware's own.

:::caution
CORS is a browser rule, not an access control. Package managers such as npm,
yarn and pnpm do not send an `Origin` header and are unaffected by anything you
set here; restricting `origin` does not protect a registry that is otherwise
reachable. Use [`packages` access rules](packages.md) for that.

`origin: '*'` together with `credentials: true` is rejected by browsers — name
the origins explicitly when you need credentials. The web UI is served from the
registry's own origin, so tightening this does not affect it.
:::

#### Running behind a proxy {#trust-proxy}

When Verdaccio sits behind a reverse proxy or a load balancer, every request
appears to come from the proxy. `trustProxy` tells Express which upstream
addresses to trust, so `req.ip` resolves to the real client:

```yaml
server:
  trustProxy: '127.0.0.1'
```

The value is passed straight to Express' [`trust proxy`
setting](https://expressjs.com/en/guide/behind-proxies.html), so it accepts the
same forms: an address, a subnet, a comma-separated list, or a hop count.

:::caution
This is not cosmetic. Two features depend on the client address being correct:

- [rate limiting](#user-rate-limit), which otherwise counts every request as
  coming from the proxy and throttles all your users as if they were one
- the CIDR whitelist of [npm tokens](#security), which cannot enforce anything
  useful if it only ever sees the proxy's address

Set it whenever there is a proxy in front, and only list addresses you actually
control — trusting an address means believing the `X-Forwarded-For` header it
sends.
:::

See also the [reverse proxy setup](reverse-proxy.md) page.

#### Password policy {#password-validation}

The minimum a password must satisfy when a user registers. It defaults to three
characters:

```yaml
server:
  # at least 10 characters
  passwordValidationRegex: /.{10}$/
```

The value is a regular expression. Written in YAML it arrives as a string and is
compiled at runtime; an invalid pattern makes every password fail validation
rather than being ignored, so test it after changing it.

This only applies where Verdaccio itself validates the password — user
registration and password changes. An [authentication plugin](auth.md)
that manages its own users is not affected.

#### Custom plugin prefix {#plugin-prefix}

Plugins are resolved as `verdaccio-<name>` by default. If you publish your
plugins under a different prefix, declare it here:

```yaml
server:
  pluginPrefix: acme
```

With that, a plugin configured as `s3` resolves to the package `acme-s3` instead
of `verdaccio-s3`. Do **not** include the dash — it is added for you.

The prefix applies to every plugin category: authentication, storage, middleware
and filters.

### Web UI {#web-ui}

This property allow you to modify the look and feel of the web UI. For more information about this section read the [web UI page](web.md).

```yaml
web:
  enable: true
  title: Verdaccio
  logo: logo.png
  scope:
```

### Uplinks {#uplinks}

Uplinks add the ability to fetch packages from remote registries when those packages are not available locally. For more information about this section read the [uplinks page](uplinks.md). Verdaccio tells the uplink which client a request is for through the `X-Forwarded-For` header; see [client address sent to uplinks](uplinks.md#client-address).

```yaml
uplinks:
  npmjs:
    url: https://registry.npmjs.org/
```

### Packages {#packages}

This section allows you to control how packages are accessed. For more information about this section read the [packages page](packages.md).

```yaml
packages:
  '@*/*':
    access: $all
    publish: $authenticated
    proxy: npmjs
```

## Advanced Settings {#advanced-settings}

### Offline Publish {#offline-publish}

Before it accepts a publish, Verdaccio asks the [uplinks](uplinks.md) listed in the package's `proxy` whether the version being published already exists there:

- If an uplink already has **that same version**, the publish is refused with `409 Conflict`, so a local package cannot replace a version that is public upstream.
- A version the uplinks do not have is published, even when the package name exists upstream. This is what makes [overriding a public package](best-practices.md#override-public-packages) possible.
- If an uplink cannot be checked (a network error, a timeout, or an error response other than `404`), the publish is refused with `503 Service Unavailable`, because the version cannot be confirmed as free.
- A package without `proxy` is never looked up.

When a publish is refused because of an uplink, the server log names the uplink and the reason:

```
warn --- publish of foo refused, uplink npmjs could not be checked: timeout
```

`publish.allow_offline` decides whether a publish depends on that lookup:

```yaml
publish:
  allow_offline: false
```

| Value             | Behaviour                                                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `false` (default) | The uplinks are asked on every publish, and the publish is refused when one of them cannot be checked.                       |
| `true`            | Publishing does not depend on the uplinks. Use it when the registry cannot reach them, for example in an air-gapped network. |

:::info `allow_offline: true` in 6.x and 7.x

- **6.x** still asks the uplinks when `allow_offline` is `true` and only ignores their failures.
- **7.x** skips the lookup entirely when `allow_offline` is `true`, so a version that exists upstream is not detected.

:::

### Checking Package Ownership {#check-owner}

:::info Available from 7.x
Ships in **7.x** and later. **Not available in 6.x**, which does not receive new features.
:::

By default, [package access](packages.md) defines who is allowed to publish and unpublish packages. By setting `check_owners` to _true_, only package owners are allowed to make changes to a package. The first owner of a package is the user who published the first version. Further owners can be added or removed using [`npm owner`](https://docs.npmjs.com/cli/v10/commands/npm-owner). You can find the list of current owners using `npm owner list` or by checking the package manifest under `maintainers`.

```yaml
publish:
  check_owners: false
```

### Keep Readmes {#keep-readmes}

:::info Available from 7.x
Ships in **7.x** and later. **Not available in 6.x**, which does not receive new features.
:::

By default, Verdaccio stores only the readme markdown of the latest version for each package. Setting `keep_readmes` to `'tagged'` keeps the readmes of versions with `dist-tags` (for example, `latest`, `next`, and major branches). Using the `'all'` setting will retain the complete history of readme versions. Note that `'all'` can significantly increase the required storage space for packages published to Verdaccio!

```yaml
publish:
  keep_readmes: 'tagged'
```

From 7.x, the experimental [`tarballMetadata`](tarball-metadata.md) flag can serve the README of
any version from its tarball instead, without storing it in the manifest. See
[combining it with `keep_readmes`](tarball-metadata.md#keep-readmes).

### URL Prefix {#url-prefix}

The prefix is intended to be used when the server runs behinds the proxy and won't work properly if is used without a reverse proxy, check the **reverse proxy setup** page for more details.

The internal logic builds correctly the public url, validates the `host` header and bad shaped `url_prefix`.

eg: `url_prefix: /verdaccio`, `url_prefix: verdaccio/`, `url_prefix: verdaccio` would be `/verdaccio/`

```yaml
url_prefix: /verdaccio/
```

The new `VERDACCIO_PUBLIC_URL` is intended to be used behind proxies, this variable will be used for:

- Used as base path to serve UI resources as (js, favicon, etc)
- Used on return metadata `dist` base path
- Ignores `host` and `X-Forwarded-Proto` headers
- If `url_prefix` is defined would be appended to the env variable.

```
VERDACCIO_PUBLIC_URL='https://somedomain.org';
url_prefix: '/my_prefix'

// url -> https://somedomain.org/my_prefix/

VERDACCIO_PUBLIC_URL='https://somedomain.org';
url_prefix: '/'

// url -> https://somedomain.org/

VERDACCIO_PUBLIC_URL='https://somedomain.org/first_prefix';
url_prefix: '/second_prefix'

// url -> https://somedomain.org/second_prefix/'
```

### User Agent {#user-agent}

The user agent is disabled by default, in exchange the user agent client (package manager, browser, etc ...) is being bypassed to the remote. To enable the previous behaviour use boolean values.

```yaml
user_agent: true
user_agent: false
user_agent: 'custom user agent'
```

### User Rate Limit {#user-rate-limit}

Add default rate limit to user endpoints, `npm token`, `npm profile`, `npm login/adduser` and login website to 100 request peer 15 min, customizable via:

```
userRateLimit:
  windowMs: 50000
  max: 1000
```

Additonal configuration (only feature flags) is also possible via the [middleware docs](https://github.com/nfriedly/express-rate-limit/#configuration-options).

### Max Body Size {#max-body-size}

By default the maximum body size for a JSON document is `10mb`, if you run into errors that state `"request entity too large"` you may increase this value.

```yaml
max_body_size: 10mb
```

### Listen Port {#listen-port}

`verdaccio` runs by default on the port `4873`. Changing the port can be done via [CLI](cli.md) or in the configuration file. The following options are valid:

```yaml
listen:
# - localhost:4873            # default value
# - http://localhost:4873     # same thing
# - 0.0.0.0:4873              # listen on all addresses (INADDR_ANY)
# - https://example.org:4873  # if you want to use https
# - "[::1]:4873"                # ipv6
# - unix:/tmp/verdaccio.sock    # unix socket
```

### HTTPS {#https}

To enable `https` in `verdaccio` it's enough to set the `listen` flag with the protocol _https://_. For more information about this section read the [SSL page](ssl.md).

```yaml
https:
  key: ./path/verdaccio-key.pem
  cert: ./path/verdaccio-cert.pem
  ca: ./path/verdaccio-csr.pem
```

### Proxy {#proxy}

Proxies are special-purpose HTTP servers designed to transfer data from remote servers to local clients. You can define a HTTP or HTTPS proxy in the main configuration or separately for each uplink. The definition for uplinks have higher priority.

:::note

The proxy configuration key (`http_proxy` or `https_proxy`) has to match the protocol of the uplink URL!

For example, to use a proxy for npm i.e. `https://registry.npmjs.com`, then you have to use `https_proxy` in your configuration to specify you proxy URL (no matter if the proxy uses `http` or `https`).

```yaml
uplinks:
  npmjs:
    url: https://registry.npmjs.org/
    https_proxy: http://my.proxy.local/
```

:::

#### http_proxy and https_proxy {#http_proxy-and-https_proxy}

If you have a proxy in your network, route the requests to uplinks through it with the following properties:

```yaml
http_proxy: http://something.local/
https_proxy: https://something.local/
```

Requests that go through a proxy do not carry the `X-Forwarded-For` header Verdaccio otherwise sends to uplinks. See [client address sent to uplinks](uplinks.md#client-address).

#### no_proxy {#no_proxy}

This variable should contain a comma-separated list of domain extensions that the proxy should not be used for.

```yaml
no_proxy: localhost,127.0.0.1
```

### Notifications {#notifications}

Enabling notifications to third-party tools is fairly easy via webhooks. For more information about this section read the [notifications page](notifications.md).

```yaml
notify:
  method: POST
  headers: [{ 'Content-Type': 'application/json' }]
  endpoint: https://usagge.hipchat.com/v2/room/3729485/notification?auth_token=mySecretToken
  content: '{"color":"green","message":"New package published: * {{ name }}*","notify":true,"message_format":"text"}'
```

> For more detailed configuration settings, please [check the source code](https://github.com/verdaccio/verdaccio/tree/master/packages/config/src/conf).

### Logger {#logger}

:::caution Deprecated: `logs`
The property is `log`. The older `logs` spelling still works but emits a
deprecation warning ([`VERWAR002`](https://github.com/verdaccio/verdaccio/blob/master/docs/warnings.md)) on startup and may be removed at any time —
rename it to `log`.
:::

Two logger types are supported, you may chose only one of them:

#### console output (the default)

```
log: { type: stdout, format: pretty, level: http }
```

#### file output

```
log: { type: file, path: verdaccio.log, level: info }
```

For full information - see here: [Features/logger](logger.md)

### Audit {#audit}

Verdaccio includes a built-in middleware plugin to handle `npm audit`.

> If you have a new installation it comes by default, otherwise you need to add the following props to your config file

```yaml
middlewares:
  audit:
    enabled: true
    # timeout: 10000
```

### Package Filter {#package-filter}

<small>Since: `verdaccio@6.4.0`</small>

Verdaccio ships with a bundled, optional filter plugin [`@verdaccio/package-filter`](https://www.npmjs.com/package/@verdaccio/package-filter) that controls which package versions are visible to consumers by filtering manifest responses.

:::info

It is disabled by default. To enable it, add it under `filters` in `config.yaml` (with no rules it is a no-op):

```yaml
filters:
  '@verdaccio/package-filter':
```

:::

Supported options:

- `minAgeDays`: hide versions published less than N days ago (quarantine window).
- `dateThreshold`: only serve versions published before a given date (e.g. `'2024-01-01'`). When combined with `minAgeDays`, the earlier cutoff wins.
- `block`: list of rules to hide versions. Each rule can target a `scope`, a `package` name, or a `package` + `versions` semver range. Add `strategy: replace` to substitute a blocked version with the nearest older safe one (useful for transitive deps).
- `allow`: same shape as `block`, but exempts the matching scope/package/versions from all rules (including `minAgeDays` and `dateThreshold`). `allow` takes precedence over `block`.

Example combining all options:

```yaml
filters:
  '@verdaccio/package-filter':
    minAgeDays: 7
    dateThreshold: '2025-01-01'
    block:
      - scope: '@malicious'
      - package: 'typosquat-pkg'
      - package: 'compromised-lib'
        versions: '>=3.0.0'
      - package: 'legacy-lib'
        versions: '>=2.0.0'
        strategy: replace
    allow:
      - scope: '@my-org'
      - package: 'compromised-lib'
        versions: '3.0.1'
```

If a rule hides the version `latest` points to, `latest` moves to the newest stable version of the same major line (hiding `5.2.1` gives `5.2.0`, not a later `4.x`), and falls back to the newest remaining version only when that line has none left. Other dist-tags are not recomputed.

See the [plugin README](https://www.npmjs.com/package/@verdaccio/package-filter) for manifest cleanup behavior and debug namespaces.

### Feature Flags (former Experiments) {#experiments}

Verdaccio includes a `flags` configuration setting (formerly named `experiments`) that can be placed in the `config.yaml` and is completely optional.

This allows shipping new things without affecting production environments. We can add new features and get feedback from the community who decides to use them.

:::caution Every flag is experimental
Everything under `flags` is an experiment, including the flags that have existed for
several releases. A flag, the endpoints it registers or its behaviour may change in a
future release, in any line, depending on the feedback we receive. Do not depend on a flag
in production unless you are prepared to follow those changes.
:::

By default, all flags are off (false).

Examples:

```yaml
flags:
  changePassword: false
  webLogin: true
```

The flags currently available are:

| Flag              | Lines    | What it enables                                                                                         |
| ----------------- | -------- | ------------------------------------------------------------------------------------------------------- |
| `changePassword`  | 6.x, 7.x | [changing a password](change-password.md) from the web UI                                               |
| `createUser`      | 6.x, 7.x | [user registration](user-registration.md) from the web UI                                               |
| `webLogin`        | 6.x, 7.x | [browser-based login](web-login.md) for the CLI                                                         |
| `stage`           | **7.x**  | [staged publishing](staged-publishing.md) (`npm stage`)                                                 |
| `tfa`             | **7.x**  | [two-factor authentication](two-factor-authentication.md)                                               |
| `tarballMetadata` | **7.x**  | [per-version READMEs and dist stats from tarballs](tarball-metadata.md)                                 |
| `cachedPackages`  | **7.x**  | [packages cached from uplinks in the web UI](cached-packages.md)                                        |
| `signatures`      | **7.x**  | [registry signatures](signatures.md) and [proxied provenance](provenance.md) for `npm audit signatures` |

`stage`, `tfa`, `tarballMetadata`, `cachedPackages` and `signatures` are not available in **6.x**, which does not receive new features. `signatures` reads its signing key from `security.signing`, described on its page.

:::note `searchRemote` does nothing
You may find a `searchRemote` flag in old configuration files and in the 6.x type
definitions. It is **inert**: 6.x overrides it to `false` before anything reads it, and no
code consumes it. Searching the uplinks is not gated by it on either line. It is gone
from 7.x. Remove it from your config; keeping it only produces a startup warning about
enabled experiments.
:::

> To disable console warnings related to the flags or experiments, you must comment out the complete `flags` and `experiments` sections.

### Config Builder API {#builder}

The advanced configuration builder API is a flexible way to generate programmatically configuration outputs either in JSON or YAML using the builder pattern, for example:

```typescript
import { ConfigBuilder } from '@verdaccio/config';

const config = ConfigBuilder.build();
config
  .addUplink('upstream', { url: 'https://registry.upstream.local' })
  .addUplink('upstream2', { url: 'https://registry.upstream2.local' })
  .addPackageAccess('upstream/*', {
    access: 'public',
    publish: 'foo, bar',
    unpublish: 'foo, bar',
    proxy: 'some',
  })
  .addLogger({ level: 'info', type: 'stdout', format: 'json' })
  .addStorage('/tmp/verdaccio')
  .addSecurity({ api: { legacy: true } });

// generate JSON object as output
config.getConfig();

// generate output as yaml
config.getAsYaml();
```
