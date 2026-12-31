import type { GrooveReport, Place } from '@/lib/owner-dashboard/groove'

const countries=new Intl.DisplayNames(['en'],{type:'region'})
const subdivisions:Record<string,Record<string,string>>={
 US:{
  AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',
  DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',
  KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',
  MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',
  NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',
  PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',
  VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'
 },
 CA:{AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',
  NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'},
 AU:{ACT:'Australian Capital Territory',NSW:'New South Wales',NT:'Northern Territory',QLD:'Queensland',SA:'South Australia',
  TAS:'Tasmania',VIC:'Victoria',WA:'Western Australia'},
 GB:{ENG:'England',WLS:'Wales',SCT:'Scotland',NIR:'Northern Ireland'}
}
export const countryName=(code:string)=>code?countries.of(code)||code:'Worldwide'
export const regionName=({code,region}:Place)=>subdivisions[code]?.[region]||region
export const locationName=(p?:Place)=>p?[p.city,regionName(p),countryName(p.code)].filter(Boolean).join(', '):'Unknown'
export const same=(a:Place,b:Place)=>a.code===b.code&&a.region===b.region&&a.city===b.city
export const within=(p:Place,area:Place)=>!area.code||p.code===area.code&&(area.city?same(p,area):!area.region||p.region===area.region)
export const playTime=(n:number)=>n>=3600000?Math.floor(n/3600000)+'h '+Math.floor(n/60000%60)+'m':n>=60000?Math.floor(n/60000)+'m '+Math.floor(n/1000%60)+'s':Math.floor(n/1000)+'s'
export const shortDate=(day:string)=>new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'})

// One row per browser or account. Search all observed guest names in scope,
// displaying the newest matching pair without combining unrelated visits.
export function activityMatch(player:GrooveReport['people'][number],area:Place,query:string){
 const filter=query.trim().toLowerCase()
 const matches=(value:string)=>value.toLowerCase().includes(filter)
 for(const place of player.places){
   if(!within(place,area))continue
   const label=place.guestLabel||player.label
   const location=place.code?locationName(place):'Unknown'
   if(matches(label)||matches(location))return {label,location}
 }
 if(!area.code&&!player.places.length&&(matches(player.label)||matches('Unknown'))){
   return {label:player.label,location:'Unknown'}
 }
 return null
}
