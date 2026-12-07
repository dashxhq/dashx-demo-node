<p align="center">
    <br />
    <a href="https://dashx.com"><img src="https://raw.githubusercontent.com/dashxhq/brand-book/master/assets/logo-black-text-color-icon@2x.png" alt="DashX" height="40" /></a>
    <br />
    <br />
    <strong>Your All-in-One Product Stack</strong>
</p>

<div align="center">
  <h4>
    <a href="https://dashx.com">Website</a>
    <span> | </span>
    <a href="https://dashxdemo.com">Demos</a>
    <span> | </span>
    <a href="https://docs.dashx.com">Documentation</a>
  </h4>
</div>

<br />

# dashx-demo-node

This repository contains a sample application that demonstrates various features of the [DashX Node.js SDK](https://github.com/dashxhq/dashx-node).

Check out the [Developer Guide](https://docs.dashx.com) to understand each feature in-depth.

<br />

## Running Locally

The app stores its data in a local SQLite file through Node's built-in `node:sqlite` module, so it needs Node.js 26.14 or later and no database server. Node.js 25 and later no longer bundle Corepack, so install Yarn 1 with `npm install -g yarn` if `yarn` is not available.

```sh
nvm use
yarn install
cp .env.example .env   # then fill in the DashX keys and JWT_SECRET
yarn db:setup
yarn start
```

`yarn db:setup` creates the database at `DATABASE_PATH` (default `demo.db`) and upserts seed users, posts and bookmarks. It prints the seeded sign-in emails and password. It never deletes data, so it is safe to run again: missing tables and seed rows are created, seed users get their seed names and password back, seed posts their seed image, and seed bookmarks their seed state. Everything else is left as it is.

`HOST` is optional. Leave it empty to listen on the unspecified address (`::`, which also accepts IPv4). Set it to `0.0.0.0` when the app runs in WSL 2 with NAT networking and an Android emulator on Windows connects through `10.0.2.2`: WSL forwards a server bound to `::` only to Windows `[::1]`, while the emulator connects to `127.0.0.1`.

Login, registration, forgot-password and contact requests are rate-limited per client IP. `TRUST_PROXY` controls how the app determines that IP:

- Leave it empty for local development, or when clients connect to the app directly.
- Behind a reverse proxy or load balancer, set it to the number of proxy hops you control (for example `1`), to `loopback` for a proxy on the same machine, or to the proxy addresses or subnets (for example `10.0.0.0/8`). Otherwise every request appears to come from the proxy, all clients share one limit, and 10 failed logins from anyone lock everyone out of login for 15 minutes.
- Never set it higher than the actual number of proxies. Express would then trust an `X-Forwarded-For` header written by the client, which lets the client bypass the limits by faking its IP.

If the app is behind a proxy and `TRUST_PROXY` is empty, `express-rate-limit` logs `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`.

<br />

## Useful Links

**Don't have an Account yet?** [Sign up](https://app.dashx.com) to get started.

**Need help?** [Contact us](mailto:support@dashx.com) to get your queries resolved.
