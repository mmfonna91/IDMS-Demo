// Bundles the same screens into preview/dist, which opens without a server. GitHub Pages serves this folder.
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('preview/dist', { recursive: true })
await build({ entryPoints: ['preview/main.tsx'], bundle: true, outfile: 'preview/dist/app.js', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, minifySyntax: true, charset: 'utf8' })
copyFileSync('app/globals.css', 'preview/dist/app.css')
copyFileSync('app/icon.svg', 'preview/dist/icon.svg')
for (const f of ['mice-enjinering.png']) copyFileSync(`public/${f}`, `preview/dist/${f}`)
writeFileSync('preview/dist/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>IDMS demo</title>
<meta name="robots" content="noindex">
<link rel="icon" href="icon.svg">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="app.css"></head><body><div id="root" style="height:100%"></div><script src="app.js"></script></body></html>
`)
