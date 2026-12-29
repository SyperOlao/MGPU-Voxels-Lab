import {build} from 'esbuild'
import {readFile, writeFile} from 'node:fs/promises'

// Bundle every asset into one classic script for file://, including the logo.
const result = await build({
  entryPoints: ['src/main.tsx'],
  outfile: 'bundle.js',
  write: false,
  bundle: true,
  loader: {'.wasm': 'dataurl'},
  minify: true,
  legalComments: 'inline',
  jsx: 'automatic',
  format: 'iife',
  target: 'es2022',
  define: {'process.env.NODE_ENV': '"production"'}
})
const code = ext => result.outputFiles.find(f=>f.path.endsWith(ext)).text
const icon = 'data:image/svg+xml;base64,' + (await readFile('public/favicon.svg')).toString('base64')
const script = code('.js').replaceAll('./favicon.svg', icon).replace(/<\/script/gi,'<\\/script')
const html = (await readFile('index.html','utf8'))
  .replace('./favicon.svg', icon)
  .replace('</head>', () => '<style>'+code('.css')+'</style></head>')
  .replace('<script type="module" src="./src/main.tsx"></script>', () => '<script>'+script+'</script>')
await writeFile('Start.html', html)
console.log('Start.html ready')
