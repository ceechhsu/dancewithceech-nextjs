const test = require('node:test')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const fs = require('node:fs')
const ts = require('typescript')

function compile(file) {
  const js = ts.transpileModule(fs.readFileSync('src/' + file + '.ts', 'utf8'), {
    compilerOptions: {esModuleInterop:true, module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022}
  }).outputText
  const run = new Function('require', 'exports', 'process', js)
  return (env, mocks = {}) => {
    const out = {}
    run(key => mocks[key] || (key.startsWith('node:') ? require(key) : {}), out, {env})
    return out
  }
}
const locationModule = compile('lib/groove-geolocation')
const route = compile('app/groove/[[...file]]/route')
const preview = {VERCEL:'1', VERCEL_ENV:'preview'}
const infer = (values, env = preview) => locationModule(env).playerGeography(new Headers(values))
const unknown = {geo_country:null,geo_region:null,geo_city:null}
const vercel = {'x-vercel-ip-country':'br','x-vercel-ip-country-region':'sp','x-vercel-ip-city':'Sa%CC%83o%20Paulo'}
const brazil = {geo_country:'BR',geo_region:'SP',geo_city:'São Paulo'}

test('direct Vercel metadata decodes Unicode and reads only the three coarse fields', () => {
  const allowed = new Set(Object.keys(vercel))
  const headers = {
    has: () => false,
    get(key) {
      assert.ok(allowed.has(key) || key === 'cdn-loop', 'unexpected lookup: ' + key)
      return vercel[key] || null
    },
  }
  assert.deepEqual(locationModule(preview).playerGeography(headers), brazil)
  assert.deepEqual(infer({'x-vercel-ip-country':'JP','x-vercel-ip-country-region':'13','x-vercel-ip-city':encodeURIComponent('東京')}),
    {geo_country:'JP',geo_region:'13',geo_city:'東京'})
  assert.deepEqual(infer({...vercel, 'cf-ipcity':'Wrong','x-forwarded-country':'US'}), brazil)
  assert.deepEqual(infer(vercel, {VERCEL_ENV:'preview'}), unknown)
  assert.deepEqual(infer({}), unknown)
})

test('missing or unassigned countries suppress labels, malformed cities and regions degrade independently', () => {
  for (const code of ['', 'XX', 'T1', 'EU', 'ZZ', 'AA', 'UK', 'USA', 'US,CA', '%55S']) {
    assert.deepEqual(infer({...vercel,'x-vercel-ip-country':code}), unknown)
  }
  for (const city of ['%C0', '%', '%3Cscript%3E', 'some%0Aname', 'a%00b', 'a%09', 'a%2Cb', 'a%2540b', 'UNKNOWN',
                      '1.2.3.4', 'a@b.test', 'App%20%3A%20Test', 'A'.repeat(81), 'A'.repeat(1000)]) {
    assert.deepEqual(infer({...vercel,'x-vercel-ip-city':city}), {...brazil,geo_city:null}, city)
  }
  assert.deepEqual(infer({...vercel,'x-vercel-ip-country-region':'A,B'}), {...brazil,geo_region:null})
  assert.deepEqual(infer({'x-vercel-ip-country':'NA'}), {...unknown,geo_country:'NA'})
})

test('unverified reverse proxies cannot substitute an edge location or inject Cloudflare location data', () => {
  const secret = 'random-test-value-'.repeat(2)
  const configured = {...preview, GROOVE_CF_GEO_SECRET:secret}
  const cf = {...vercel,'cf-ray':'123-test','cf-ipcountry':'CA','cf-region-code':'NL','cf-ipcity':'St.+John%27s'}
  assert.deepEqual(infer(cf), unknown)
  assert.deepEqual(infer(cf, configured), unknown)
  assert.deepEqual(infer({...cf,'x-groove-geo-proof':'a'.repeat(secret.length)}, configured), unknown)
  const trusted = {...cf,'x-groove-geo-proof':secret}
  assert.deepEqual(infer(trusted, configured), {geo_country:'CA',geo_region:'NL',geo_city:"St. John's"})
  assert.deepEqual(infer({...trusted,'cf-ipcountry':'XX'}, configured), unknown)
  assert.deepEqual(infer({...trusted,'cf-ipcity':''}, configured), {geo_country:'CA',geo_region:'NL',geo_city:null})
})

const hash = value => createHash('sha256').update(value).digest('hex')
const tab = '11111111-1111-4111-8111-111111111111'
const visitor = '22222222-2222-4222-8222-222222222222'
const ownerKey = hash('groove:1234')
const beat = {visit:tab, visitor, previous:null, bucket:tab, seq:1, ms:30000, counters:{start0:1}}
function setup(signed) {
  const calls = []
  const user = signed ? {googleEmailVerified:true,email:'owner@example.invalid',googleSub:'1234'} : null
  const app = route(preview, {
    '@/lib/groove-geolocation':locationModule(preview),
    '@/auth':{auth:async () => ({user})},
    '@/lib/owner-dashboard/access':{ownerAccess:() => signed ? 200 : 401},
    '@/lib/beatfirst-engagement-config':{
      isBeatFirstStaging:() => true,
      beatFirstStagingDatabase:() => ({url:'https://rpqzxwqylxoewhckcknp.supabase.co'}),
    },
    '@/lib/beatfirst-studio-store':{studioClient:() => ({rpc:async (name,args) => {
      calls.push({name,args})
      return {error:null}
    }})},
  })
  const post = (path, body, extra = {}) => app.POST(new Request('https://preview.invalid/groove/' + path, {
    method:'POST', headers:{'x-groove-tab':tab,origin:'https://preview.invalid',host:'preview.invalid','content-type':'application/json',...extra},
    body:JSON.stringify(body)
  }), {params:Promise.resolve({file:path.split('/')})})
  return {post,calls}
}

test('guest and account activity preserve identity, counters and conversion, ignoring client location fields', async () => {
  for (const signed of [false,true]) {
    const {post,calls} = setup(signed)
    const path = signed ? 'activity' : 'guest/activity'
    const who = signed ? ownerKey : 'guest:' + hash('guest:' + tab)
    const body = {...beat, ...(signed ? {ownerKey, visitor:null, previous:visitor} : {}), geo_country:'US', geo_region:'CA', geo_city:'Fake'}
    const res = await post(path, body, vercel)
    assert.equal(res.status, 204)
    assert.equal(await res.text(), '')
    const tracked = {
      who, device:hash(who + tab), visitor:signed ? null : hash('district-visitor:' + visitor), session_key:tab,
      bucket:tab, sequence_no:1, elapsed:30000, stats:beat.counters, previous_guest:body.previous
    }
    assert.deepEqual(calls, [{name:'groove_track_geo',args:{...tracked,...brazil}}])
    assert.equal((await post(path, {...body,seq:2})).status,204)
    assert.deepEqual(calls[1], {name:'groove_track_geo',args:{...tracked,sequence_no:2,...unknown}})
  }
})

test('invalid activity never writes a location', async () => {
  const {post,calls} = setup(false)
  assert.equal((await post('activity',beat,vercel)).status,401)
  assert.equal((await post('guest/activity',{...beat,ownerKey},vercel)).status,403)
  assert.equal((await post('guest/activity',beat,{...vercel,origin:'https://wrong.invalid'})).status,403)
  assert.equal((await post('guest/activity',beat,{...vercel,'x-groove-tab':'bad'})).status,403)
  assert.equal((await post('guest/activity',{...beat,counters:{geo_city:1}},vercel)).status,400)
  assert.deepEqual(calls,[])
})

const production = {...preview, VERCEL_ENV:'production', GROOVE_BETA_ENABLED:'1', AUTH_SECRET:'test-only-secret-for-geo-round-trip'}
const site = 'https://dancewithceech.com'
const host = 'dancewithceech-nextjs.vercel.app'
const forwarded = new Headers({origin:site,'cf-ray':'test','x-vercel-ip-country':'US'})
const issue = (headers = {}, body = tab) => new Request('https://' + host + '/api/groove/location', {
  method:'POST', body, headers:{host,origin:site,'content-length':'36','content-type':'text/plain;charset=UTF-8',...vercel,...headers}
})

test('only the direct production endpoint can issue geography for the allowed game origins', async () => {
  const jwt = {'next-auth/jwt':require('next-auth/jwt')}
  const {locationReceipt,activityGeography} = locationModule(production,jwt)
  const res = await locationReceipt(issue())
  assert.equal(res.status,200)
  assert.equal(res.headers.get('access-control-allow-origin'),site)
  assert.equal(res.headers.get('access-control-allow-credentials'),null)
  assert.match(res.headers.get('cache-control'),/no-store/)
  const token = await res.text()
  assert.ok(token && token.length <= 1500 && !token.includes(tab))
  assert.deepEqual(await activityGeography(forwarded,tab,token),brazil)
  assert.deepEqual(await activityGeography(forwarded,visitor,token),unknown)
  for (const proof of [null,'',{},'a'.repeat(1501),token.slice(1)]) {
    assert.deepEqual(await activityGeography(forwarded,tab,proof),unknown)
  }
  assert.deepEqual(await activityGeography(new Headers({origin:site,...vercel}),tab,null),unknown)
  assert.equal((await locationReceipt(issue({origin:'https://www.dancewithceech.com'}))).status,200)
  assert.equal((await locationReceipt(issue({origin:'https://bad.invalid'}))).status,403)
  assert.equal((await locationReceipt(issue({host:'dancewithceech.com'}))).status,403)
  assert.equal((await locationReceipt(issue({'content-length':'70'}))).status,400)
  for (const id of [tab,tab+'x']) {
    const streamed = issue({},id)
    streamed.headers.delete('content-length')
    assert.equal((await locationReceipt(streamed)).status,id===tab ? 200 : 400)
  }
  assert.equal((await locationReceipt(issue({'content-type':'application/json'}))).status,400)
  assert.equal((await locationReceipt(issue({},'a'.repeat(36)))).status,400)
  assert.equal((await locationReceipt(issue({'cf-ray':'test'}))).status,204)
  assert.equal((await locationModule({...production,VERCEL_ENV:'preview'},jwt).locationReceipt(issue())).status,403)
  assert.equal((await locationModule({...production,AUTH_SECRET:''},jwt).locationReceipt(issue())).status,403)
})

test('guest and account activity send no identity to the direct endpoint, and never wait for location', async () => {
  const vm = require('node:vm')
  for (const guest of [true,false]) for (const direct of [true,false]) {
    const posts = [], lookups = []
    const window = {location:{origin:direct ? site : 'https://private-preview.invalid'}, addEventListener(){}}
    let finish
    const pending = new Promise(resolve => { finish=resolve })
    const storage = {getItem:() => null,setItem(){},removeItem(){}}
    vm.runInNewContext(fs.readFileSync('district/activity.js','utf8'),{
      window,document:{hidden:false,addEventListener(){}},crypto:require('node:crypto'),AbortSignal,
      sessionStorage:storage,localStorage:storage,performance,setInterval(){},clearInterval(){},
      fetch(url,options) {
        if (url.startsWith('https://')) {
          lookups.push({url,options})
          return pending
        }
        posts.push({url,...JSON.parse(options.body)})
        return Promise.resolve({ok:true})
      }
    })
    const a=window.startDistrictActivity({guest,ownerKey:guest ? undefined : ownerKey,headers:{'x-groove-tab':tab},stopped:()=>false})
    assert.equal(posts.length,1)
    assert.equal(posts[0].url,guest ? '/groove/guest/activity' : '/groove/activity')
    assert.equal(lookups.length,direct?1:0)
    if (direct) {
      const {url,options}=lookups[0]
      assert.equal(url,'https://'+host+'/api/groove/location')
      assert.equal(options.body,posts[0].bucket)
      assert.equal(options.credentials,'omit')
      assert.equal(options.headers,undefined)
      assert.equal(options.referrerPolicy,'no-referrer')
    }
    a.named()
    a.named()
    assert.equal(posts.length,guest ? 2 : 1)
    finish({status:200,text:async ()=>'opaque'})
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(posts.at(-1).locationReceipt,direct?'opaque':undefined)
    assert.ok(posts.every((p,i)=>p.bucket===posts[0].bucket && p.seq===i+1))
    a.count('studio0')
    assert.equal(posts.at(-1).locationReceipt,undefined)
    assert.equal(posts.at(-1).counters.studio0,1)
    a.stop()
  }
})
