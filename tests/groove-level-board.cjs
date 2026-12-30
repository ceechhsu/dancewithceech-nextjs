const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('district/city.js','utf8')
const code=src.slice(src.indexOf('let postingRank=null'),src.indexOf('topButton.onclick='))
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const row=i=>({level:i+1,name:'Member',score:100,style:{}})
function fixture(studio){
 const pending=[]
 const create=Function('studio','rankRequest',`
 let refreshes=0
 const spotlight={refresh(){refreshes++}}
 let boardSerial=0,nextRead=0,boardRows=[],boardMsg='',time=1
 const box={open:false},studioButton={hidden:false},paintBoard=()=>{}
 ${code}
 return {showRank,recordRank,refreshes(){return refreshes},read:()=>[boardLevel,boardRows,boardMsg]}`)
 return {...create(studio,(action,level)=>new Promise(resolve=>pending.push({action,level,resolve}))),pending}
}
test('studio Top 10 addresses all four lessons and ignores other studios',async()=>{
 for(let studio=0;studio<9;studio++){
  const board=fixture(studio)
  board.showRank(studio*4-1)
  board.showRank(studio*4+4)
  assert.equal(board.pending.length,0)
  for(let level=studio*4;level<studio*4+4;level++){
   board.showRank(level)
   const req=board.pending.shift()
   assert.equal(req.level,level)
   req.resolve([row(level)])
   await tick()
   assert.deepEqual(board.read()[1],[row(level)])
  }
 }
})
test('a late response cannot replace a more recent tab choice',async()=>{
 const board=fixture(1)
 board.showRank(4);board.showRank(5)
 board.pending[1].resolve([row(5)])
 board.pending[0].resolve([row(4)])
 await tick()
 assert.deepEqual(board.read()[1],[row(5)])
 board.showRank(6)
 board.pending[2].resolve([])
 await tick()
 assert.deepEqual(board.read(),[6,[],'Set the first score'])
 board.showRank(7)
 board.pending[3].resolve(null)
 await tick()
 assert.deepEqual(board.read(),[7,[],'Scores unavailable'])
})
test('final scores open their own level unless the player has switched tabs',async()=>{
 const board=fixture(1)
 board.recordRank(6,Promise.resolve({attempt:'a'}),[])
 await tick()
 assert.equal(board.read()[0],6)
 board.showRank(4)
 assert.equal(board.pending[0].action,'finish')
 board.pending[0].resolve([row(6)])
 await tick()
 assert.equal(board.refreshes(),1)
 assert.equal(board.pending[1].level,4)
 assert.deepEqual(board.read()[1],[])
 board.pending[1].resolve([row(4)])
 await tick()
 assert.deepEqual(board.read()[1],[row(4)])
})
