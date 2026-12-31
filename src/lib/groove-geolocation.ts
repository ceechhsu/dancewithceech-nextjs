import { timingSafeEqual } from 'node:crypto'
import { encode,decode } from 'next-auth/jwt'

// Match groove_track_geo's assigned ISO 3166-1 codes. This excludes proxy
// placeholders (XX, T1, ZZ), continents, private codes and historical aliases.
const countries = new Set(`
AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE
BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD
CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM
DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF
GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU
ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN
KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME
MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA
NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM
PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI
SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK
TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI
VN VU WF WS YE YT ZA ZM ZW`.trim().split(/\s+/))

const unknown = { geo_country: null, geo_region: null, geo_city: null }
const cityPattern = new RegExp("^(?=.*\\p{L})[\\p{L}\\p{M}\\p{Nd} .'’()-]+$", 'u')

function cityName(raw: string | null) {
  if (!raw || raw.length > 960) return null
  try {
    const city = decodeURIComponent(raw.replaceAll('+', ' ')).normalize('NFC').replace(/ +/g, ' ').replace(/^ | $/g, '')
    if (city.length > 80 || !cityPattern.test(city) || /\d\.|\.\d/.test(city) ||
        /^(?:unknown|null|undefined|none)$/i.test(city)) return null
    return city
  } catch {
    return null
  }
}

// For proxied production traffic, enable Cloudflare's Add visitor location
// headers transform and overwrite x-groove-geo-proof at the edge with the
// same random secret configured in GROOVE_CF_GEO_SECRET (32+ characters).
function trustedCloudflare(headers: Headers) {
  const secret = process.env.GROOVE_CF_GEO_SECRET
  const supplied = headers.get('x-groove-geo-proof')
  if (!secret || secret.length < 32 || !supplied || supplied.length !== secret.length) return false
  const a = Buffer.from(secret), b = Buffer.from(supplied)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function playerGeography(headers: Headers) {
  if (process.env.VERCEL !== '1') return unknown
  // A proxy's Vercel geolocation can describe its exit node. Do not guess or
  // combine fields from two sources, even when only the country is available.
  const proxy = headers.has('cf-ray') || headers.has('cf-visitor') || /cloudflare/i.test(headers.get('cdn-loop') || '')
  if (proxy && !trustedCloudflare(headers)) return unknown
  const country = headers.get(proxy ? 'cf-ipcountry' : 'x-vercel-ip-country') || ''
  if (!/^[a-z]{2}$/i.test(country) || !countries.has(country.toUpperCase())) return unknown
  const region = headers.get(proxy ? 'cf-region-code' : 'x-vercel-ip-country-region') || ''
  return {
    geo_country: country.toUpperCase(),
    geo_region: /^[a-z0-9]{1,3}$/i.test(region) && !/^(xx|zz)$/i.test(region) ? region.toUpperCase() : null,
    geo_city: cityName(headers.get(proxy ? 'cf-ipcity' : 'x-vercel-ip-city')),
  }
}

// The public site is proxied, so use an opaque, short-lived location receipt
// from this project's direct Vercel domain. Only a random activity segment ID
// goes there. No account, browser ID, nickname, session cookie or coordinates.
const productionSites = ['https://dancewithceech.com', 'https://www.dancewithceech.com']
const directHost = 'dancewithceech-nextjs.vercel.app'
const receiptSalt = 'dwc.groove.location.v1'
function receiptKeys() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (process.env.VERCEL === '1' && process.env.VERCEL_ENV === 'production' &&
      process.env.GROOVE_BETA_ENABLED === '1' && secret) return {secret,salt:receiptSalt}
}

export async function locationReceipt(req: Request) {
  const origin = req.headers.get('origin') || ''
  const keys = receiptKeys()
  if (!keys || req.headers.get('host') !== directHost || !productionSites.includes(origin))
    return new Response(null,{status:403})
  const headers = {'Access-Control-Allow-Origin':origin, Vary:'Origin',
    'Cache-Control':'private, no-store', 'X-Robots-Tag':'noindex, nofollow'}
  const length = req.headers.get('content-length')
  if ((length !== null && length !== '36') || req.headers.get('content-type')?.split(';')[0] !== 'text/plain' || !req.body)
    return new Response(null,{headers,status:400})
  // HTTP/2 may omit Content-Length. Bound the actual request in either case.
  const reader = req.body.getReader()
  let bucket = ''
  try {
    for (;;) {
      const {done, value} = await reader.read()
      if (done) break
      if (bucket.length + value.length > 36) {
        void reader.cancel().catch(() => {})
        return new Response(null,{headers,status:400})
      }
      bucket += Buffer.from(value).toString('latin1')
    }
  } catch {
    return new Response(null,{headers,status:400})
  } finally {
    reader.releaseLock()
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(bucket))
    return new Response(null,{headers,status:400})
  const location = playerGeography(req.headers)
  if (!location.geo_country) return new Response(null,{headers,status:204})
  const token = await encode({...keys,token:{bucket,...location},maxAge:120})
  return new Response(token,{headers})
}

export async function activityGeography(headers:Headers, bucket:string, receipt:unknown) {
  const keys=receiptKeys()
  const origin=headers.get('origin') || ''
  if (!productionSites.includes(origin)) return playerGeography(headers)
  if (keys && typeof receipt==='string' && receipt.length>0 && receipt.length<=1500) {
    try {
      const claims=await decode({...keys,token:receipt})
      if (claims && claims.bucket===bucket && typeof claims.geo_country==='string' && countries.has(claims.geo_country))
        return {geo_country:claims.geo_country,geo_region:claims.geo_region??null,geo_city:claims.geo_city??null}
    } catch { /* Missing and expired receipts must never interrupt gameplay. */ }
  }
  // Never attribute the location of the proxy to the visitor on the public site.
  return trustedCloudflare(headers) ? playerGeography(headers) : unknown
}
