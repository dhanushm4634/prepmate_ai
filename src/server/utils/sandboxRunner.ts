import { execFile } from 'node:child_process';
import path from 'node:path';

export interface SandboxTestResult {
  ok: boolean;
  passedCount: number;
  totalCount: number;
  results: Array<{
    index: number;
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
  }>;
  logs: string[];
  error?: string;
}

const BLOCKED_PYTHON_PATTERNS = [
  /\bimport\s+(os|sys|subprocess|socket|http|urllib|shutil|pathlib|ctypes|importlib|pty|fcntl)\b/,
  /\bfrom\s+(os|sys|subprocess|socket|http|urllib|shutil|pathlib|ctypes|importlib|pty|fcntl)\b/,
  /\b(__import__|eval|exec|open|compile|globals|locals)\s*\(/,
];

export async function runInSandbox(params: {
  language: string;
  code: string;
  testCases: Array<{ input: string; expected: string }>;
}): Promise<SandboxTestResult> {
  if (params.language === 'python') {
    for (const pattern of BLOCKED_PYTHON_PATTERNS) {
      if (pattern.test(params.code)) {
        return {
          ok: false,
          passedCount: 0,
          totalCount: params.testCases.length,
          results: [],
          logs: [],
          error: 'Restricted system module or builtin is disabled in the coding sandbox.',
        };
      }
    }

    const pyWrapper = `
import json, sys
${params.code}
if 'solve' not in globals():
    raise RuntimeError('Please define def solve(data):')
cases = json.loads(sys.stdin.read())
results = []
passed_count = 0
for idx, tc in enumerate(cases):
    inp = json.loads(tc['input'])
    exp = json.loads(tc['expected'])
    actual = solve(inp)
    ok = json.dumps(actual, sort_keys=True) == json.dumps(exp, sort_keys=True)
    if ok:
        passed_count += 1
    results.append({'index': idx + 1, 'input': tc['input'], 'expected': tc['expected'], 'actual': json.dumps(actual), 'passed': ok})
print(json.dumps({'ok': True, 'passedCount': passed_count, 'totalCount': len(cases), 'results': results, 'logs': []}))
`;

    return new Promise((resolve) => {
      const child = execFile(
        'python3',
        ['-I', '-c', pyWrapper],
        { timeout: 2500, maxBuffer: 256 * 1024, env: {} },
        (err, stdout, stderr) => {
          if (err) {
            resolve({
              ok: false,
              passedCount: 0,
              totalCount: params.testCases.length,
              results: [],
              logs: [],
              error: stderr?.trim() || err.message || 'Python sandbox execution error',
            });
            return;
          }
          try {
            const parsed = JSON.parse(stdout.trim());
            resolve(parsed);
          } catch {
            resolve({
              ok: false,
              passedCount: 0,
              totalCount: params.testCases.length,
              results: [],
              logs: [],
              error: 'Invalid output from sandbox runner.',
            });
          }
        },
      );
      child.stdin?.write(JSON.stringify(params.testCases));
      child.stdin?.end();
    });
  }

  // Default: isolated Node.js VM worker subprocess with empty env
  const workerPath = path.resolve(process.cwd(), 'src/server/utils/jsSandboxWorker.mjs');
  return new Promise((resolve) => {
    const child = execFile(
      process.execPath,
      [workerPath],
      { timeout: 2500, maxBuffer: 256 * 1024, env: {} },
      (err, stdout, stderr) => {
        if (err && !stdout) {
          resolve({
            ok: false,
            passedCount: 0,
            totalCount: params.testCases.length,
            results: [],
            logs: [],
            error: stderr?.trim() || err.message || 'Sandbox timeout or execution error',
          });
          return;
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch {
          resolve({
            ok: false,
            passedCount: 0,
            totalCount: params.testCases.length,
            results: [],
            logs: [],
            error: 'Sandbox returned unreadable output.',
          });
        }
      },
    );
    child.stdin?.write(
      JSON.stringify({
        code: params.code,
        testCases: params.testCases,
      }),
    );
    child.stdin?.end();
  });
}
