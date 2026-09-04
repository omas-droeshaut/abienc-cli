import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { encodeFunctionCall, parseAbi } from './abi.ts';

type Options = {
  abiPath: string;
  fn?: string;
  args: string[];
  stream: boolean;
};

function parseOptions(argv: string[]): Options {
  if (argv.length === 0) throw new Error('usage: abienc <abi.json> <function> --args a,b');
  const abiPath = argv[0];
  let fn: string | undefined;
  let args: string[] = [];
  let stream = false;
  for (let i = 1; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--stream') {
      stream = true;
    } else if (token === '--args') {
      const raw = argv[i + 1] ?? '';
      i += 1;
      args = raw.length === 0 ? [] : raw.split(',').map((item) => item.trim());
    } else if (!fn) {
      fn = token;
    } else {
      throw new Error(`unexpected argument: ${token}`);
    }
  }
  return { abiPath, fn, args, stream };
}

async function run(): Promise<number> {
  const options = parseOptions(process.argv.slice(2));
  const abi = parseAbi(readFileSync(options.abiPath, 'utf8'));
  if (options.stream) {
    const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
    for await (const line of lines) {
      const text = line.trim();
      if (text.length === 0) continue;
      const job = JSON.parse(text) as { function?: string; name?: string; args?: unknown[] };
      const name = job.function ?? job.name;
      if (!name) throw new Error('stream job missing function');
      const args = (job.args ?? []).map((value) => String(value));
      console.log(encodeFunctionCall(abi, name, args));
    }
    return 0;
  }
  if (!options.fn) throw new Error('function name required');
  console.log(encodeFunctionCall(abi, options.fn, options.args));
  return 0;
}

run().then((code) => {
  process.exitCode = code;
}).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`abienc: ${message}`);
  process.exitCode = 1;
});
