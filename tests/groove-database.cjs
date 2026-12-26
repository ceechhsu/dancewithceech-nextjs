const {PGlite}=require('@electric-sql/pglite')
const fs=require('node:fs')
async function audit(){
 const db=new PGlite()
 try{
  await db.exec('create role service_role bypassrls; create role anon; create role authenticated;')
  for(const f of fs.readdirSync('supabase/migrations').filter(v=>(v.includes('_groove_')||v.endsWith('_guest_full.sql')||v.endsWith('_daily_odds.sql'))&&v.endsWith('.sql')).sort()){
   await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'))
  }
  for(const f of fs.readdirSync('tests').filter(v=>v.startsWith('groove-')&&v.endsWith('.sql')).sort()){
   await db.exec(fs.readFileSync('tests/'+f,'utf8'))
   console.log(f,'passed')
  }
 }finally{await db.close()}
}
audit().catch(e=>{console.error(e.message);process.exitCode=1})
