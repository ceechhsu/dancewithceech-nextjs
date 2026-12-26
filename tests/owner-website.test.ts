import test from 'node:test'
import assert from 'node:assert/strict'
import {changeLabel,clickSnapshot,listingUrl,profileCampaigns,period,internalPath,searchPageLabels,source,group,results,profileQuery} from '../src/lib/owner-dashboard/website'
import {gaBody,analyticsReports,searchReports,profileReport} from '../src/lib/owner-dashboard/website-api'
const now='2026-01-01T07:10:00Z'
const r=period({days:'7'},now)

test('Inclusive, Pacific ranges compare equal lengths across year and DST boundaries',()=>{
  assert.deepEqual(r,{start:'2025-12-25',end:'2025-12-31',today:'2025-12-31',before:'2025-12-18',until:'2025-12-24',length:7,invalid:false})
  assert.equal(period({start:'2025-03-08',end:'2025-03-10'},now).length,3)
  for(const start of ['2025-02-31','2020-05-12','2030-01-01','invalid'])assert.equal(period({start},now).invalid,true)
})
test('Traffic classification keeps unknown and untagged traffic distinct',()=>{
  assert.equal(source(['google','organic','(organic)']),'Google Search')
  assert.equal(source(['google','organic','google_business_profile']),'Google Business Profile')
  assert.equal(source(['chatgpt.com.evil.net','referral','']),'chatgpt.com.evil.net / referral')
  assert.equal(source(['https://chat.openai.com/chat','referral','']),'ChatGPT')
  assert.equal(source(['(direct)','(none)','']),'Direct / unknown')
  assert.equal(source(['gemini.google.com','referral','']),'Gemini')
  assert.equal(source(['www.perplexity.ai','referral','']),'Perplexity')
})
test('Journeys aggregate paths without query strings, fragments, private or foreign pages',()=>{
  const rows=['https://dancewithceech.com/blog/a?x=1','https://www.dancewithceech.com/blog/a#test',
    'https://dancewithceech.com/admin/foo','https://example.com/','https://dancewithceech.com/lesson'].map(url=>({dim:[url,'/lesson'],values:[2]}))
  assert.deepEqual(group(rows,internalPath),[{name:'/blog/a → /lesson',values:[4]}])
})
test('Checkout activity never counts as a completed sale',()=>{
  const x=results(['running_man_checkout_opened','consultation_booking_confirmed','purchase','purchase'].map(name=>({dim:['chatgpt.com','referral','',name],values:[1]})))
  assert.deepEqual(x.bySource.get('ChatGPT'),[0,0,1,0,0,0,1,2])
})
test('GA reports filter hosts and use separate prior totals and realtime requests',()=>{
  assert.deepEqual(gaBody('live',r),{metrics:[{name:'activeUsers'}]})
  const prior=gaBody('prior',r)
  assert.ok('dateRanges' in prior)
  assert.deepEqual(prior.dateRanges,[{startDate:r.before,endDate:r.until}])
  assert.match(JSON.stringify(gaBody('events',r)),/www\.dancewithceech\.com/)
  assert.match(JSON.stringify(gaBody('events',r)),/inquiry_confirmed/)
})
test('Google API contracts and independent errors',async t=>{
  const original=global.fetch
  t.after(()=>{global.fetch=original})
  global.fetch=async (url,init)=>{
    assert.equal(init?.cache,'no-store')
    const u=new URL(String(url))
    if(u.hostname==='www.googleapis.com'){
      if(init?.method==='GET')return Response.json({siteEntry:[{siteUrl:'sc-domain:other.com'},{siteUrl:'sc-domain:dancewithceech.com'}]})
      assert.match(u.pathname,/sc-domain%3Adancewithceech.com/)
      return Response.json({rows:[{clicks:21,impressions:100,keys:['dance']}]})
    }
    if(u.hostname==='businessprofileperformance.googleapis.com'){
      assert.equal(u.searchParams.get('dailyMetric'),'WEBSITE_CLICKS')
      return Response.json({timeSeries:{datedValues:[{value:'3'},{},{value:'4'}]}})
    }
    const body=JSON.parse(String(init?.body))
    if(body.dimensions?.[0]?.name==='hour')return new Response('upstream private message',{status:400})
    return Response.json({rows:[{metricValues:[{value:'123'}]}]})
  }
  const data=await analyticsReports('fixture',r)
  assert.equal(data.ga.totals?.[0].values[0],123)
  assert.equal(data.ga.hours,undefined)
  assert.equal(data.issues.length,1)
  assert.doesNotMatch(data.issues.join(),/upstream private message/)
  assert.equal((await searchReports('fixture',r)).terms?.[0].clicks,21)
  assert.deepEqual(await profileReport('fixture',r),{clicks:7,days:3})
  assert.equal(profileQuery(r.start,r.end).get('dailyRange.start_date.day'),'25')
  global.fetch=async()=>new Response('denied',{status:403})
  assert.equal((await analyticsReports('fixture',r)).ga.totals,undefined)
  assert.match((await profileReport('fixture',r)).error??'',/denied/)
})


import {execFileSync} from 'node:child_process'
test('Website reports require the verified owner before reading grants or calling Google',()=>{
  execFileSync(process.execPath,['--conditions=react-server','--import','tsx','--eval',`
    const assert=require('node:assert/strict')
    let session=null,calls=0
    require.cache[require.resolve('./src/auth.ts')]={exports:{auth:async()=>session}}
    require.cache[require.resolve('./src/lib/owner-dashboard/website-grants.ts')]={exports:{
      connection:async p=>{calls++;return {state:'connected',token:'private-token',approved:[]}},
      scopes:{reports:['analytics','search']}
    }}
    global.fetch=async()=>{calls++;return Response.json({})}
    const {loadWebsite}=require('./src/lib/owner-dashboard/website-server.ts')
    process.env.OWNER_DASHBOARD_ENABLED='true'
    ;(async()=>{
      await assert.rejects(loadWebsite({}),{status:401})
      session={user:{email:'guest@example.com',googleEmailVerified:true,googleSub:'42'}}
      await assert.rejects(loadWebsite({}),{status:403})
      session.user.email='dancewithceech@gmail.com'
      process.env.OWNER_DASHBOARD_ENABLED='false'
      await assert.rejects(loadWebsite({}),{status:404})
      assert.equal(calls,0)
      process.env.OWNER_DASHBOARD_ENABLED='true'
      const result=await loadWebsite({})
      assert.equal(calls,3)
      assert.ok(!JSON.stringify(result).includes('private-token'))
    })().catch(e=>{console.error(e);process.exitCode=1})
  `])
})

test('Search results distinguish hosts and variants without exposing parameters',()=>{
  const rows=['https://dancewithceech.com/','https://www.dancewithceech.com/','https://dancewithceech.com/?utm_source=example','https://dancewithceech.com/?code=private'].map(key=>({keys:[key]}))
  assert.deepEqual(searchPageLabels(rows),['dancewithceech.com/','www.dancewithceech.com/','dancewithceech.com/ · variant 1','dancewithceech.com/ · variant 2'])
})
test('Source columns include every action with activity, including booking starts and consultation clicks',()=>{
  const events=results(['consultation_form_started','consultation_link_clicked','inquiry_confirmed'].map((event,i)=>({dim:['google','organic','',event],values:[i+1]})))
  assert.deepEqual(events.columns.map(c=>c.label),['Lesson inquiries','Consultation clicks','Booking starts'])
  assert.deepEqual(events.columns.map(c=>events.bySource.get('Google Search')?.[c.index]),[3,2,1])
})

test('Business Profile uses a distinct user total for tagged Google visits in each period',()=>{
  const url=new URL(listingUrl)
  assert.equal(url.origin,'https://dancewithceech.com')
  const params=['utm_source','utm_medium','utm_campaign'].map(k=>url.searchParams.get(k)!)
  assert.equal(source(params),'Google Business Profile')
  assert.equal(source(['other','organic',params[2]]),'other / organic')
  assert.equal(source(['google','organic','(organic)']),'Google Search')
  for(const key of ['listing','listingPrior'] as const){
    const body=gaBody(key,r)
    assert.ok('dimensions' in body)
    assert.deepEqual(body.dimensions,[])
    assert.deepEqual(body.metrics.map(m=>m.name),['totalUsers','sessions'])
    assert.deepEqual(body.dateRanges,[key==='listing'?{startDate:r.start,endDate:r.end}:{startDate:r.before,endDate:r.until}])
    const filters=body.dimensionFilter.andGroup.expressions
    assert.deepEqual(filters[1],{filter:{fieldName:'sessionSource',stringFilter:{matchType:'EXACT',value:params[0],caseSensitive:false}}})
    assert.deepEqual(filters[2],{filter:{fieldName:'sessionCampaignName',inListFilter:{values:profileCampaigns,caseSensitive:false}}})
    assert.ok(profileCampaigns.includes(params[2]))
  }
})

test('Click history stays separate and only appears for quota failures with continuous coverage',async t=>{
  const r=period({start:'2026-12-01',end:'2026-12-03'},'2026-12-04T12:00:00Z')
  const a={day:'2026-12-01',clicks:0},b={day:'2026-12-02',clicks:2}
  assert.deepEqual(clickSnapshot([a,b],r),{start:a.day,end:b.day,clicks:2})
  assert.equal(clickSnapshot([a],r)?.clicks,0)
  for(const rows of [[],[a,a],[a,{...b,day:r.end}],[{...a,day:r.until}],[{...a,clicks:-1}]])
    assert.equal(clickSnapshot(rows,r),undefined)
  const original=global.fetch
  t.after(()=>{global.fetch=original})
  for(const status of [429,401,403,500]){
    global.fetch=async()=>new Response('untrusted error',{status})
    const result=await profileReport('fixture',r)
    assert.equal(!!result.quota,status===429)
    assert.equal(result.clicks,undefined)
  }
})

test('Only the owner preview and production can use the Reviews client and only for its own Business Profile grant',()=>{
  execFileSync(process.execPath,['--conditions=react-server','--import','tsx','--eval',`
    const assert = require('node:assert/strict')
    const {reviewsClient,grantProvider,refreshClient}=require('./src/lib/owner-dashboard/website-client.ts')
    const env={OWNER_DASHBOARD_ENABLED:'true',BEATFIRST_STAGING_ISOLATION:'1',VERCEL_ENV:'preview',
      GOOGLE_CLIENT_ID:'site',GOOGLE_CLIENT_SECRET:'one',GBP_GOOGLE_CLIENT_ID:'907210884229-fixture',GBP_GOOGLE_CLIENT_SECRET:'two'}
    assert.equal(reviewsClient({...env,VERCEL_ENV:'production'}),undefined)
    const production={...env,VERCEL_ENV:'production',BEATFIRST_STAGING_ISOLATION:undefined}
    assert.equal(reviewsClient(production).clientId,env.GBP_GOOGLE_CLIENT_ID)
    assert.equal(reviewsClient({...production,VERCEL_TARGET_ENV:'preview'}),undefined)
    assert.equal(reviewsClient({...production,VERCEL_ENV:'preview'}),undefined)
    assert.equal(reviewsClient({...production,OWNER_DASHBOARD_ENABLED:'false'}),undefined)
    assert.equal(reviewsClient({...env,OWNER_DASHBOARD_ENABLED:'false'}),undefined)
    assert.equal(reviewsClient({...env,GBP_GOOGLE_CLIENT_SECRET:''}),undefined)
    assert.equal(reviewsClient({...env,GBP_GOOGLE_CLIENT_ID:'wrong-project'}),undefined)
    Object.assign(process.env,env)
    assert.equal(grantProvider('reports'),'google')
    assert.equal(grantProvider('business'),'google-business')
    assert.equal(refreshClient('reports',env.GBP_GOOGLE_CLIENT_ID),undefined)
    assert.equal(refreshClient('business',undefined).clientId,'site')
    assert.equal(refreshClient('business','unrelated'),undefined)
    assert.equal(refreshClient('business',env.GBP_GOOGLE_CLIENT_ID).clientSecret,'two')
    delete process.env.GBP_GOOGLE_CLIENT_SECRET
    assert.equal(grantProvider('business'),'google')
    assert.equal(refreshClient('business',env.GBP_GOOGLE_CLIENT_ID),undefined)
  `])
})

test('Reloading the same dashboard range replaces stale snapshot data with fresh Google totals',()=>{
  execFileSync(process.execPath,['--conditions=react-server','--import','tsx','--eval',`
    const assert=require('node:assert/strict')
    const owner={email:'dancewithceech@gmail.com',googleEmailVerified:true,googleSub:'42'}
    process.env.OWNER_DASHBOARD_ENABLED='true'
    require.cache[require.resolve('./src/auth.ts')]={exports:{auth:async()=>({user:owner})}}
    let reads=0,snapshots=0
    require.cache[require.resolve('./src/lib/owner-dashboard/website-grants.ts')]={exports:{
      connection:async p=>p==='business'?{state:'connected',token:'fixture'}:{state:'missing'},
      historicalClicks:async start=>{snapshots++;return [{day:start,clicks:23}]}
    }}
    global.fetch=async(url,init)=>{
      assert.equal(init.cache,'no-store')
      assert.equal(init.method,'GET')
      assert.equal(new URL(url).searchParams.get('dailyMetric'),'WEBSITE_CLICKS')
      reads++
      if(reads===1)return new Response('',{status:429})
      return Response.json({timeSeries:{datedValues:[{value:String(reads)}]}})
    }
    const {loadWebsite}=require('./src/lib/owner-dashboard/website-server.ts')
    ;(async()=>{
      const range={days:'7'}
      assert.equal((await loadWebsite(range)).snapshot.clicks,23)
      for(const expected of [2,3]){
        const report=await loadWebsite(range)
        assert.equal(report.snapshot,undefined)
        assert.equal(report.profile.clicks,expected)
      }
      assert.equal(snapshots,1)
      assert.equal(reads,3)
    })().catch(e=>{console.error(e);process.exitCode=1})
  `])
})

test('Small changes retain direction without a misleading signed zero',()=>{
  assert.equal(changeLabel(2948,2949),'Down <0.1%')
  assert.equal(changeLabel(2949,2948),'Up <0.1%')
  assert.equal(changeLabel(0,0),'No change')
  assert.equal(changeLabel(10,10),'No change')
  assert.equal(changeLabel(1,0),'New')
  assert.equal(changeLabel(0,1),'-100%')
  assert.equal(changeLabel(1001,1000),'+0.1%')
})
