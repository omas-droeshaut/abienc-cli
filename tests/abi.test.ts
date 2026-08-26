import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeFunctionCall, parseAbi, selector } from '../src/abi.ts';

const abi = parseAbi(readFileSync(new URL('../examples/erc20.json', import.meta.url), 'utf8'));
const to = '0x00000000000000000000000000000000000000ab';

test('selector matches transfer', () => {
  assert.equal(selector('transfer(address,uint256)'), '0xa9059cbb');
});

test('encodes erc20 transfer', () => {
  const out = encodeFunctionCall(abi, 'transfer', [to, '100']);
  assert.equal(out.slice(0, 10), '0xa9059cbb');
  assert.equal(out.slice(10, 74), '0'.repeat(24) + to.slice(2));
  assert.equal(out.slice(74), '0'.repeat(62) + '64');
});
