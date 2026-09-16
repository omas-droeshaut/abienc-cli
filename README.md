# abienc-cli

Encode EVM calldata from a JSON ABI without a provider or signer. The CLI reads an ABI file, a function name, and a comma-separated argument list, then prints the hex payload.

## Behavior
- Keccak-256 selector over the canonical signature.
- Static values: `address`, `bool`, `uint*`, `int*`, `bytes32`.
- Dynamic values: `bytes`, `string`, and one-dimensional arrays.
- `--stream` reads JSONL jobs from stdin.
- Blank stream lines are ignored; malformed jobs exit non-zero.
- Overloaded names resolve to the first matching ABI entry.

## Usage
```sh
node --experimental-strip-types src/cli.ts examples/erc20.json transfer --args 0x00000000000000000000000000000000000000ab,100
```
```text
0xa9059cbb00000000000000000000000000000000000000000000000000000000000000ab0000000000000000000000000000000000000000000000000000000000000064
```
Stream mode:
```sh
printf '%s\n' '{"function":"balanceOf","args":["0x00000000000000000000000000000000000000ab"]}' | node --experimental-strip-types src/cli.ts examples/erc20.json --stream
```

## Caveats
- Not a signer, provider, or contract wrapper.
- No tuple or nested fixed-array support.
- Comma splitting is simple; use stream mode for values containing commas.
- Exit code is 1 on errors and 0 on success.

## Tests
```sh
npm test
```
