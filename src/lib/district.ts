const bounds={look:2,skin:5,height:2,build:3,hair:7,hat:6,outfit:21,shoes:5,chain:3}
export type Save={energy?:{value:number,at:number,meal:number},owned?:number[],stars:number[],passes:number[],points:number,style:Record<keyof typeof bounds,number> & {hairTone?:number,kitTone?:number}}
export const empty:Save={stars:[],passes:[],points:0,style:{look:0,skin:2,height:1,build:1,hair:0,hat:0,outfit:0,shoes:0,chain:1}}
export function valid(v:Save,rare:string[]=[],wear:string[]=[],bonus=0):boolean{
 if(!v||!Number.isSafeInteger(v.points)||v.points<0||v.points>10000000||v.points%5)return false
 for(const a of [v.stars,v.passes])if(!Array.isArray(a)||a.length>24||new Set(a).size!==a.length||!a.every(i=>Number.isInteger(i)&&i>=0&&i<24))return false
 if(!v.stars.every(i=>v.passes.includes(i)))return false
 const o=v.style
 if(!o||Object.keys(o).some(k=>!Object.hasOwn(bounds,k)&&k!=="hairTone"&&k!=="kitTone")||Object.keys(v).some(k=>!["energy","owned","style","stars","passes","points"].includes(k)))return false
 for(const k of Object.keys(bounds) as (keyof typeof bounds)[])if(!Number.isInteger(o[k])||o[k]<0||o[k]>bounds[k])return false
 for(const key of ['hairTone','kitTone'] as const){
  const value=o[key]
  if(value!==undefined&&(!Number.isInteger(value)||value<0||value>8))return false
 }
 if(v.energy!==undefined){
  const e=v.energy
  if(!e||Object.keys(e).length!==3||![e.at,e.meal,e.value].every(n=>Number.isSafeInteger(n)&&n>=0)||e.value>100||e.meal>e.at||e.at>Date.now()+300000)return false
 }
 const owned=v.owned===undefined?[]:v.owned
 const costs=[25,55,85,25,60,20,45]
 if(!Array.isArray(owned)||owned.length>costs.length||new Set(owned).size!==owned.length||owned.some(i=>!Number.isInteger(i)||i<0||i>=costs.length))return false
 if(o.hat===6&&!wear.includes("cap")||o.outfit===20&&!wear.includes("jacket")||o.outfit===21&&!wear.includes("suit"))return false
 if(o.outfit>=17&&o.outfit<20&&!owned.includes(o.outfit-17)||o.shoes>=4&&!owned.includes(o.shoes-1)||o.hat>=4&&o.hat<6&&!owned.includes(o.hat+1))return false
 const total=v.points+v.passes.length*25
 if((o.outfit===10&&!rare.includes("zoot"))||(o.chain===3&&!rare.includes("rope")))return false
 if(owned.reduce((sum,i)=>sum+costs[i],0)>total+bonus)return false
 if((o.hat===3&&total<50)||(o.chain===2&&total<100))return false
 const complete=(j:number)=>[0,1,2,3].every(n=>v.passes.includes(j*4+n))
 return (o.outfit<4||o.outfit>=10||complete(o.outfit-4))&&v.passes.every(n=>n<4||complete(Math.floor(n/4)-1))
}
