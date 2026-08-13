export type AbiParameter = {
  name?: string;
  type: string;
  components?: AbiParameter[];
};

export type AbiItem = {
  type: string;
  name?: string;
  inputs?: AbiParameter[];
};

export type Abi = AbiItem[];

type Encoded = {
  dynamic: boolean;
  data: string;
};

const MASK = (1n << 64n) - 1n;

const RC = [
  0x0000000000000001n,
  0x0000000000008082n,
  0x800000000000808an,
  0x8000000080008000n,
  0x000000000000808bn,
  0x0000000080000001n,
  0x8000000080008081n,
  0x8000000000008009n,
  0x000000000000008an,
  0x0000000000000088n,
  0x0000000080008009n,
  0x000000008000000an,
  0x000000008000808bn,
  0x800000000000008bn,
  0x8000000000008089n,
  0x8000000000008003n,
  0x8000000000008002n,
  0x8000000000000080n,
  0x000000000000800an,
  0x800000008000000an,
  0x8000000080008081n,
  0x8000000000008080n,
  0x0000000080000001n,
  0x8000000080008008n
];

const ROT = [
  0, 1, 62, 28, 27,
  36, 44, 6, 55, 20,
  3, 10, 43, 25, 39,
  41, 45, 15, 21, 8,
  18, 2, 61, 56, 14
];

function rotl(value: bigint, shift: number): bigint {
  if (shift === 0) return value & MASK;
  const bits = BigInt(shift);
  return ((value << bits) | (value >> (64n - bits))) & MASK;
}

function keccakF(state: bigint[]): void {
  for (let round = 0; round < 24; round += 1) {
    const c = [0n, 0n, 0n, 0n, 0n];
    for (let x = 0; x < 5; x += 1) {
      c[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    const d = [0n, 0n, 0n, 0n, 0n];
    for (let x = 0; x < 5; x += 1) {
      d[x] = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1);
    }
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        state[x + 5 * y] = (state[x + 5 * y] ^ d[x]) & MASK;
      }
    }
    const b = new Array<bigint>(25).fill(0n);
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(state[x + 5 * y], ROT[x + 5 * y]);
      }
    }
    for (let y = 0; y < 5; y += 1) {
      for (let x = 0; x < 5; x += 1) {
        const i = x + 5 * y;
        state[i] = (b[i] ^ ((~b[(x + 1) % 5 + 5 * y]) & b[(x + 2) % 5 + 5 * y])) & MASK;
      }
    }
    state[0] = (state[0] ^ RC[round]) & MASK;
  }
}

export function keccak256(input: Uint8Array): Uint8Array {
  const rate = 136;
  const state = new Array<bigint>(25).fill(0n);
  const blocks = Math.ceil((input.length + 1) / rate);
  const padded = new Uint8Array(blocks * rate);
  padded.set(input);
  padded[input.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  for (let offset = 0; offset < padded.length; offset += rate) {
    for (let lane = 0; lane < 17; lane += 1) {
      let value = 0n;
      for (let byte = 0; byte < 8; byte += 1) {
        value |= BigInt(padded[offset + lane * 8 + byte]) << BigInt(8 * byte);
      }
      state[lane] = (state[lane] ^ value) & MASK;
    }
    keccakF(state);
  }
  const out = new Uint8Array(32);
  for (let lane = 0; lane < 4; lane += 1) {
    for (let byte = 0; byte < 8; byte += 1) {
      out[lane * 8 + byte] = Number((state[lane] >> BigInt(8 * byte)) & 0xffn);
    }
  }
  return out;
}

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

export function selector(signature: string): string {
  const digest = keccak256(new TextEncoder().encode(signature));
  return '0x' + toHex(digest.slice(0, 4));
}

export function parseAbi(text: string): Abi {
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error('ABI must be a JSON array');
  return parsed as Abi;
}

function stripHex(value: string): string {
  return value.startsWith('0x') || value.startsWith('0X') ? value.slice(2) : value;
}

function uintWord(value: bigint): string {
  if (value < 0n) throw new Error('negative uint');
  if (value >= (1n << 256n)) throw new Error('uint overflow');
  return value.toString(16).padStart(64, '0');
}

function encodeUint(value: unknown): string {
  return uintWord(BigInt(String(value)));
}

function encodeInt(value: unknown): string {
  let v = BigInt(String(value));
  if (v < 0n) v = (1n << 256n) + v;
  if (v < 0n || v >= (1n << 256n)) throw new Error('int overflow');
  return v.toString(16).padStart(64, '0');
}

function encodeAddress(value: unknown): string {
  const hex = stripHex(String(value));
  if (!/^[0-9a-fA-F]{40}$/.test(hex)) throw new Error('invalid address');
  return hex.toLowerCase().padStart(64, '0');
}

function encodeBytes32(value: unknown): string {
  const hex = stripHex(String(value));
  if (!/^[0-9a-fA-F]{0,64}$/.test(hex)) throw new Error('invalid bytes32');
  return hex.padEnd(64, '0');
}

function encodeBool(value: unknown): string {
  if (value === true || value === 'true' || value === '1' || value === 1) return uintWord(1n);
  if (value === false || value === 'false' || value === '0' || value === 0) return uintWord(0n);
  throw new Error('invalid bool');
}

function encodeDynamicBytes(hex: string): Encoded {
  if (hex.length % 2 !== 0) throw new Error('odd hex length');
  const padded = hex.padEnd(Math.ceil(hex.length / 64) * 64, '0');
  return { dynamic: true, data: uintWord(BigInt(hex.length / 2)) + padded };
}

function encodeValue(type: string, value: unknown): Encoded {
  if (type.endsWith('[]')) {
    const inner = type.slice(0, -2);
    const values = Array.isArray(value) ? value : String(value).split(',');
    const encoded = values.map((item) => encodeValue(inner, item));
    const headLen = encoded.length * 32;
    let tailLen = 0;
    const heads: string[] = [];
    const tails: string[] = [];
    for (const item of encoded) {
      if (item.dynamic) {
        heads.push(uintWord(BigInt(headLen + tailLen)));
        tails.push(item.data);
        tailLen += item.data.length / 2;
      } else {
        heads.push(item.data);
      }
    }
    return { dynamic: true, data: uintWord(BigInt(values.length)) + heads.join('') + tails.join('') };
  }
  if (type === 'address') return { dynamic: false, data: encodeAddress(value) };
  if (type === 'bool') return { dynamic: false, data: encodeBool(value) };
  if (type === 'string') {
    const bytes = new TextEncoder().encode(String(value));
    return encodeDynamicBytes(toHex(bytes));
  }
  if (type === 'bytes') return encodeDynamicBytes(stripHex(String(value)));
  if (type === 'bytes32') return { dynamic: false, data: encodeBytes32(value) };
  if (type.startsWith('uint')) return { dynamic: false, data: encodeUint(value) };
  if (type.startsWith('int')) return { dynamic: false, data: encodeInt(value) };
  throw new Error(`unsupported type: ${type}`);
}

export function encodeArguments(params: AbiParameter[], args: unknown[]): string {
  if (params.length !== args.length) throw new Error('argument count mismatch');
  const encoded = params.map((param, index) => encodeValue(param.type, args[index]));
  const headLen = encoded.length * 32;
  let tailLen = 0;
  const heads: string[] = [];
  const tails: string[] = [];
  for (const item of encoded) {
    if (item.dynamic) {
      heads.push(uintWord(BigInt(headLen + tailLen)));
      tails.push(item.data);
      tailLen += item.data.length / 2;
    } else {
      heads.push(item.data);
    }
  }
  return heads.join('') + tails.join('');
}

export function encodeFunctionCall(abi: Abi, name: string, args: unknown[]): string {
  const item = abi.find((entry) => entry.type === 'function' && entry.name === name);
  if (!item) throw new Error(`function not found: ${name}`);
  const inputs = item.inputs ?? [];
  const signature = `${name}(${inputs.map((input) => input.type).join(',')})`;
  return selector(signature) + encodeArguments(inputs, args);
}
