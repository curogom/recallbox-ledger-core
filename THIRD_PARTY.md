# Third-party information

## Included in this source tree

The ledger, search module, CLI, package manifest, type declarations, example
adapters, fictional fixtures, tests, documentation and CI draft are project materials. The source tree includes
the unmodified [Apache License 2.0](LICENSE) text
([upstream text](https://www.apache.org/licenses/LICENSE-2.0.txt)).
No third-party library code, datasets, binaries, artwork or separate upstream
NOTICE files were identified in the included files. The Jira example uses
invented plain text. It contains no Atlassian SDK or service export.

## Referenced separately

| Component | Source | License and notices | Use |
| --- | --- | --- | --- |
| Node.js 22.22.0 | [Node.js](https://github.com/nodejs/node/tree/v22.22.0) | [Node.js contributors, MIT terms and bundled component notices](https://github.com/nodejs/node/blob/v22.22.0/LICENSE) | Install separately to run the CLI or tests. |
| TypeScript 5.9.3 | [TypeScript](https://github.com/microsoft/TypeScript/tree/v5.9.3) | [Apache-2.0](https://github.com/microsoft/TypeScript/blob/v5.9.3/LICENSE.txt) | Optional consumer type check only. |
| actions/checkout v4.2.2 | [Source](https://github.com/actions/checkout/tree/11bd71901bbe5b1630ceea73d27597364c9af683) | [MIT license and copyright](https://github.com/actions/checkout/blob/11bd71901bbe5b1630ceea73d27597364c9af683/LICENSE) | Inactive CI reference only. |
| actions/setup-node v4.4.0 | [Source](https://github.com/actions/setup-node/tree/49933ea5288caeca8642d1e84afbd3f7d6820020) | [MIT license and copyright](https://github.com/actions/setup-node/blob/49933ea5288caeca8642d1e84afbd3f7d6820020/LICENSE) | Inactive CI reference only. |

None of these tools or their dependencies are bundled. The action license
links point to the license files for each pinned revision. Review
the original license files, notices and dependency inventory before enabling
external CI or distributing any runtime or tool with this project.
