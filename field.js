// 野战部队的补给、局部接战与行军。城市归属仍由战斗引擎判定。
const Field=((W)=>{
 const {byName:N,cities:C,roster,dist}=W
 const Infra=typeof module!=='undefined'?require('./facilities'):Facilities
 const index=leader=>roster.findIndex(r=>r[1]===leader)
 const liu=index('刘伯承'),su=index('粟裕'),chen=index('陈毅')
 const foothills=['宣化店','六安','信阳','随州','孝感']
 const supplied=(s,u)=>C[u.loc].links.some(k=>s.red[k])
 // 每四周补训一次。隐蔽部队不能按完整根据地标准扩军，重创后先度过收容期。
 function replenish(s,u,scan){
   if(!W.pla(u.i)||!u.red||!u.n||s.t<7||s.t%4!==3||scan||u.scatterUntil>s.t)return
   const near=supplied(s,u),home=near&&s.red[u.loc]
   const scale=home?Math.min(2,1+Math.max(0,s.t-16)/158):near?1.15:.85
   const capacity=Math.floor(u.base*scale)
   if(u.n<capacity){
     const rate=s.t<52?(home ? .115 : near ? .07 : .038):(home ? .08 : near ? .045 : .015)
     const recruits=Math.ceil(u.base*rate)
     u.n+=Math.min(recruits,capacity-u.n)
   }
   const standard=s.t<52?62:s.t<115?72:82
   if(u.eq<standard)u.eq=Math.min(standard,u.eq+(home?5:near?3:2))
   if(u.mor<80&&near)u.mor+=home?2:1
 }
 // 物资回收只按现场作战结果计算，与敌军将领呈报的歼敌数无关。
 function recover(u,loss){
   if(!u.red||!u.n||!loss)return
   u.eq=Math.min(100,u.eq+Math.min(8,2+Math.floor(loss/3)))
 }
 // 指定目标仍走最短陆路。只有不增加敌占节点、不把畅通的第一站换成敌城时，才改走损毁较轻的同程路线。
 function nextHop(s,from,to,viaCity){
   if(from===to)return from
   const via=new Map([[to,{steps:0,cost:0,enemy:0}]]),queue=[to]
   for(const at of queue){
     if(at===from)break
     const tail=via.get(at),steps=tail.steps+1
     const cost=tail.cost+Infra.aversion(s,at),enemy=tail.enemy+Number(!s.red[at])
     for(const k of C[at].links){
       if(k!==from&&viaCity&&!viaCity(C[k]))continue
       const old=via.get(k)
       if(old&&(old.steps!==steps||old.cost<=cost||old.enemy<enemy||s.red[old.hop]&&!s.red[at]))continue
       if(!old)queue.push(k)
       via.set(k,{steps,cost,enemy,hop:at})
     }
   }
   return via.get(from)?.hop
 }
 // 后方部队自由接近战线时，只考虑仍能向目标靠近的替代道路。
 function approach(s,from,roads,goal){
   const distance=id=>dist(C[id],goal)
   const forward=roads.filter(id=>distance(id)<distance(from))
   const score=id=>distance(id)+(forward.length?Infra.aversion(s,id)*1.5:0)
   return (forward.length?forward:roads).reduce((a,b)=>score(b)<score(a)?b:a)
 }
 // 通常从 1949 年起两路入关。提前调动也沿用原棋子，不能另造一支四野。
 // 限定南下通路，避免因西部地图节点较疏而绕行陕北，也不为后方易手而整军折返。
 const corridor=c=>c.zone==='东北'||['内蒙古','河北','山东','河南','湖北','湖南','广东','广西'].includes(c.prov)
 const sector=c=>c.zone==='华南'?2:c.zone==='中原'?1:0
 const lin=index('林彪')
 const axes=new Map([
   [lin,['天津','北平','郑州','武汉','长沙','广州']],
   [index('萧劲光'),['北平','天津','邯郸','信阳','武汉','桂林','南宁']]
 ])
 const onOffensive=(t,i,earlyPass)=>axes.has(i)&&(t>=131||earlyPass!=null&&t>=earlyPass)
 // 通辽等三处虽划入华北战区，仍在关外。以接战地为准，不能仅凭战区名称判断。
 const inland=c=>c.zone!=='东北'&&c.zone!=='台湾'&&!['通辽','海拉尔','赤峰'].includes(c.name)
 const northeastArmy=u=>axes.has(u?.i)
 // 撤空后逐站接收尚未易手的东北据点。不能穿过关内抄近路，也不凭空变更整片地图。
 function occupationStep(s,u){
   if(!s.red[u.loc]&&C[u.loc].zone==='东北')return u.loc
   const queue=[u.loc],first=new Map([[u.loc,null]])
   for(const from of queue){
     for(const id of C[from].links){
       if(first.has(id)||inland(C[id]))continue
       const step=first.get(from)??id
       if(!s.red[id]){
         if(C[id].zone==='东北')return step
         continue
       }
       first.set(id,step)
       queue.push(id)
     }
   }
 }
 // 提前入关沿用原部，覆没、失散或仍在隐蔽时不能额外行军。
 const rush=(s,u)=>s.earlyPass!=null&&s.t>=s.earlyPass&&axes.has(u?.i)&&u.red&&u.n>0&&!(u.scatterUntil>s.t||u.regroupUntil>s.t)
 const assault=u=>u.i===lin?3.5:2.2
 // 先压平津，再向有驻军的据点追击。按陆路层数选取目标，优先封住守军唯一的退路。
 // 只返回相邻的一步，前方的敌城必须逐座攻下。华北未定时先在本区寻歼。
 function pursuit(s,u,northHeld){
   const first=axes.get(u.i).slice(0,2).find(name=>!s.red[N[name].id])
   if(first)return nextHop(s,u.loc,N[first].id,corridor)
   const posts=new Set(),gates=new Set()
   for(const v of s.units){
     if(!v.n||v.red)continue
     posts.add(v.loc)
     const exits=C[v.loc].links.filter(k=>!s.red[k])
     if(exits.length===1)gates.add(exits[0])
   }
   const queue=[u.loc],steps=new Map([[u.loc,0]]),via=new Map()
   let best,score=Infinity
   for(const id of queue){
     const d=steps.get(id),c=C[id]
     if(d>=score)break
     if(!s.red[id]&&(northHeld||c.zone==='华北')){
       const value=d+(gates.has(id)?0:posts.has(id)?2:c.major?12:14)
       if(value<score){score=value;best=via.get(id)}
     }
     for(const k of c.links){
       if(steps.has(k)||!inland(C[k])&&inland(c))continue
       steps.set(k,d+1)
       via.set(k,via.get(id)??k)
       queue.push(k)
     }
   }
   return best
 }
 const southwest=c=>['四川','贵州','云南'].includes(c.prov)
 function offensive(s,u,goal){
   if(s.passPlan||!u.red||!u.n||u.scatterUntil>s.t||!s.red[u.loc])return
   if(onOffensive(s.t,u.i,s.earlyPass)){
     const front=sector(C[u.loc])
     const target=axes.get(u.i).find(name=>!s.red[N[name].id]&&sector(N[name])>=front)
     if(target)return nextHop(s,u.loc,N[target].id,corridor)
   }
   // 西南各部沿实际道路转向成渝。只走一站，遇到守军仍须由战斗引擎判定。
   if(goal&&!(u.regroupUntil>s.t)&&southwest(C[u.loc]))return nextHop(s,u.loc,goal.id,southwest)
 }
 const path=['菏泽','商丘','淮北','宿县','阜阳','宣化店'].map(name=>N[name].id)
 // 6 月底鲁西南集结，8 月上旬起南下。允许因失散、阻击或绕行而错过时机。
 function march(s,u,{order,support,random,loss,intel,log,guarding,battle}){
   if(u.i!==liu||!u.red||s.t<52||s.t>66||s.column?.done)return false
   if(!s.column){
     if(s.t>56||u.n<10||!['华北','华东','中原','西北'].includes(C[u.loc].zone))return false
     s.column={stage:Math.max(0,path.indexOf(u.loc)),delays:0,route:[C[u.loc].name]}
   }
   const plan=s.column
   if(plan.route.at(-1)?.replace('（转移）','')!==C[u.loc].name)plan.route.push(C[u.loc].name+'（转移）')
   if(u.n<8||foothills.includes(C[u.loc].name)){
     if(foothills.includes(C[u.loc].name))plan.arrived=s.t
     plan.done=true
     return false
   }
   if(u.loc===path[plan.stage]){
     if(s.t<57)return true
     plan.stage++
   }
   // 过陇海线后可一周两程。遇调防、清查或固守时，按沿途驻军逐站结算。
   const steps=s.t===59?2:1
   for(let j=0;j<steps;j++){
     const to=nextHop(s,u.loc,path[plan.stage])
     if(to==null){plan.done=true;break}
     const c=C[to],mode=order(s,c.zone)
     const scan=mode==='scan'||support(c.zone)==='scan'
     const held=mode==='hold'||support(c.zone)==='hold'
     const post=s.units.find(v=>v.n&&!v.red&&v.loc===to)
     const checked=!s.red[to]&&(post||scan||held)
     if(checked){
       battle?.(to,post?10:4)
       const stopped=random(s)<Math.min(.9,(post ? .25 : 0)+(held ? .29 : 0)+(scan ? .13 : 0)+(post&&post===guarding ? .36 : 0))
       const hit=loss(u,Math.ceil(u.n*(stopped ? .09 : .035)))
       if(post){
         const own=loss(post,Math.ceil(post.n*(held ? .012 : .026)))
         intel.file(post,c,'intercept',own,hit,undefined,stopped)
       }
       if(scan||post){
         u.seen=Math.max(u.seen,s.t+2)
         log(c.name+'附近截获晋冀鲁豫野战军的行军电报，'+(stopped?'前队暂时折返。':'先头部队已穿过警戒线。'))
       }else log(c.name+'外围传来枪声，守军尚未辨明对方番号。')
       if(u.n<8||stopped){
         plan.delays++
         if(u.n<8||plan.delays>=4)plan.done=true
         break
       }
     }
     u.loc=to
     plan.route.push(c.name)
     u.hide=Math.max(80,u.hide)
     if(plan.stage>0){
       u.eq=Math.max(0,u.eq-2)
       u.mor=Math.max(0,u.mor-1)
     }
     if(foothills.includes(c.name)){
       plan.done=true
       plan.arrived=s.t+1
       if(!(scan||post))log('大别山北麓几处电话不通，沿途有人见到大队人马。')
       break
     }
     if(to===path[plan.stage]){
       if(s.t<57)break
       plan.stage++
     }
   }
   return true
 }
 // 军级棋子以下的局部战斗。没有对阵部队便不产生伤亡，不能靠事件直接抹去一个兵团。
 const actions={
   5:['苏中',su,['淮阴','盐城','扬州','南通','连云港','南京']],
   7:['苏中',su,['淮阴','盐城','扬州','南通','连云港','南京']],
   10:['鲁西南',liu,['菏泽','商丘','安阳','开封','兖州','郑州']],
   45:['沂蒙山',chen,['临沂','莱芜','枣庄','兖州','连云港','徐州']]
 }
 function contact(s,{order,support,loss,intel,log,guarding,battle}){
   const event=actions[s.t]
   if(!event)return
   const [place,id,towns]=event,u=s.units[id]
   if(!u?.n||!u.red||u.scatterUntil>s.t||u.n<10)return
   const nearby=new Set([u.loc,...C[u.loc].links])
   for(const k of C[u.loc].links)for(const j of C[k].links)nearby.add(j)
   const posts=s.units.filter(v=>!v.red&&v.n>=10&&nearby.has(v.loc)&&towns.includes(C[v.loc].name))
   const v=posts.sort((a,b)=>towns.indexOf(C[a.loc].name)-towns.indexOf(C[b.loc].name))[0]
   if(!v)return
   const c=C[v.loc],mode=order(s,c.zone),policy=support(c.zone)
   const protectedLine=v===guarding||['pull','hold','scan'].includes(mode)||['pull','hold','scan'].includes(policy)
   const rate=protectedLine ? .035 : (mode==='push'||posts.length===1) ? .13 : .075
   battle?.(c.id,protectedLine?6:14)
   const own=loss(v,Math.min(v.n-1,Math.ceil(Math.min(u.n,v.n)*rate)))
   const hit=loss(u,Math.ceil(Math.min(u.n,v.n)*(protectedLine ? .055 : .025)))
   recover(u,own)
   intel.file(v,c,'contact',own,hit)
   log(place+'方面，'+v.name+'一部在'+c.name+'外围接战，'+(protectedLine?'在掩护下收拢。':'先头部队受损，主力尚在。'))
 }
 return {replenish,recover,march,contact,offensive,onOffensive,inland,northeastArmy,occupationStep,rush,assault,pursuit,approach}
})(typeof module!=='undefined'?require('./world'):World)
if(typeof module!=='undefined')module.exports=Field
