# Contributing

Use invented examples with stable identifiers. Keep personal data, service
exports, credentials and machine paths out of code, fixtures and test output.
Include only material you have the right to contribute under Apache-2.0.
Document provenance and retain applicable copyright and license notices.
Review any new dependency, data or bundled tool before distribution.

## Local checks

Use Node.js 22.22.0 and run these commands from the repository root.

```sh
node --test tests/ledger.test.cjs tests/adapters.test.cjs tests/search.test.cjs
node cli.cjs < examples/dispatch.json
```

For a path check, run the test command from the parent directory as well,
prefixing each test path with the repository folder name. Add a failing
synthetic test before changing behavior. Include a close negative case for
new aliases. Check scope isolation, citations, correction history and
open work. Keep the contract and examples in sync.

## Package type check

Run `npm pack --ignore-scripts` from a clean checkout. Install the resulting
tarball in an empty consumer project and copy [consumer.cts](ci/consumer.cts)
there. With TypeScript 5.9.3 installed separately, run these commands from
that project.

```sh
tsc --strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --target ES2022 --module NodeNext --moduleResolution NodeNext --outDir built consumer.cts
node built/consumer.cjs
```

This checks the declarations as installed, exercises status narrowing and
rejects filtered writes, incomplete corrections and missing reader scope.

## CI draft

[The matrix](ci/os-matrix.yml) is outside the workflows directory.
It requests Node.js 22.22.0, explicit operating-system labels and action
commit IDs. Hosted runner images can change. Activation would require
network access. Verify each action revision, upstream license, runner
availability and permissions before enabling it. Run on each target before
claiming support. No publishing step is included.
