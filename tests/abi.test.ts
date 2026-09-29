import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeArguments, encodeFunctionCall, parseAbi, selector } from '../src/abi.ts';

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

test('encodes dynamic string tail', () => {
  const local = parseAbi(JSON.stringify([{ type: 'function', name: 'setMessage', inputs: [{ name: 'message', type: 'string' }] }]));
  const out = encodeFunctionCall(local, 'setMessage', ['hi']);
  assert.equal(out.slice(10, 74), '0'.repeat(62) + '20');
  assert.equal(out.slice(74, 138), '0'.repeat(62) + '02');
  assert.equal(out.slice(138, 202), '6869' + '0'.repeat(60));
});

test('rejects wrong argument count', () => {
  assert.throws(() => encodeArguments([{ type: 'bool' }], []), /argument count/);
});
