// 城市节点兼指周边地区。设施按周结算，在敌我之间易手不会重置。
const Facilities=(W=>{
 const riverWeek=37 // 1946.06.29 起算，1947.03.15 合龙
 const floodplain=new Set(['郑州','开封','阜阳','蚌埠','淮阴'].map(name=>W.byName[name].id))
 const flood=(t,id)=>t<riverWeek&&floodplain.has(id)
 const floor=(t,id)=>flood(t,id)?12:0
 const initial=t=>W.cities.map(c=>floor(t,c.id))
 const rating=value=>value>=60?'重损':value>=30?'中损':value?'轻损':'完好'
 const risk=value=>value<60?0:15+Math.round((value-60)*.75)
 const motionRisk=(s,from,to)=>risk(Math.max(s.damage[from],s.damage[to]))
 // 解放军只比较周初的可选道路。重损节点的相对权重从 65% 降至 25%，不会判定机动失败。
 function aversion(s,id){
   const n=s.damage?.[id]||0
   return n<60?0:.35+(n-60)/100
 }
 function chooseRoad(s,roads,draw,objectives){
   const weights=roads.map(id=>objectives?.has(id)?1:1-aversion(s,id))
   // 使用原有的选路抽签。同样的路况保留原来的选择和随机数序列。
   if(weights.every(w=>w===weights[0]))return roads[Math.floor(draw*roads.length)]
   let point=draw*weights.reduce((a,b)=>a+b,0)
   for(let i=0;i<roads.length;i++){
     point-=weights[i]
     if(point<0)return roads[i]
   }
   return roads.at(-1)
 }
 const sweepWeeks=(s,id)=>Math.max(0,(s.sweeps?.[id]||0)-s.t)
 const covertRate=(s,id)=>sweepWeeks(s,id) ? .8 : 1
 const levySize=6,levyMorale=5,sweepDamage=12,scorchDamage=70,salvage=3
 function restore(s){
   if(!s||s.damage)return
   s.damage=initial(s.t)
   if(s.t)s.damageSince=s.t
 }
 // 旧存档的战损无从核实，不用今天的设施状态填补早年的地图。
 function snapshot(s){
   if(s.t===s.damageSince)return {}
   const damage=[]
   s.damage?.forEach((value,id)=>{if(value)damage.push([id,value])})
   return {damage,...(s.sweeps?{sweeps:{...s.sweeps}}:{}),...(s.scorched?{scorched:{...s.scorched}}:{})}
 }
 function unpack(t,board){
   const damage=initial(t)
   for(const [id,value] of board?.damage||[])damage[id]=value
   return {damage,sweeps:board?.sweeps,scorched:board?.scorched,damageUnknown:t>0&&!board?.damage}
 }
 function weekly(s){
   // 机动按周初路况判断。同一地的反复争夺累加，周末一次结算。
   const hits=new Map()
   function battle(id,value){
     hits.set(id,(hits.get(id)||0)+value)
   }
   function sweep(id){
     battle(id,sweepDamage)
     s.sweeps??={}
     s.sweeps[id]=s.t+4
   }
   function scorch(id){
     if(s.scorched?.[id]!=null)return null
     s.scorched??={}
     s.scorched[id]=s.t
     battle(id,scorchDamage)
     const amount=Math.max(0,Math.min(salvage,150-s.stock))
     s.stock+=amount
     return amount
   }
   function finish(){
     const damaged=[]
     let repaired=0
     for(const c of W.cities){
       const id=c.id,old=s.damage[id]
       const next=hits.has(id)?Math.min(100,old+hits.get(id)):Math.max(floor(s.t+1,id),old-2)
       s.damage[id]=next
       if(next>old)damaged.push([id,old,next])
       if(next<old)repaired++
     }
     if(s.sweeps){
       for(const id of Object.keys(s.sweeps))if(s.sweeps[id]<=s.t+1)delete s.sweeps[id]
       if(!Object.keys(s.sweeps).length)delete s.sweeps
     }
     if(damaged.length||repaired)return {damaged,repaired}
   }
   return {battle,sweep,scorch,finish}
 }
 return {riverWeek,flood,initial,rating,risk,motionRisk,aversion,chooseRoad,sweepWeeks,covertRate,levySize,levyMorale,sweepDamage,scorchDamage,salvage,restore,snapshot,unpack,weekly}
})(typeof module!=='undefined'?require('./world'):World)
if(typeof module!=='undefined')module.exports=Facilities
