// Optional maintainer task. The static build already contains the result.
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const src = process.argv[2]
if (!src) throw Error('Pass the path to the original Marvelous checkout.')
const out = resolve('public/chess')
const tmp = resolve('.cache/chess-lab/build')
mkdirSync(tmp, { recursive: true })
mkdirSync(out, { recursive: true })
const source = join(src, 'src')
const sha = (b) => createHash('sha256').update(b).digest('hex')
const net = readFileSync(join(src, 'net/marvelous.nnue'))
if (sha(net) !== '60c677693dcec0b8e93246a58fe11edf7fafdf126bd50709967ebbcd9af29f36')
  throw Error('Expected the Marvelous 1.0 trained network.')
const files = readdirSync(source)
  .filter((f) => /\.(?:cpp|h)$/.test(f))
  .sort()
const identity = sha(Buffer.concat(files.map((f) => readFileSync(join(source, f)))))
if (identity !== 'c1562fa5519dd343271284bd6b7907740cd26de65abba3c8fc672b6108639444')
  throw Error('Expected Marvelous commit 5097cc20c6f2b68bbeb05b91fa16a69608bdecbe')
for (const file of files) cpSync(join(source, file), join(tmp, file))

// The Web Worker is the sole search thread. Concurrency, termination and
// timeouts live one level up. Keep NNUE, movegen, search and evaluation intact.
function replace(file, pattern, body) {
  const path = join(tmp, file),
    before = readFileSync(path, 'utf8')
  if (!pattern.test(before)) throw Error('Unexpected source in ' + file)
  writeFileSync(path, before.replace(pattern, body))
}
replace(
  'tt.cpp',
  /    threads = std::max\(1, threads\);[\s\S]*?    for \(auto& th : pool\) th.join\(\);/,
  '    std::memset(table, 0, total);',
)
replace(
  'search.cpp',
  /#if defined\(_WIN32\)\n\/\/ the stack size[\s\S]*?\n#endif/,
  `
struct SearchThread {
  SearchThread() = default;
  template<typename F> explicit SearchThread(F&& run) { run(); }
  bool joinable() const { return false; }
  void join() {}
};`,
)
replace(
  'search.cpp',
  /std::this_thread::sleep_for\(std::chrono::milliseconds\(1\)\);/,
  'stopFlag = true;',
)
replace(
  'search.cpp',
  /std::this_thread::sleep_for\(std::chrono::milliseconds\(1\)\);/,
  'stopFlag = true;',
)
cpSync(new URL('bridge.cpp', import.meta.url), join(tmp, 'bridge.cpp'))

// Precompute only the deterministic magic multipliers from Marvelous itself,
// sparing every visitor the random-candidate search (especially on phones).
cpSync(new URL('magics.cpp', import.meta.url), join(tmp, 'magics.cpp'))
const compiler = process.env.EMXX || 'em++'
const discover = spawnSync(
  process.env.CXX || 'c++',
  ['-std=c++20', '-O3', 'bitboard.cpp', 'magics.cpp', '-o', 'magics'],
  { cwd: tmp, stdio: 'inherit' },
)
if (discover.status !== 0) throw discover.error ?? Error('Magic finder failed')
const results = spawnSync(join(tmp, 'magics'), [], { cwd: tmp, encoding: 'utf8' })
if (results.status !== 0 || !/^(0x[a-f0-9]+ULL,){128}$/.test(results.stdout))
  throw Error('Unexpected multipliers')
replace(
  'bitboard.cpp',
  /    Prng rng\{.+\};/,
  '    constexpr Bitboard fixed[128] = {' + results.stdout + '};',
)
replace(
  'bitboard.cpp',
  /        for \(int i = 0; i < size;\) \{[\s\S]+?\n        \}/,
  '        m.magic = fixed[(magics == BishopMagics ? 64 : 0) + s];\n' +
    '        for(int i=0;i<size;++i) m.attacks[m.index(occupancy[i])] = reference[i];',
)

for (const fast of [true, false]) {
  const file = fast ? 'marvelous-simd.wasm' : 'marvelous.wasm'
  const command = [
    '-std=c++20',
    '-O3',
    '-flto',
    '-DNDEBUG',
    ...(fast ? ['-msimd128'] : []),
    '-sSTANDALONE_WASM=1',
    '--no-entry',
    '-sFILESYSTEM=0',
    '-sINITIAL_MEMORY=64MB',
    '-sSTACK_SIZE=4MB',
    '-sEXPORTED_FUNCTIONS=_network,_moves,_boot,_think',
    'bitboard.cpp',
    'eval.cpp',
    'movegen.cpp',
    'movepick.cpp',
    'position.cpp',
    'search.cpp',
    'tt.cpp',
    'bridge.cpp',
    '-o',
    file,
  ]
  const build = spawnSync(compiler, command, { cwd: tmp, stdio: 'inherit' })
  if (build.status !== 0) throw build.error ?? Error('Build failed')
  const bytes = readFileSync(join(tmp, file))
  const module = new WebAssembly.Module(bytes)
  console.log(
    file,
    bytes.length,
    sha(bytes),
    WebAssembly.Module.imports(module).map((i) => i.name),
  )
  writeFileSync(join(out, file), bytes)
}

// Lossless predictive packing. Features for different king buckets share a
// distribution. Encode signed distances from the mean of preceding buckets,
// with a three-byte escape for outliers. The worker reverses this in place.
const stride = 768 * 1024,
  sum = new Int32Array(stride)
const packed = Buffer.alloc((net.length * 3) / 2)
let n = 0
for (let i = 0; i < net.length / 2; i++) {
  const v = net.readInt16LE(i * 2),
    j = i % stride,
    b = Math.floor(i / stride)
  const p = b > 0 && b < 16 ? Math.trunc(sum[j] / b) : 0
  sum[j] += v
  const delta = v - p
  if (delta >= -127 && delta <= 127) packed[n++] = delta
  else {
    packed[n++] = 128
    packed.writeInt16LE(v, n)
    n += 2
  }
}
const weights = gzipSync(packed.subarray(0, n), { level: 9 })
console.log('weights', net.length, n, weights.length, sha(weights))
writeFileSync(join(out, 'marvelous-60c67769.bin'), weights)
cpSync(join(src, 'LICENSE'), join(out, 'Marvelous-LICENSE.txt'))

const sdk = process.env.EMSCRIPTEN || join(process.env.EMSDK, 'upstream/emscripten')
const licenses = [
  'LICENSE',
  'system/lib/libc/musl/COPYRIGHT',
  ...['libcxx', 'libcxxabi', 'compiler-rt'].map((lib) => 'system/lib/' + lib + '/LICENSE.TXT'),
]
writeFileSync(
  join(out, 'Runtime-LICENSE.txt'),
  licenses
    .map(
      (f) =>
        'Emscripten 7.0.5 · ' +
        f +
        '\n\n' +
        readFileSync(join(sdk, f), 'utf8')
          .replace(/[ \t]+$/gm, '')
          .trimEnd(),
    )
    .join('\n\n') + '\n',
)
