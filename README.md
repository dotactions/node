# dotactions/node

Composite actions and a reusable CI workflow for Node.js projects using pnpm.

## Versioning

Pin the **full commit SHA** of a release tag, with the version in a comment, or a floating tag:

```yaml
uses: dotactions/node/setup@<40-char-sha> # v0.1.0
uses: dotactions/node/setup@v0.1
uses: dotactions/node/.github/workflows/ci.yml@<40-char-sha> # vX.Y.Z
```

Resolve a SHA with `git ls-remote https://github.com/dotactions/node 'refs/tags/v0.1.0^{}'`. Only SHAs of **release tags** pin the whole tree; a SHA from `main` still contains `@main` self-references.

| Ref | Moves on | Use |
| :-- | :-- | :-- |
| `@<sha>` | never | **Recommended**: immutable, full reproducibility |
| `@v0.1` | patch releases of `0.1` | **Recommended**: bug fixes, no breaking changes |
| `@v0.1.0` | never (tag can be moved) | Readable, but tags are mutable |
| `@v0` | every `0.x` release | Not recommended: during `0.x`, minor releases may break you |

Release notes: [GitHub Releases](https://github.com/dotactions/node/releases).

## Permissions

Examples assume a **public** repository. In a **private** repository, `actions/checkout` needs `contents: read`, so every job using these actions must grant it:

```yaml
permissions:
    contents: read # required for private repos; optional for public
```

`ci.yml` needs more, see [its permissions](#permissions-required).

## Setup Node & pnpm (`setup`)

Configures PNPM, sets up the Node.js runtime, restores cached dependencies, and runs `pnpm install --frozen-lockfile`.

> **Prerequisite**: Run `actions/checkout` before calling this action.

### Inputs

| Name                    | Description                                                                                 | Required | Default |
| :---------------------- | :------------------------------------------------------------------------------------------ | :------- | :------ |
| `node-version`          | Target Node.js version; takes precedence over `node-version-file`                           | No *     | `""`    |
| `node-version-file`     | Node.js version file relative to `working-directory` (e.g. `.nvmrc`, `package.json`)        | No *     | `""`    |
| `pnpm-version`          | PNPM version; leave empty to read `packageManager` from `package.json` (don't set both)     | No       | `""`    |
| `working-directory`     | Directory containing the target `package.json`                                              | No       | `"."`   |
| `cache-dependency-path` | Explicit lockfile path for cache hashing (defaults to `<working-directory>/pnpm-lock.yaml`) | No       | `""`    |

### Usage

```yaml
- uses: dotactions/node/setup@v0.1
  with:
      node-version-file: ".nvmrc"
      working-directory: "frontend"
```

\* One of `node-version` or `node-version-file` is required; the action fails early when both are empty instead of silently using the runner's preinstalled Node.

In a pnpm workspace, when `working-directory` is a sub-package, set `cache-dependency-path` to the root `pnpm-lock.yaml`.

## Build Node (`build`)

Runs a production build command using PNPM in the specified directory.

### Inputs

| Name                | Description                                               | Required | Default   |
| :------------------ | :-------------------------------------------------------- | :------- | :-------- |
| `working-directory` | Directory to execute the build command in                 | No       | `"."`     |
| `script`            | Lifecycle script defined in package.json                  | No       | `"build"` |
| `filter`            | `pnpm --filter` selector for a workspace package          | No       | `""`      |
| `args`              | Passed to the script; split on whitespace, no globbing    | No       | `""`      |

### Usage

```yaml
- uses: dotactions/node/build@v0.1
  with:
      working-directory: "frontend"
      script: "build"
      filter: "web"
      args: "--mode production"
```

## Playwright browsers (`playwright`)

Starts the official Playwright container for the installed `@playwright/test` version. Only the browsers run in it: tests, pnpm and the web server stay on the runner. This replaces `playwright install --with-deps`, whose apt step can take minutes.

> **Prerequisite**: Run `setup` before calling this action. Linux runners only.

### Inputs

| Name                | Description                                           | Required | Default |
| :------------------ | :---------------------------------------------------- | :------- | :------ |
| `working-directory` | Directory of the package that uses `@playwright/test` | No       | `"."`   |

### Outputs

| Name          | Description                                                                   |
| :------------ | :---------------------------------------------------------------------------- |
| `ws-endpoint` | Browser server URL; pass it to the test step as `PW_TEST_CONNECT_WS_ENDPOINT` |

### Usage

```yaml
- uses: dotactions/node/setup@<40-char-sha> # vX.Y.Z
  with:
      node-version-file: ".nvmrc"

- id: playwright
  uses: dotactions/node/playwright@<40-char-sha> # vX.Y.Z

- run: pnpm test:e2e
  env:
      PW_TEST_CONNECT_WS_ENDPOINT: ${{ steps.playwright.outputs.ws-endpoint }}
```

- Available browsers: Chromium, Firefox and WebKit. The `projects` in your Playwright config pick which ones run.
- Emulated phones and tablets (`devices["iPhone 15"]`) work too, they run in one of those three. Branded browsers (`channel: "chrome"` or `"msedge"`) are not in the container.
- Only the Playwright test runner reads that variable. Vitest browser mode still needs `playwright install`.
- The container runs until the job's runner is discarded. On a self-hosted runner, remove it yourself.

## Node CI (`ci.yml`)

Reusable workflow with parallel **Lint**, **Unit tests**, **Build** and **E2E** jobs. Each step runs a `package.json` script; set its input to `""` to skip it. A separate **Coverage report** job posts a coverage PR comment and `node` status via [getsentry/coverage-action](https://github.com/getsentry/coverage-action). It is the only job with write permissions, so the code under test never runs next to a write token. The report never fails a run, and is skipped on PRs from forks, whose token is read-only.

The E2E job only starts the frontend, through `webServer` in the Playwright config. For tests that also need a backend, see [Full-stack E2E](#full-stack-e2e).

Use the actions directly when a job needs service containers or extra steps (a reusable workflow can't take those from the caller).

### Permissions Required

```yaml
permissions:
    contents: read
    actions: read # coverage-action reads base-branch artifacts
    pull-requests: write # coverage PR comment
    statuses: write # coverage status
```

GitHub checks these when the workflow starts, so they are required even with `coverage-report: false`.

### Inputs

| Name                | Description                                                                     | Default           |
| :------------------ | :------------------------------------------------------------------------------ | :---------------- |
| `working-directory` | Directory containing `package.json` and `pnpm-lock.yaml`                        | `"."`             |
| `node-version`      | Node.js version; takes precedence over `node-version-file`                      | `""`              |
| `node-version-file` | Node.js version file relative to `working-directory`                            | `".nvmrc"`        |
| `lint-script`       | Script that lints                                                               | `"lint"` *        |
| `format-script`     | Script that checks formatting                                                   | `"format:check"` * |
| `check-script`      | Script that checks types                                                        | `"check"` *       |
| `unit-script`       | Script that runs unit tests and writes `coverage/lcov.info`                     | `"test:coverage"` * |
| `unit-browsers`     | Browsers to install for unit tests that run in one (Vitest browser mode): `chromium`, `firefox` and/or `webkit`, separated by spaces | `""`    |
| `build-script`      | Script that builds                                                              | `"build"` *       |
| `e2e-script`        | Script that runs Playwright tests against the frontend alone; browsers come from [`playwright`](#playwright-browsers-playwright) | `""` * |
| `coverage-report`   | Post coverage PR comment and status                                             | `true`            |
| `name-suffix`       | Suffix for artifact names and coverage keys; set one per call when calling this more than once | `""` |

\* The name of a script in your `package.json`, run with `pnpm run <name>`. It is not a shell command, so put flags in the script itself.

| Output     | Description                                                       |
| :--------- | :---------------------------------------------------------------- |
| `coverage` | Line coverage percentage; empty when the coverage report didn't run |

Artifacts: `node-coverage`, and `playwright-report` when the Playwright config uses the `html` reporter.

### Usage

```yaml
# .github/workflows/ci.yml
name: CI

on:
    push:
        branches: [main]
    pull_request:

concurrency:
    group: ${{ github.workflow }}-${{ github.ref }}
    cancel-in-progress: ${{ github.event_name == 'pull_request' }}

permissions:
    contents: read

jobs:
    node:
        uses: dotactions/node/.github/workflows/ci.yml@<40-char-sha> # vX.Y.Z
        permissions:
            contents: read
            actions: read
            pull-requests: write
            statuses: write
        with:
            working-directory: web
            e2e-script: test:e2e
```

### Run in stages

All jobs start together, so one run shows every problem. To save minutes in a private repo, call the workflow twice and connect the calls with `needs`:

```yaml
jobs:
    checks:
        uses: dotactions/node/.github/workflows/ci.yml@<40-char-sha> # vX.Y.Z
        permissions: &permissions
            contents: read
            actions: read
            pull-requests: write
            statuses: write
        with:
            build-script: ""

    build:
        needs: checks
        uses: dotactions/node/.github/workflows/ci.yml@<40-char-sha> # vX.Y.Z
        permissions: *permissions
        with:
            lint-script: ""
            format-script: ""
            check-script: ""
            unit-script: ""
            e2e-script: test:e2e
```

This only saves minutes when `checks` fails, and makes passing runs slower.

### Full-stack E2E

Starting a backend differs per project, so write that job in your own repo and take only the browsers from here. Trigger it on backend changes too.

```yaml
jobs:
    fullstack:
        name: Full-stack E2E
        runs-on: ubuntu-latest
        timeout-minutes: 20
        steps:
            - uses: actions/checkout@<40-char-sha> # vX.Y.Z
              with:
                  persist-credentials: false

            - uses: dotactions/node/setup@<40-char-sha> # vX.Y.Z
              with:
                  node-version-file: ".nvmrc"
                  working-directory: web

            - name: Start the stack
              run: docker compose up -d --wait

            - id: playwright
              uses: dotactions/node/playwright@<40-char-sha> # vX.Y.Z
              with:
                  working-directory: web

            - name: Run Playwright tests
              working-directory: web
              run: pnpm exec playwright test
              env:
                  PW_TEST_CONNECT_WS_ENDPOINT: ${{ steps.playwright.outputs.ws-endpoint }}
```

The browsers use the runner's network, so publish the app on a runner port and point Playwright's `baseURL` at `http://localhost:<port>`. Skip the "Start the stack" step when `webServer` starts the backend.

## Releasing (maintainers)

1. Merge to `main` with conventional-commit PR titles; they become the release notes.
2. Go to **Actions → Release → Run workflow** on `main` and enter a version: `0.2.0`, or `0.2.0-rc.1` for a pre-release that moves no floating tags.

Don't use **Releases → Draft a new release**: it tags a plain `main` commit whose self-references still say `@main`, so the tag wouldn't pin the actions it runs, and it doesn't move the floating tags. The workflow (`internal-release.yml`, which calls [dotactions/tooling](https://github.com/dotactions/tooling)) does both, then creates the GitHub release with generated notes.

Bump the **minor** version for breaking changes and the **patch** version for everything else (`0.x`).
