const assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const loops=Function('return '+src.match(/const studioLoops=(.*)/)[1])()
assert.equal(new Set(loops).size,6)
for(const slug of loops)assert.ok(fs.statSync('district/music/studio-'+slug+'.mp3').size>100000)
const phase=Function('pi','return '+src.match(/const footPlant=(.*)/)[1])(Math.PI)
for(let step=0;step<100;step++){
 const t=(step+.68)*Math.PI
 assert.equal(phase(t-.001),step-1)
 assert.equal(phase(t+.001),step)
}
const calls=[]
const check=Function('calls',`
const stepContext={state:'running',createGain:()=>({gain:{},connect(){}}),createBufferSource:()=>({playbackRate:{},connect(){return this},start(){calls.push(this.buffer)}})}
let room=false,sound=true,box={},document={},danceClock=false,signingOut=false,phones={},stepSounds=['street','studio']
${src.slice(src.indexOf('function playStep('),src.indexOf('let strideTime='))}
playStep(0);room=true;playStep(1);sound=false;playStep(2);sound=true;box.open=true;playStep(3);box.open=false;document.hidden=true;playStep(4)
`)
check(calls)
assert.deepEqual(calls,['street','studio'])
console.log('Six tracks, 100 foot plants, both surfaces and muting passed')
