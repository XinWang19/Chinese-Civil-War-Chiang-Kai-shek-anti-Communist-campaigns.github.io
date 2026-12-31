// 国军后期兵团及地方接洽。时间只决定何时开始检定，不直接改动城池归属。
const LateWar=((W,F)=>{
 const {cities:C,byName:N,roster}=W
 const R=typeof module!=='undefined'?require('./reports'):Reports
 const plans=[...W.corps,...W.guards]
 // 在周末战斗和合围结算后报到。已读过的旧周报不补发兵团。
 function mobilize(s,unit){
   const plan=plans.find(p=>p.from===s.t+1)
   if(!plan||s.units[plan.i]?.joined!=null||!s.units.some(u=>!u.red&&u.n))return
   const c=plan.sites.find(c=>!s.red[c.id]&&c.links.some(k=>!s.red[k]))
   if(!c)return
   // 旧存档可能缺少突围分队，也可能只赶上最后一批。空位不算覆没，不能重建。
   while(s.units.length<=plan.i){
     const i=s.units.length
     s.units.push({...unit(roster[i],i),n:0})
   }
   const u=s.units[plan.i]=unit(roster[plan.i],plan.i)
   u.loc=c.id;u.joined=plan.from
   return {who:u.i,name:u.name,leader:u.leader,place:c.name,z:c.zone,n:u.n,
     text:plan.text+(c!==plan.sites[0]?plan.sites[0].name+'已不宜集结，改在'+c.name+'收容。':'')}
 }
 // 兵役摊派按周末驻地征集。只看账面缺额，不让补员数泄露尚未查实的伤亡。
 // 一城一周只发一批。城池易手不刷新当地兵源，既有的手令和补训处另计。
 const levels=[
   {title:'各县催征',places:2,men:3,mor:2,eq:1},
   {title:'加派壮丁',places:4,men:5,mor:3,eq:2},
   {title:'沿途抓丁',places:6,men:7,mor:4,eq:3}
 ]
 const quota=c=>c.major?42:24
 function press(s,o){
   const week=s.t+1
   if(s.end||week<157||!s.northLost)return
   const held=C.filter(c=>c.zone!=='台湾'&&!s.red[c.id]).length
   if(!s.pressLevel&&!s.red[N.南京.id]&&held>60)return
   const tier=Math.max(s.pressLevel||0,week>=173||held<=20?3:week>=165||held<=36?2:1)
   const level=levels[tier-1],queue=[]
   for(const u of s.units){
     if(!u.n||u.red||s.red[u.loc]||(o.act==='conscript'&&o.uid===u.i))continue
     const c=C[u.loc],gap=u.base-R.strength(u)
     if(!gap||c.zone==='台湾'||!c.links.some(k=>!s.red[k]))continue
     const left=quota(c)-(s.levied?.[c.id]||0)
     if(left<=0)continue
     queue.push({u,c,n:Math.min(gap,left,level.men),front:c.links.some(k=>s.red[k]),gap})
   }
   queue.sort((a,b)=>b.front-a.front||b.gap-a.gap||a.u.i-b.u.i)
   const rows=[],used=new Set()
   let total=0
   for(const {u,c,n} of queue){
     if(used.has(c.id))continue
     used.add(c.id)
     const mor=Math.min(u.mor,level.mor),eq=Math.min(u.eq,level.eq)
     R.reinforce(u,n)
     u.raw=(u.raw||0)+n
     u.mor-=mor;u.eq-=eq
     s.levied??={}
     s.levied[c.id]=(s.levied[c.id]||0)+n
     total+=n
     rows.push({who:u.i,name:u.name,place:c.name,n,mor,eq})
     if(rows.length===level.places)break
   }
   if(!total)return
   s.pressLevel=tier
   return {tier,title:level.title,total,rows}
 }
 // 未训壮丁按三人抵一人折算，仅影响接战。点验、损失、撤运仍按人数结算。
 function combatants(u){
   return u.n-Math.min(u.n,u.raw||0)*2/3
 }
 // 兵力、士气、装备相同时的攻防战力。人数本身仍用于点验、撤运和战报。
 const combatFactor=i=>W.police(i) ? .15 : W.local(i) ? .55 : 1
 const power=u=>Math.sqrt(combatants(u))*(u.eq+30)*(u.mor+30)/10000*combatFactor(u.i)
 // 只对有过交涉、改编或起义背景的部队开放。日期对应周次，局势提前恶化可略早发生。
 const contacts={
   傅作义:[133,134,'地方代表频繁来往，守军询问能否保留原有建制。'],
   张轸:[149,150,'兵团部扣下了南撤的车船，几名参谋正私下接洽停火。'],
   陈明仁:[156,161,'地方人士带来停战条件，兵团部迟迟不肯交出部署图。'],
   卢汉:[176,179,'省府召集各军主官密议，警备部队已接管电台。']
 }
 function warning(s){
   if(s.end||s.t<133||s.log[0]?.defection)return
   const broken=F.links.filter(([name])=>s.red[N[name].id]).length
   const held=s.red.filter(v=>!v).length-5
   if(broken<2||held>105)return
   let top
   for(const u of s.units){
     const profile=contacts[u.leader]
     if(!profile||u.red||!u.n||u.ctrl>=70||u.calmUntil>s.t||W.refuseOnFailure.has(u.leader))continue
     const [from,peak,signal]=profile
     if(s.t<from||s.red[u.loc])continue
     if(s.t!==peak&&s.log.slice(0,2).some(a=>a.alarm===u.i))continue
     const c=C[u.loc],roads=c.links.filter(k=>!s.red[k]).length
     // 没有接触线不能交接。已经被围的守军按原有覆没规则结算。
     if(!roads||roads===c.links.length||c.zone==='台湾')continue
     const cut=F.cut(s,c),poor=s.stock<10,alone=roads===1
     if(!cut&&!poor&&!alone&&u.mor>=45&&held>65)continue
     const peakWeek=s.t>=peak&&s.t<peak+2
     const pressure=(70-u.ctrl)*.35+Math.max(0,55-u.mor)*.32+(cut?9:0)+(poor?7:0)+(alone?9:0)
     const risk=Math.round(Math.min(85,(pressure+(peakWeek?26:0))*(s.t<peak?.47:peakWeek?1:.58)))
     if(risk<8||top&&risk<=top.risk)continue
     const reason=[alone?'仅余一条退路':'敌军逼近',cut?'补给线受阻':'',poor?'军需告急':'',u.mor<40?'士气低落':''].filter(Boolean).join('、')
     top={who:u.i,leader:u.leader,name:u.name,z:c.zone,place:c.name,risk,signal,reason}
   }
   return top
 }
 function resolve(s,warning,o,random){
   if(!warning||(warning.who===o.uid&&o.act!=='supervise'))return
   const u=s.units[warning.who],c=C[u.loc]
   if(!u.n||u.red||u.calmUntil>s.t||u.ctrl>=70||s.red[c.id])return
   const next=c.links.find(k=>s.red[k])
   if(next==null||c.links.every(k=>s.red[k]))return
   const rate=o.z===c.zone?({pull:.55,rest:.7,scan:.75}[o.act]??1):1
   if(random(s)*100>=warning.risk*rate)return
   const shared=s.units.some(v=>v!==u&&v.n&&!v.red&&v.loc===c.id)
   return {who:u.i,leader:u.leader,name:u.name,place:c.name,z:c.zone,
     reason:warning.reason,peace:u.leader==='傅作义',handover:!shared,dest:shared?C[next].name:c.name}
 }
 return {mobilize,press,quota,combatants,combatFactor,power,warning,resolve}
})(typeof module!=='undefined'?require('./world'):World,typeof module!=='undefined'?require('./fronts'):Fronts)
if(typeof module!=='undefined')module.exports=LateWar
