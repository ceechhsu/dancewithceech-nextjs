const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const src=fs.readFileSync(__dirname+'/../district/city.js','utf8')
const tracks=require('../district/studio-cuts.json')
function club(instrumentals){
 const setup=src.slice(src.indexOf('const clubClassics='),src.indexOf('let discs='))
 const edits=src.slice(src.indexOf('function tempoLabel('),src.indexOf('async function readEdit('))
 const constants=['catalog','moves','studioLoops'].map(name=>src.match(new RegExp('^const '+name+'=.*','m'))[0]).join('\n')
 return Function('instrumentals',[constants,setup,edits,'return {library:recordLibrary(),draw:drawRecords}'].join('\n'))(instrumentals)
}

test('Vinyl Club includes all 37 active tracks, the longest take per song, and no voice or effect files',()=>{
 const {library}=club(tracks)
 const unique=new Set(library.map(song=>song.slug))
 assert.equal(unique.size,37)
 assert.equal(library.length,unique.size)
 assert.equal(new Set(library.map(song=>song.title)).size,37)
 for(const track of tracks){
  const pick=library.find(song=>song.title===track.title)
  assert.equal(pick.slug,track.slug+(track.bars===4?'-8':''))
  assert.equal(pick.bpm,track.bpm)
 }
 for(const slug of ['instrumental-bye-bye-bye','instrumental-swish-swish-snl','1970','1980','1990','2000','district'])assert.ok(unique.has(slug))
 assert.equal(library.filter(song=>song.slug.startsWith('studio-')).length,6)
})

test('every record can be selected and the previous five stay out on the next visit, with or without the pack',()=>{
 for(const songs of [tracks,[]]){
  const {library,draw}=club(songs)
  const titles=new Set(library.map(t=>t.title))
  const reached=new Set()
  for(let i=0;i<titles.size;i++){
   const set=draw(library,[],()=>(i+.5)/titles.size)
   reached.add(set[0].title)
  }
  assert.deepEqual(reached,titles)
  let last=[],n=17
  const random=()=>((n=(n*16807)%2147483647)/2147483647)
  for(let visit=0;visit<500;visit++){
   const next=draw(library,last,random)
   assert.equal(next.length,5)
   assert.equal(new Set([...last,...next].map(t=>t.title)).size,last.length+5)
   last=next
  }
  for(const {slug} of library){
   if(slug.startsWith('instrumental-'))assert.ok(songs.length)
   else assert.ok(fs.statSync(__dirname+'/../district/music/'+slug+'.mp3').size>0)
  }
 }
})
