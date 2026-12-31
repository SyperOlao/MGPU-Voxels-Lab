import {build} from 'esbuild'
import {readFile, writeFile} from 'node:fs/promises'
import {cppNotices} from './cppNotices.mjs'

// Keep Clang as inert text until the first run. A blob worker can read the
// embedded data URLs even when Start.html is opened directly via file://.
const worker = await build({
  entryPoints: ['src/cppWorker.ts'], write:false, bundle:true,
  loader:{'.gz':'dataurl'}, minify:true, format:'iife', target:'es2022'
})
const workerScript = worker.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const notices = (await cppNotices()).replace(/<\/script/gi,'<\\/script')
const result = await build({
  entryPoints: ['src/main.tsx'],
  outfile: 'bundle.js',
  write: false,
  bundle: true,
  loader: {'.wasm': 'dataurl', '.cpp': 'text'},
  minify: true,
  legalComments: 'inline',
  jsx: 'automatic',
  format: 'iife',
  target: 'es2022',
  define: {
    'import.meta.url': '""',
    'process.env.NODE_ENV': '"production"',
    'import.meta.env.VITE_FIREBASE_CONFIG': '"off"',
    'import.meta.env.VITE_FIREBASE_EMULATORS': 'false',
    'import.meta.env.DEV': 'false'
  }
})
const code = ext => result.outputFiles.find(f=>f.path.endsWith(ext)).text
const icon = 'data:image/svg+xml;base64,' + (await readFile('public/favicon.svg')).toString('base64')
const script = code('.js').replaceAll('./favicon.svg', icon).replace(/<\/script/gi,'<\\/script')
const html = (await readFile('index.html','utf8'))
  .replace('./favicon.svg', icon)
  .replace('</head>', () => '<style>'+code('.css')+'</style></head>')
  .replace('<script type="module" src="./src/main.tsx"></script>', () =>
    '<script type="text/plain" id="cpp-notices">'+notices+'</script>'+
    '<script type="text/plain" id="cpp-worker">'+workerScript+'</script><script>'+script+'</script>')
await writeFile('Start.html', html)
console.log('Start.html ready')
