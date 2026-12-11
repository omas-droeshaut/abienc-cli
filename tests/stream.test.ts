import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeFunctionCall, parseAbi } from '../src/abi.ts';

const abi = parseAbi(readFileSync(new URL('../examples/erc20.json', import.meta.url), 'utf8'));

test('encodes jsonl jobs in order', () => {
  const lines = [
    '{"function":"balanceOf","args":["0x00000000000000000000000000000000000000ab"]}',
    '{"function":"transfer","args":["0x00000000000000000000000000000000000000ab","1"]}'
  ];
  const calls = lines.map((line) => {
    const job = JSON.parse(line) as { function: string; args: string[] };
    return encodeFunctionCall(abi, job.function, job.args);
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].slice(0, 10), '0xa9059cbb');
});
