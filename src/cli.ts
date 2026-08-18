import { readFileSync } from 'node:fs';
import { encodeFunctionCall, parseAbi } from './abi.ts';

function parseOptions(argv: string[]): { abiPath: string; fn: string; args: string[] } {
  if (argv.length < 2) throw new Error('usage: abienc <abi.json> <function> --args a,b');
  const abiPath = argv[0];
  const fn = argv[1];
  let args: string[] = [];
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--args') {
      const raw = argv[i + 1] ?? '';
      i += 1;
      args = raw.length === 0 ? [] : raw.split(',').map((item) => item.trim());
    }
  }
  return { abiPath, fn, args };
}

function main(): number {
  const options = parseOptions(process.argv.slice(2));
  const abi = parseAbi(readFileSync(options.abiPath, 'utf8'));
  console.log(encodeFunctionCall(abi, options.fn, options.args));
  return 0;
}

try {
  process.exitCode = main();
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`abienc: ${message}`);
  process.exitCode = 1;
}
