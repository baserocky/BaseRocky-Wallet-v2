import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { compile as compileTailwind, optimize as optimizeCss } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC_DIR = path.join(ROOT, 'public');
const EXCLUDED_PUBLIC = path.join(PUBLIC_DIR, 'assets', 'aistudio');

function collectEnvDefines() {
  const defines = {
    'process.env.NODE_ENV': '"production"',
    'import.meta.env.MODE': '"production"',
    'import.meta.env.PROD': 'true',
    'import.meta.env.DEV': 'false',
    'import.meta.env.SSR': 'false',
    'import.meta.env.BASE_URL': '"/"',
  };
  for (const [k, v] of Object.entries(process.env)) {
    if (k.startsWith('VITE_') && typeof v === 'string') {
      defines[`import.meta.env.${k}`] = JSON.stringify(v);
    }
  }
  return defines;
}

async function buildCss() {
  const cssPath = path.join(ROOT, 'src', 'index.css');
  const rawCss = fs.readFileSync(cssPath, 'utf8');
  const compiler = await compileTailwind(rawCss, {
    base: path.dirname(cssPath),
    onDependency: () => {},
  });

  const sources = [
    { base: path.join(ROOT, 'src'), pattern: '**/*.{ts,tsx,js,jsx,mjs,cjs,css,html}', negated: false },
    { base: ROOT, pattern: 'index.html', negated: false },
    ...(compiler.sources || []),
  ];
  if (compiler.root && compiler.root !== 'none') {
    sources.push({ ...compiler.root, negated: false });
  }

  const scanner = new Scanner({ sources });
  const candidates = scanner.scan();
  const builtCss = compiler.build(candidates);
  const optimized = optimizeCss(builtCss, {
    file: cssPath,
    minify: true,
  });

  const hash = crypto.createHash('sha256').update(optimized.code).digest('hex').slice(0, 8);
  const outRel = `assets/index-${hash}.css`;
  const outAbs = path.join(DIST, outRel);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, optimized.code, 'utf8');
  return { outRel, bytes: Buffer.byteLength(optimized.code, 'utf8') };
}

async function buildClientJs() {
  const ignoreCssPlugin = {
    name: 'ignore-css-entry',
    setup(build) {
      build.onLoad({ filter: /\.css$/ }, () => ({
        contents: '',
        loader: 'js',
      }));
    },
  };

  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, 'src', 'main.tsx')],
    outdir: DIST,
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    minify: true,
    sourcemap: false,
    metafile: true,
    treeShaking: true,
    legalComments: 'none',
    mainFields: ['browser', 'module', 'main'],
    conditions: ['browser', 'import', 'module', 'default'],
    entryNames: 'assets/index-[hash]',
    chunkNames: 'assets/[name]-[hash]',
    assetNames: 'assets/[name]-[hash]',
    publicPath: '/',
    alias: {
      '@': ROOT,
    },
    define: collectEnvDefines(),
    loader: {
      '.png': 'file',
      '.jpg': 'file',
      '.jpeg': 'file',
      '.webp': 'file',
      '.gif': 'file',
      '.svg': 'file',
      '.ico': 'file',
      '.woff': 'file',
      '.woff2': 'file',
      '.ttf': 'file',
    },
    plugins: [ignoreCssPlugin],
    logLevel: 'warning',
  });

  const outputs = Object.entries(result.metafile.outputs);
  const entry = outputs.find(([, info]) => info.entryPoint === 'src/main.tsx');
  if (!entry) {
    throw new Error('Could not locate compiled client entry in esbuild metafile');
  }
  const entryRel = path.relative(DIST, path.resolve(ROOT, entry[0])).replace(/\\/g, '/');
  return { entryRel, chunkCount: outputs.filter(([p]) => p.endsWith('.js')).length };
}

function writeIndexHtml(entryRel, cssRel) {
  const htmlPath = path.join(ROOT, 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');
  const scriptRegex = /<script\s+type="module"\s+src="\/src\/main\.tsx"><\/script>/;
  if (!scriptRegex.test(html)) {
    throw new Error('Could not find /src/main.tsx module script tag in index.html');
  }
  const tags = [
    `<script type="module" crossorigin src="/${entryRel}"></script>`,
    `<link rel="stylesheet" crossorigin href="/${cssRel}" />`,
  ].join('\n    ');
  html = html.replace(scriptRegex, tags);
  fs.writeFileSync(path.join(DIST, 'index.html'), html, 'utf8');
}

function copyPublicClean() {
  if (!fs.existsSync(PUBLIC_DIR)) return;
  fs.cpSync(PUBLIC_DIR, DIST, {
    recursive: true,
    force: true,
    filter: (src) => src !== EXCLUDED_PUBLIC && !src.startsWith(EXCLUDED_PUBLIC + path.sep),
  });
}

async function buildServer() {
  await esbuild.build({
    entryPoints: [path.join(ROOT, 'server.ts')],
    outfile: path.join(DIST, 'server.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    sourcemap: false,
    logLevel: 'warning',
  });
}

async function main() {
  const t0 = performance.now();
  process.env.NODE_ENV = 'production';
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  const cssInfo = await buildCss();
  const jsInfo = await buildClientJs();
  writeIndexHtml(jsInfo.entryRel, cssInfo.outRel);
  copyPublicClean();
  await buildServer();

  const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
  console.log(
    `Build completed in ${elapsed}s | entry=${jsInfo.entryRel} (${jsInfo.chunkCount} js chunks) | css=${cssInfo.outRel} (${(cssInfo.bytes / 1024).toFixed(1)} kB) | server=dist/server.cjs`
  );
}

main().catch((err) => {
  console.error('[build-prod] Build failed:', err);
  process.exit(1);
});
