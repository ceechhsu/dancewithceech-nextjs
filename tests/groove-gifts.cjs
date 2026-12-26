const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const m={}
Function('exports',ts.transpileModule(fs.readFileSync('src/lib/district.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m)
test('gift-only clothing and coins require server grants',()=>{
 for(const [field,n,grant] of [['hat',6,'cap'],['outfit',20,'jacket'],['outfit',21,'suit']]){
 const v={...m.empty,style:{...m.empty.style,[field]:n}}
 assert.equal(m.valid(v),false)
 assert.equal(m.valid(v,[],[grant]),true)
 }
 const v={...m.empty,owned:[0]}
 assert.equal(m.valid(v,[],[],24),false)
 assert.equal(m.valid(v,[],[],25),true)
 assert.equal(m.valid({...v,bonus:25}),false)
})
