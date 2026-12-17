import vm from 'node:vm';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  raw += chunk;
});

process.stdin.on('end', () => {
  try {
    const payload = JSON.parse(raw);
    const { code, testCases } = payload;

    const logs = [];
    const sandbox = Object.create(null);
    sandbox.console = {
      log: (...args) => logs.push(args.map((a) => JSON.stringify(a)).join(' ')),
    };
    sandbox.JSON = JSON;
    sandbox.Math = Math;
    sandbox.Array = Array;
    sandbox.Object = Object;
    sandbox.String = String;
    sandbox.Number = Number;
    sandbox.Boolean = Boolean;
    sandbox.Map = Map;
    sandbox.Set = Set;

    const context = vm.createContext(sandbox, {
      codeGeneration: { strings: false, wasm: false },
    });

    const script = new vm.Script(
      `"use strict";\n${code}\nif (typeof solve !== 'function') { throw new Error('Please define function solve(input)'); }\nsolve;`,
    );
    const solveFn = script.runInContext(context, { timeout: 1000 });

    const results = [];
    let passedCount = 0;

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const parsedInput = JSON.parse(tc.input);
      const expected = JSON.parse(tc.expected);
      const actual = solveFn(parsedInput);
      const passed = JSON.stringify(actual) === JSON.stringify(expected);
      if (passed) passedCount++;
      results.push({
        index: i + 1,
        input: tc.input,
        expected: tc.expected,
        actual: JSON.stringify(actual),
        passed,
      });
    }

    process.stdout.write(
      JSON.stringify({
        ok: true,
        passedCount,
        totalCount: testCases.length,
        results,
        logs,
      }),
    );
  } catch (err) {
    process.stdout.write(
      JSON.stringify({
        ok: false,
        error: err && err.message ? err.message : 'Execution failed',
        passedCount: 0,
        totalCount: 0,
        results: [],
        logs: [],
      }),
    );
  }
});
