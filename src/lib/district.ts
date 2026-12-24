const bounds={look:2,skin:5,height:2,build:3,hair:7,hat:3,outfit:16,shoes:3,chain:2}
export type Save={stars:number[],passes:number[],points:number,style:Record<keyof typeof bounds,number> & {hairTone?:number,kitTone?:number}}
export const empty:Save={stars:[],passes:[],points:0,style:{look:0,skin:2,height:1,build:1,hair:0,hat:0,outfit:0,shoes:0,chain:1}}
export function valid(v:Save):boolean{
 if(!v||!Number.isSafeInteger(v.points)||v.points<0||v.points>10000000||v.points%5)return false
 for(const a of [v.stars,v.passes])if(!Array.isArray(a)||a.length>24||new Set(a).size!==a.length||!a.every(i=>Number.isInteger(i)&&i>=0&&i<24))return false
 if(!v.stars.every(i=>v.passes.includes(i)))return false
 const o=v.style
 if(!o||Object.keys(o).some(k=>!Object.hasOwn(bounds,k)&&k!=="hairTone"&&k!=="kitTone")||Object.keys(v).length!==4)return false
 for(const k of Object.keys(bounds) as (keyof typeof bounds)[])if(!Number.isInteger(o[k])||o[k]<0||o[k]>bounds[k])return false
 for(const key of ['hairTone','kitTone'] as const){
  const value=o[key]
  if(value!==undefined&&(!Number.isInteger(value)||value<0||value>8))return false
 }
 const total=v.points+v.passes.length*25
 if((o.hat===3&&total<50)||(o.chain===2&&total<100))return false
 const complete=(j:number)=>[0,1,2,3].every(n=>v.passes.includes(j*4+n))
 return (o.outfit<4||o.outfit>=11||complete(o.outfit-4))&&v.passes.every(n=>n<4||complete(Math.floor(n/4)-1))
}
