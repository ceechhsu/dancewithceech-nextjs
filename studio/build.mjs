import { build } from 'esbuild'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { strict as assert } from 'node:assert'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const { lessons } = createRequire(import.meta.url)('./lessons.ts')
const output='public/beatfirst-v2/'
assert.equal(lessons.length,24)
const tracks=[...new Set(lessons.map(t=>t.audioId+'.mp3'))].sort()
assert.equal(tracks.length,24)
assert.deepEqual((await readdir(output+'audio')).sort(),tracks)
const charts = lessons.map(({bpm,offsets,beats})=>({bpm,offsets,beats}))
const {outputFiles:[bundle]}=await build({
  entryPoints:['studio/game.ts'],bundle:true,platform:'browser',minify:true,
  write:false,target:['chrome98','safari15'],outfile:output+'game.js'
})
for (const [name,value] of [[output+'game.js',bundle.text],['src/lib/beatfirst-studio-charts.json',JSON.stringify(charts,null,2)+'\n']]) {
  if (process.argv.includes('--check')) {
    if (await readFile(name,'utf8')!==value) throw Error('Rebuild '+name+' with node --import tsx studio/build.mjs')
  } else await writeFile(name,value)
}
console.log('Verified 24 recordings and 24 matching scoring charts.')
