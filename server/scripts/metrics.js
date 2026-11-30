/* eslint-disable no-console */
/**
 * Static code analysis metrics: lines of code, function count, cyclomatic-complexity
 * warnings and lint issues (via the ESLint Node API), plus test coverage if available.
 * Writes reports/metrics.json and prints a summary table (used in the CI pipeline).
 */
const fs = require('fs');
const path = require('path');
const { ESLint } = require('eslint');

const ROOT = path.resolve(__dirname, '..');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : [];
  });
}

async function main() {
  const files = walk(path.join(ROOT, 'src'));
  let loc = 0;
  let comments = 0;
  let functions = 0;
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    for (const l of lines) {
      const t = l.trim();
      if (!t) continue;
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) comments += 1;
      else loc += 1;
    }
    functions += (fs.readFileSync(f, 'utf8').match(/function\b|=>/g) || []).length;
  }

  const eslint = new ESLint({ cwd: ROOT });
  const results = await eslint.lintFiles(['src']);
  const errors = results.reduce((s, r) => s + r.errorCount, 0);
  const warnings = results.reduce((s, r) => s + r.warningCount, 0);
  const complexity = results.flatMap((r) =>
    r.messages.filter((m) => m.ruleId === 'complexity').map((m) => `${path.relative(ROOT, r.filePath)}:${m.line} ${m.message}`),
  );

  let coverage = null;
  const covFile = path.join(ROOT, 'reports/coverage/coverage-summary.json');
  if (fs.existsSync(covFile)) coverage = JSON.parse(fs.readFileSync(covFile, 'utf8')).total;

  const metrics = {
    files: files.length,
    linesOfCode: loc,
    commentLines: comments,
    commentRatio: `${((comments / (loc + comments)) * 100).toFixed(1)}%`,
    functions,
    eslintErrors: errors,
    eslintWarnings: warnings,
    complexityHotspots: complexity,
    coverage: coverage && {
      lines: `${coverage.lines.pct}%`,
      statements: `${coverage.statements.pct}%`,
      functions: `${coverage.functions.pct}%`,
      branches: `${coverage.branches.pct}%`,
    },
  };

  fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'reports/metrics.json'), JSON.stringify(metrics, null, 2));
  console.table({ ...metrics, complexityHotspots: complexity.length, coverage: coverage ? `${coverage.lines.pct}% lines` : 'n/a' });
  if (errors > 0) process.exit(1);
}

main();
