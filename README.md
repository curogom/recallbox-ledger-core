# RecallBox Ledger Core

Find the current decision behind a past statement. Replay one topic for one
reader, follow explicit corrections, and see the work that remains open.
Supported decisions include their source IDs. A missing correction target,
conflicting decisions or an incomplete view puts the decision on hold.

## Quick start

Use a separately installed Node.js 22.22.0. From this directory in a POSIX
shell, run the following commands. All fixtures are synthetic. There is no
package installation, service or network step.

```sh
node cli.cjs < examples/input.json
node cli.cjs < examples/dispatch.json
node examples/adapters.cjs jira --events | node cli.cjs
node examples/adapters.cjs notes
node --test tests/ledger.test.cjs tests/adapters.test.cjs tests/search.test.cjs
```

For a shell without input redirection, use the in-process API.

```sh
node -e "console.log(require('./ledger.cjs').resolve(require('./examples/dispatch.json')))"
```

In the queue example the search finds `m1`. Its correction `m2` is the
current decision. Task `m3` remains open. In the dispatch example the Korean
query `철도 운송` finds rail freight in `s1`. The decision now calls for road
delivery in `s2`. Change the query in a copy to `다시 시도` or `보관` to
find the retry or retention tasks. Inspect `matches` separately from
`decision`. A task hit can locate a topic without proving a decision.

## Use in another Node.js project

Node.js 22 or later can load this CommonJS package. Install the Git tag
or a local checkout with `package.json`. To pin a reviewed commit, replace
`v0.1.0-alpha.1` after the hash sign with its full commit ID. Choose one
source and commit the resulting lockfile.

```sh
npm install --ignore-scripts git+https://github.com/curogom/recallbox-ledger-core.git#v0.1.0-alpha.1
npm install --ignore-scripts ../recallbox-ledger-core
```

The original `v0.1.0-alpha` tag predates the manifest. Use an updated
revision. The package is private to npm to prevent registry publication.
It includes CommonJS declarations for TypeScript and a local
`recallbox-ledger` executable that accepts the same JSON as `cli.cjs`.

```js
const { resolve, checkAppend } = require('recallbox-ledger-core');
const scope = { project: 'harbor', source: 'log', user: 'reader' };
const topic = 'route';
const snapshot = { scope, topic, visibility: 'complete', events: [] };
const event = { scope, topic, id: 'd1', seq: 1, kind: 'decision', text: 'Use the ferry' };
const preview = checkAppend(snapshot, event);
console.log(preview.replayable, preview.status, preview.reason);
console.log(resolve(snapshot).reason); // no_record, the check wrote nothing
```

For append-only storage, check the **unfiltered** snapshot first. Inspect
both `replayable` and `status`. Withdrawing a final decision is a valid
event and leaves a hold. A rejected event can block every later decision.
See [append checks and recovery](CONTRACT.md#before-an-append-only-write)
and the [upgrade notes](CHANGELOG.md).

## Integration boundaries

- Supply one fresh, authorized and complete snapshot for a project, source,
  reader and topic. The caller handles identity, access, pagination, ordering
  and storage. Set visibility to `partial` when unsure.
- Branch on `status` before displaying a result. Only `supported` supplies
  an effective decision. Review the reason on `hold`. A `miss` returns no
  evidence. Some holds include scoped history for review.
- Omitting `query` requests full replay. An empty or whitespace-only query
  returns `hold / invalid_query` on a valid complete snapshot. Never convert
  blank search input to an omitted query.
- Search uses a limited English/Korean vocabulary and exact terms. It does
  not infer meaning, rank across topics or verify real-world truth.
- The CLI reads one UTF-8 JSON document into memory and checks an 8 MiB limit
  after reading. Bound input upstream. Output may contain the full history
  of the selected topic. Treat it as sensitive and refresh on access changes.
- The sample Jira and notes adapters transform local fixtures only. No account
  or external product is required. The test matrix is an inactive draft.

See the [contract](CONTRACT.md), [architecture](ARCHITECTURE.md),
[Jira migration notes](MIGRATION.md) and [contribution guide](CONTRIBUTING.md).

## License

[Apache License, Version 2.0](LICENSE). See [third-party information](THIRD_PARTY.md)
for the separately installed runtime and optional tooling.
