import assert from 'node:assert/strict'
import test from 'node:test'
import { NextRequest } from 'next/server'
import { beatFirstChallengesEnabled, beatFirstStudioEnabled } from '../src/lib/beatfirst-engagement-config'
import { proxy } from '../src/proxy'

const origin = 'https://studio.example.test'
const stage = { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'codex/beatfirst-engagement-staging' }
const release = { VERCEL_ENV: 'production', BEATFIRST_STUDIO_ENABLED: '1' }
const assets = ['index.html', 'game.js', 'studio.css', 'scores.css', 'notifications.css', 'audio/song.mp3',
  'fonts/geist.woff2', 'choreography.json', 'cover-2.webp', 'how-to-play.mp4', 'guide.jpg',
  'hollywood.webp', 'audio/13.mp3', 'audio/24.mp3', 'milestone.mp4', 'milestone.mp3']

function route(env: Record<string, string>, path: string, headers?: Record<string, string>) {
  const before = process.env
  try {
    process.env = { NODE_ENV: 'test', ...env }
    return proxy(new NextRequest(origin + path, { headers }))
  } finally {
    process.env = before
  }
}

test('the isolated preview offers Studio at the original URL and allows unversioned media to revalidate', () => {
  for (const env of [stage, { BEATFIRST_STAGING_ISOLATION: '1' }]) {
    assert.equal(route(env, '/').headers.get('location'), origin + '/beat-first')
    const page = route(env, '/beat-first?utm_source=class')
    assert.equal(page.headers.get('location'), null)
    assert.equal(page.headers.get('x-middleware-rewrite'), origin + '/beatfirst-v2/index.html?utm_source=class')
    assert.equal(page.headers.get('cache-control'), 'private, no-store')
    assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow')
    for (const file of assets) {
      const asset = route(env, '/beatfirst-v2/' + file)
      assert.equal(asset.headers.get('x-middleware-next'), '1')
      assert.equal(asset.headers.get('cache-control'), file === 'index.html' ? 'private, no-store' : 'private, no-cache')
      assert.equal(asset.headers.get('x-robots-tag'), 'noindex, nofollow')
    }
    assert.equal(route(env, '/beatfirst-v2-old/game.js').status, 404)
    assert.equal(route(env, '/beat-first/preview').status, 404)
    assert.equal(route(env, '/api/attendance/profile').status, 404)
  }
})

test('Studio and Google account routes remain closed on staging without a dedicated database', () => {
  const isolated = {
    ...stage, BEATFIRST_STAGING_SUPABASE_URL: 'https://studio-data.example.test',
    BEATFIRST_STAGING_SUPABASE_SERVICE_ROLE_KEY: 'fixture',
  }
  for (const path of ['/api/beatfirst/studio?level=1', '/api/beatfirst/studio/challenge', '/api/auth/csrf', '/api/auth/signin/google',
    '/api/auth/callback/google', '/api/auth/session', '/api/auth/signout', '/auth/retry']) {
    assert.equal(route(stage, path).status, 404)
    assert.equal(route(isolated, path).headers.get('x-middleware-next'), '1')
  }
  assert.equal(route(isolated, '/api/beatfirst/studio/other').status, 404)
  assert.equal(route(isolated, '/api/attendance/profile').status, 404)
})

test('production needs explicit opt-in and the original React route remains the fallback', () => {
  const disabled: Record<string, string>[] = [
    {}, { VERCEL_ENV: 'production' }, { ...release, BEATFIRST_STUDIO_ENABLED: 'true' },
    { ...release, BEATFIRST_STAGING_ISOLATION: '1' }, { ...release, VERCEL_TARGET_ENV: 'preview' },
    { ...release, VERCEL_ENV: 'preview' }, { ...release, VERCEL_ENV: 'development' },
    { ...stage, VERCEL_GIT_COMMIT_REF: 'codex/another-branch' },
  ]
  for (const env of disabled) {
    assert.equal(beatFirstStudioEnabled(env), false)
    assert.equal(route(env, '/beat-first').headers.get('x-middleware-next'), '1')
    assert.equal(route(env, '/beatfirst-v2/index.html').status, 404)
    assert.equal(route(env, '/beatfirst-v2/game.js').status, 404)
  }
})

test('production Studio changes only the exact game page and leaves the sign-in callback intact', () => {
  for (const env of [release, { VERCEL_TARGET_ENV: 'production', BEATFIRST_STUDIO_ENABLED: '1' }]) {
    assert.equal(beatFirstStudioEnabled(env), true)
    for (const headers of [undefined, { RSC: '1' }]) {
      const page = route(env, '/beat-first', headers)
      assert.equal(page.headers.get('x-middleware-rewrite'), origin + '/beatfirst-v2/index.html')
      assert.equal(page.headers.get('x-robots-tag'), null)
      assert.equal(page.headers.get('cache-control'), 'private, no-store')
    }
    const destination = route(env, '/beatfirst-v2/index.html')
    assert.equal(destination.headers.get('x-robots-tag'), null)
    assert.equal(destination.headers.get('cache-control'), 'private, no-store')
    assert.equal(destination.headers.get('link'), '</beat-first>; rel="canonical"')
    assert.equal(route(env, '/beat-first/preview').status, 404)
    for (const path of ['/', '/beat-first/practice', '/api/auth/callback/google', '/api/beatfirst/progress', '/api/beatfirst/studio?level=1', '/api/beatfirst/studio?level=24']) {
      assert.equal(route(env, path).headers.get('x-middleware-next'), '1')
    }
  }
})

test('the homepage only offers challenges with Studio and invitation delivery enabled',()=>{
  const ready={...release,BEATFIRST_CHALLENGE_EMAIL_ENABLED:'true',RESEND_API_KEY:'fixture'}
  assert.equal(beatFirstChallengesEnabled(ready),true)
  for(const override of [{RESEND_API_KEY:''},{BEATFIRST_CHALLENGE_EMAIL_ENABLED:'false'},
    {BEATFIRST_STUDIO_ENABLED:'0'},stage,{VERCEL_TARGET_ENV:'preview'}]){
    assert.equal(beatFirstChallengesEnabled({...ready,...override}),false)
  }
})
