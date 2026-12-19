import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { resolveProgressDatabaseConfig } from './beatfirst-progress-store'
import { beatFirstStagingDatabase, productionDatabaseHost } from './beatfirst-engagement-config'
import { launch, end, required } from './beatfirst-trial'
import { StudioConflict, type StudioAttempt, type StudioStore } from './beatfirst-studio-service'

type Environment = Record<string, string | undefined>
type ProfileRow = { display_name: string; listed: boolean }
type RankedRow = { user_id: string; display_name: string; score: number; rank: number }
type ProgressRow = { best_scores: Record<string, number>; attempt_count: number; recent: StudioAttempt[] }

// Production may reuse the original game's server credentials only for its verified host.
// Local builds and Vercel previews both require an isolated staging project.
export function resolveStudioDatabaseConfig(environment: Environment) {
  const targets = [environment.VERCEL_ENV, environment.VERCEL_TARGET_ENV].filter(Boolean)
  if (targets.includes('production')) {
    const url = environment.BEATFIRST_SUPABASE_URL?.trim()
    const key = environment.BEATFIRST_SUPABASE_SERVICE_ROLE_KEY?.trim()
    if (environment.BEATFIRST_STUDIO_ENABLED === '1' && environment.BEATFIRST_STAGING_ISOLATION !== '1' &&
        targets.every(t => t === 'production') && url && key && URL.canParse(url) && new URL(url).protocol === 'https:') {
      return { url, key }
    }
    if (!url && !key && environment.BEATFIRST_STUDIO_ENABLED === '1' &&
        environment.BEATFIRST_STAGING_ISOLATION !== '1' && targets.every(t => t === 'production')) {
      const existing = resolveProgressDatabaseConfig(environment)
      if (existing.url === 'https://' + productionDatabaseHost || existing.url === 'https://' + productionDatabaseHost + '/') return existing
    }
    throw new Error('Studio production storage is not enabled or configured.')
  }
  const database = beatFirstStagingDatabase(environment)
  if (!database || new URL(database.url).hostname.endsWith('.')) {
    throw new Error('Studio staging storage is not configured.')
  }
  return database
}

export function createStudioStore(client: SupabaseClient): StudioStore {
  return {
    async progress(userId) {
      const { data, error } = await client.rpc('beatfirst_studio_progress', { p_user_id: userId }).single<ProgressRow>()
      if (error || !data || !Number.isSafeInteger(data.attempt_count) || !data.best_scores || !Array.isArray(data.recent)) {
        throw new Error('Studio progress could not be loaded.')
      }
      // Retain earned unlocks when normal thresholds return. Only server saves count.
      const earned:number[] = []
      if (Date.now() >= Date.parse(end)) {
        for (const level of [1,2,3]) {
          const score = data.best_scores[level]
          if (!(score >= required(level,true) && score < 95)) continue
          const proof = await client.from('beatfirst_studio_attempts').select('level_id').eq('user_id',userId)
            .gte('saved_at',launch).lt('saved_at',end)
            .or('level_id.gt.'+level+',and(level_id.eq.'+level+',score.gte.'+required(level,true)+')').limit(1)
          if (proof.error) throw Error('Could not confirm trial progress')
          if (proof.data?.length) earned.push(level)
        }
      }
      return { ...(earned.length ? {earned} : {}), bestScores: data.best_scores, attemptCount: data.attempt_count, recent: data.recent }
    },
    async top(levelId) {
      const { data, error } = await client.rpc('beatfirst_studio_top_ten', { p_level_id: levelId }).returns<RankedRow[]>()
      if (error || !Array.isArray(data)) throw new Error('Studio rankings could not be loaded.')
      return data.map(({ rank, user_id, display_name, score }) => ({ rank, userId: user_id, displayName: display_name, score }))
    },
    async notice(userId) {
      const {data,error} = await client.from('beatfirst_studio_ties')
        .select('notice_id,level_id,score,prior_rank').eq('user_id',userId)
        .order('created_at',{ascending:false}).limit(1).maybeSingle()
      if (error) throw new Error('Standings update unavailable.')
      return data ? {id:data.notice_id,levelId:data.level_id,score:data.score,priorRank:data.prior_rank} : null
    },
    async dismiss(userId,id) {
      const {error} = await client.from('beatfirst_studio_ties').delete().eq('user_id',userId).eq('notice_id',id)
      if (error) throw new Error('Could not dismiss standings update.')
    },
    async profile(userId) {
      const { data, error } = await client.from('beatfirst_studio_profiles')
        .select('display_name,listed').eq('user_id', userId).maybeSingle<ProfileRow>()
      if (error) throw new Error('Studio profile could not be loaded.')
      return data ? { displayName: data.display_name, listed: data.listed } : null
    },
    async saveProfile(userId, profile, createOnly = false) {
      const { error } = await client.from('beatfirst_studio_profiles').upsert({
        user_id: userId, display_name: profile.displayName, listed: profile.listed,
      }, { onConflict: 'user_id', ignoreDuplicates: createOnly })
      if (error?.code === '23505') throw new StudioConflict()
      if (error) throw new Error('Studio profile could not be saved.')
    },
    async save(userId, attempt) {
      const { error } = await client.from('beatfirst_studio_attempts').upsert({
        ...(attempt.guestPass ? {guest_pass:true} : {}),
        user_id: userId, attempt_id: attempt.id, level_id: attempt.levelId, score: attempt.score,
        hits: attempt.hits, total: attempt.total, best_streak: attempt.bestStreak, completed_at: attempt.completedAt,
      }, { onConflict: 'user_id,attempt_id', ignoreDuplicates: true })
      if (error) throw new Error('Studio round could not be saved.')
    },
  }
}

export function getStudioStore(): StudioStore { return createStudioStore(studioClient()) }

export function studioClient() {
  const { url, key } = resolveStudioDatabaseConfig(process.env)
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
