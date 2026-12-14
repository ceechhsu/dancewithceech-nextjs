import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {avatars} from './renderer'
import {groove, isMotion, loadMoves, sample, type Film} from './motion'

const names=['two-step','roger-rabbit','running-man','twirl-and-lock','leo-walk','skeeter-to-scooby'] as const
const source=(name:string):Film=>JSON.parse(readFileSync(new URL('../public/beatfirst-v2/choreography.json',import.meta.url),'utf8'))[name]

test('the cast offers one male and one female character per decade with independent keys',()=>{
  assert.equal(new Set(avatars.map(a=>a.id)).size,6)
  for(const era of ['70s','80s','90s']) {
    const group=avatars.filter(a=>a.era===era)
    assert.deepEqual(group.map(a=>a.presentation).sort(),['female','male'])
  }
})

test('a hit follows tracked positions, the last pose holds, and a missed accent keeps the feet planted',()=>{
  for (const name of names) {
    const film=source(name)
    assert(isMotion(film))
    assert(!isMotion(film.slice(1)))
    assert(!isMotion([film[0].slice(1),...film.slice(1)]))
    assert(!isMotion(film.map(p=>p.map(j=>[...j,Infinity]))))
    for(let i=0;i<128;i++){
      assert.deepEqual(sample(film,i),film[i])
      assert.deepEqual(groove(film[i],.25).slice(11),film[i].slice(11))
      if(i===127) break
      const mid=sample(film,i+.5)
      for(let j=0;j<17;j++)for(let axis=0;axis<3;axis++){
        assert(Math.abs(mid[j][axis]-(film[i][j][axis]+film[i+1][j][axis])/2)<1e-9)
      }
    }
    assert.deepEqual(sample(film,127.9),film[127])
    assert.deepEqual(sample(film,-1),film[0])
  }
})

test('the built motion file contains only tracked poses, with depth applied to Running Man',async t=>{
  const bytes=readFileSync('public/beatfirst-v2/choreography.json','utf8')
  assert.deepEqual(Object.keys(JSON.parse(bytes)),names)
  t.mock.method(globalThis,'fetch',async()=>new Response(bytes))
  const moves=await loadMoves()
  for(const key of names){
    const original=source(key)
    for(const [index,pose] of moves[key].entries()){
      for(const [j,[x,y,z]] of pose.entries()){
        const [ox,oy,oz]=original[index][j]
        assert(Math.abs(x-ox-(key==='running-man'?.32*oz:0))<.00001)
        assert(Math.abs(y-oy)<.00001&&Math.abs(z-oz)<.00001)
      }
    }
  }
})

test('the second performance restarts at normal speed and finishes on the last frame',async()=>{
  const {repeatedPose}=await import('./motion')
  for (const name of names) {
    const clip=source(name)
    for(let i=0;i<128;i++)assert.deepEqual(repeatedPose(clip,128+i),clip[i])
    const end=repeatedPose(clip,127.999)
    assert(end.every((p,i)=>p.every((v,k)=>Math.abs(v-clip[0][i][k])<1e-5)))
  }
})
