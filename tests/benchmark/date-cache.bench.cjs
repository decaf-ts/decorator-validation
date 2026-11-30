/* global require, module, __dirname, process */
/* eslint-disable @typescript-eslint/no-require-imports */
const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const { join, dirname } = require("node:path");
const { performance } = require("node:perf_hooks");
const { deepStrictEqual } = require("node:assert");
const { cpus } = require("node:os");
const Module = require("node:module");
const ts = require("typescript");

const root = join(__dirname, "../..");
const optimized = require(join(root, "lib/cjs/utils/dates.cjs"));
// Compile the frozen compatibility oracle against the same built dependencies.
const source = readFileSync(
  join(root, "tests/fixtures/dates-legacy.ts"),
  "utf8"
)
  .replace(
    '"../../src/validation/Validators/constants"',
    JSON.stringify(join(root, "lib/cjs/validation/Validators/constants.cjs"))
  )
  .replace(
    '"../../src/utils/strings"',
    JSON.stringify(join(root, "lib/cjs/utils/strings.cjs"))
  );
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const reference = new Module(
  join(root, "tests/fixtures/dates-legacy.cjs"),
  module
);
reference.filename = reference.id;
reference.paths = Module._nodeModulePaths(dirname(reference.filename));
reference._compile(compiled.outputText, reference.filename);
const legacy = reference.exports;

const format = "dd-MM-yyyy HH:mm:ss:S";
const named = "EEEE, d MMMM yyyy HH:mm:ss:S aaa";
const dates = Array.from(
  { length: 256 },
  (_, i) =>
    new Date(2024, i % 12, (i % 28) + 1, i % 24, i % 60, i % 60, i % 1000)
);
const texts = dates.map((d) => legacy.formatDate(d, format));
for (let i = 0; i < dates.length; i++) {
  for (const pattern of [format, named])
    deepStrictEqual(
      optimized.formatDate(dates[i], pattern),
      legacy.formatDate(dates[i], pattern)
    );
  deepStrictEqual(
    optimized.dateFromFormat(texts[i], format).getTime(),
    legacy.dateFromFormat(texts[i], format).getTime()
  );
  deepStrictEqual(
    optimized.parseDate(format, dates[i]).getTime(),
    legacy.parseDate(format, dates[i]).getTime()
  );
}

const cases = [
  ["format numeric", (lib, i) => lib.formatDate(dates[i % 256], format).length],
  [
    "format named fallback",
    (lib, i) => lib.formatDate(dates[i % 256], named).length,
  ],
  [
    "parse string",
    (lib, i) => lib.dateFromFormat(texts[i % 256], format).getTime(),
  ],
  [
    "normalize and bind Date",
    (lib, i) => lib.parseDate(format, dates[i % 256]).getTime(),
  ],
  [
    "bind Date methods",
    (lib, i) =>
      lib.bindDateToString(new Date(dates[i % 256]), format).getTime(),
  ],
];
const iterations = 50000,
  warmup = 5000,
  rounds = 5;
const samples = [];
for (let caseIndex = 0; caseIndex < cases.length; caseIndex++) {
  const [operation, run] = cases[caseIndex];
  for (let round = 0; round < rounds; round++) {
    const checksums = [];
    for (const variant of (round + caseIndex) % 2
      ? ["optimized", "legacy"]
      : ["legacy", "optimized"]) {
      const lib = variant === "legacy" ? legacy : optimized;
      for (let i = 0; i < warmup; i++) run(lib, i);
      if (globalThis.gc) globalThis.gc();
      let checksum = 0;
      const start = performance.now();
      for (let i = 0; i < iterations; i++) checksum += run(lib, i);
      const elapsedMs = performance.now() - start;
      samples.push({
        operation,
        variant,
        round,
        elapsedMs,
        nsPerOperation: (elapsedMs * 1e6) / iterations,
        checksum,
      });
      checksums.push(checksum);
    }
    deepStrictEqual(checksums[0], checksums[1]);
  }
}
const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const comparison = cases.map(([operation]) => {
  const before = median(
    samples
      .filter((s) => s.operation === operation && s.variant === "legacy")
      .map((s) => s.nsPerOperation)
  );
  const after = median(
    samples
      .filter((s) => s.operation === operation && s.variant === "optimized")
      .map((s) => s.nsPerOperation)
  );
  return {
    operation,
    beforeNsPerOperation: before,
    afterNsPerOperation: after,
    reductionPercent: 100 * (1 - after / before),
  };
});
const output =
  process.argv[2] || join(root, "workdocs/benchmarks/date-cache.json");
mkdirSync(dirname(output), { recursive: true });
writeFileSync(
  output,
  JSON.stringify(
    {
      date: new Date().toISOString(),
      node: process.version,
      cpu: cpus()[0]?.model,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      format,
      iterations,
      warmup,
      rounds,
      gcBetweenBlocks: typeof globalThis.gc === "function",
      reproduction: "npm run build && node --expose-gc tests/benchmark/date-cache.bench.cjs",
      reference: "tests/fixtures/dates-legacy.ts",
      methodology:
        "Ordinary Node, compiled CJS utilities, frozen pre-change reference, identical dependencies and inputs; variant order alternates. GC outside each timed block when available. Values checked before timing and checksums compared after each pair. Medians of batch mean ns/operation; no machine-dependent pass thresholds. This is a utility microbenchmark, not repository latency.",
      comparison,
      samples,
    },
    null,
    2
  ) + "\n"
);
console.table(comparison);
console.log(`Results: ${output}`);
