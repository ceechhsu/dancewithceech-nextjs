const bounds={look:2,skin:5,height:2,build:3,hair:11,hat:15,outfit:22,shoes:8,chain:3}
// Numeric measurements are optional so legacy height/build slots still round-trip.
const optionalBounds={
 hairTone:[0,8],kitTone:[0,8],bottom:[0,5],face:[0,5],baseKit:[0,1],
 heightInches:[60,84],weightLb:[90,300],dance:[0,11]
} as const
// Tour is absent until the player dismisses (1) or completes (2) Jazzy's introduction.
export type Save={rivalWins?:number[],tour?:1|2,energy?:{value:number,at:number,meal:number},owned?:number[],shopSpent?:number,stars:number[],passes:number[],points:number,style:Record<keyof typeof bounds,number> & Partial<Record<keyof typeof optionalBounds,number>>}
// Only new players start in the plain kit. baseKit is a wardrobe display preference,
// never proof of a shop purchase or gift. Older saves can omit it, face and bottom.
export const empty:Save={stars:[],passes:[],points:0,style:{look:0,skin:2,height:1,build:1,hair:0,hat:1,outfit:22,bottom:5,shoes:8,chain:0,face:0,hairTone:0,kitTone:0,baseKit:1,heightInches:72,weightLb:165}}
// Inventory IDs 15–23 match hat styles 7–15 in palette order.
const hatCosts=[1000,1100,1200,1300,1500,1600,1700,2000,1900]
const hatItem=(hat:number)=>15+(hat-7)
const hatBundle=(hat:number)=>hat<11?7:8
const costs=[25,55,85,25,60,20,45,1000,1500,3900,5000,45,60,120,160,...hatCosts]
const originalCosts=[25,55,85,25,60,20,45,60,75,75,75]
// Read the original purchase total only from the trusted previous revision.
// The client and the server must agree on every new purchase.
export function purchaseTotal(owned:number[],previous:Save=empty,unlimitedCoins=false){
 const before=previous.owned??[]
 const spent=previous.shopSpent??before.reduce((sum,i)=>sum+(originalCosts[i]??costs[i]),0)
 // Only waive new purchases. When the grant ends, earlier debits and claims stay settled.
 if(unlimitedCoins)return spent
 return owned.reduce((sum,i)=>sum+(before.includes(i)?0:costs[i]),spent)
}
export function valid(v:Save,rare:string[]=[],wear:string[]=[],bonus=0,previous:Save=empty,unlimitedCoins=false,extendedStudios=false):boolean{
 if(!v||!Number.isSafeInteger(v.points)||v.points<0||v.points>10000000||v.points%5)return false
 const lessons=extendedStudios?36:24
 for(const a of [v.stars,v.passes])if(!Array.isArray(a)||a.length>lessons||new Set(a).size!==a.length||!a.every(i=>Number.isInteger(i)&&i>=0&&i<lessons))return false
 if(v.passes.some(i=>i>=24&&!v.passes.includes(i-1)))return false
 if(!v.stars.every(i=>v.passes.includes(i)))return false
 const wins=v.rivalWins===undefined?[]:v.rivalWins
 if(!Array.isArray(wins)||wins.length>2||new Set(wins).size!==wins.length||
    wins.some(id=>id!==4&&id!==5)||previous.rivalWins?.some(id=>!wins.includes(id)))return false
 // A win awards 25 points. Guest merges take the maximum of the two balances.
 if(wins.length&&v.points<25)return false
 if(v.tour!==undefined&&v.tour!==1&&v.tour!==2)return false
 if((v.tour??0)<(previous.tour??0))return false
 const o=v.style
 if(!o||Object.keys(o).some(k=>!Object.hasOwn(bounds,k)&&!Object.hasOwn(optionalBounds,k))||Object.keys(v).some(k=>!["energy","owned","shopSpent","style","stars","passes","points","tour","rivalWins"].includes(k)))return false
 for(const k of Object.keys(bounds) as (keyof typeof bounds)[])if(!Number.isInteger(o[k])||o[k]<0||o[k]>bounds[k])return false
 for(const key of Object.keys(optionalBounds) as (keyof typeof optionalBounds)[]){
  const value=o[key],[min,max]=optionalBounds[key]
  if(value!==undefined&&(!Number.isInteger(value)||value<min||value>max))return false
 }
 if(v.energy!==undefined){
  const e=v.energy
  if(!e||Object.keys(e).length!==3||![e.at,e.meal,e.value].every(n=>Number.isSafeInteger(n)&&n>=0)||e.value>100||e.meal>e.at||e.at>Date.now()+300000)return false
 }
 const owned=v.owned===undefined?[]:v.owned
 if(!Array.isArray(owned)||owned.length>costs.length||new Set(owned).size!==owned.length||owned.some(i=>!Number.isInteger(i)||i<0||i>=costs.length))return false
 // The starter jeans (5) and original matching bottoms (missing or 0) are free.
 if(o.bottom&&o.bottom<=4&&!owned.includes(o.bottom+10))return false
 // The two retired all-color bundles remain valid only on prior owners' saves.
 if(owned.some(i=>(i===7||i===8)&&!previous.owned?.includes(i)))return false
 if(hatCosts.some((_,i)=>owned.includes(hatItem(i+7))&&owned.includes(hatBundle(i+7))))return false
 if(o.hat>=7&&!owned.includes(hatItem(o.hat))&&!owned.includes(hatBundle(o.hat)))return false
 if(o.hat===6&&!wear.includes("cap")||o.outfit===20&&!wear.includes("jacket")||o.outfit===21&&!wear.includes("suit"))return false
 if(o.outfit>=17&&o.outfit<20&&!owned.includes(o.outfit-17))return false
 // Flip-flops (8) are a free shoe style, not a shop purchase.
 if(o.shoes>=4&&o.shoes<=7&&!owned.includes(o.shoes>=6?o.shoes+3:o.shoes-1))return false
 if(o.hat>=4&&o.hat<6&&!owned.includes(o.hat+1))return false
 const total=v.points+v.passes.length*25
 if((o.outfit===10&&!rare.includes("zoot"))||(o.chain===3&&!rare.includes("rope")))return false
 if(previous.owned?.some(i=>!owned.includes(i)))return false
 const spent=purchaseTotal(owned,previous,unlimitedCoins)
 // Derive the one-time credit from completion so replays never mint extra coins.
 const tourCredit=v.tour===2?100:0
 if(!Number.isSafeInteger(spent)||spent>total+bonus+tourCredit)return false
 if(v.shopSpent!==undefined&&(!owned.length||v.shopSpent!==spent))return false
 if((o.hat===3&&total<50)||(o.chain===2&&total<100))return false
 const complete=(j:number)=>[0,1,2,3].every(n=>v.passes.includes(j*4+n))
 // March (6) and the two rival rewards (7–8) retain their original IDs.
 if(o.dance!==undefined&&o.dance!==6){
  if(o.dance>=9){if(!extendedStudios||!complete(o.dance-3))return false}
  else if(o.dance<6?!complete(o.dance):!wins.includes(o.dance-3))return false
 }
 return (o.outfit<4||o.outfit>=10||complete(o.outfit-4))&&v.passes.every(n=>n<4||complete(Math.floor(n/4)-1))
}
