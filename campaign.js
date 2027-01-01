const Game=((W)=>{
const R=typeof module!='undefined'?require('./reports'):Reports
const T=typeof module!='undefined'?require('./timeline'):Timeline
const News=typeof module!='undefined'?require('./chronicle'):Chronicle
const F=typeof module!='undefined'?require('./fronts'):Fronts
const D=typeof module!='undefined'?require('./designations'):Designations
const B=typeof module!='undefined'?require('./breakout'):Breakout
const H=typeof module!='undefined'?require('./field'):Field
const L=typeof module!='undefined'?require('./latewar'):LateWar
const Infra=typeof module!='undefined'?require('./facilities'):Facilities
const {cities:C,byName:N,roster,regions,dist}=W
const date=t=>new Date(Date.UTC(1946,5,29+7*t)).toISOString().slice(0,10).replace(/-/g,'.')
const clamp=(v,l=0,h=100)=>Math.min(h,Math.max(l,v))
const fortress=c=>c.prov==='黑龙江'||['丹东','通化','临江','延吉'].includes(c.name)
const barrier=c=>c.prov==='黑龙江'?'补给线过长，增援困难':'边境山路险阻，各部难以协同'
const fieldTarget=(s,c)=>s.red[c.id]&&!fortress(c)
const unit=(r,i)=>({i,name:r[0],leader:r[1],loc:N[r[2]].id,n:r[3],base:r[3],mor:r[4],eq:r[5],ctrl:r[6],red:W.pla(i),hide:W.pla(i)?48+i*17%44:0,seen:0,rest:0})
function start(seed=Math.floor(Math.random()*4294967296)){
 return {t:0,seed,red:C.map(c=>c.red),damage:Infra.initial(0),northLost:false,units:roster.slice(0,W.firstCorps).map(unit),stock:78,orders:{},log:[],lastMicro:-4,evac:0,lost:0,flips:0,peak:0,holds:0}
}
// 旧档只从原报中有明确番号和接战地点的电文补记。行军、改称和战后地图均不能作为证据。
function restoreCrossing(s){
 if(!s?.log?.length||s.passPlan||s.t<=(s.earlyPass??131)||s.log.some(a=>a.crossing))return
 for(let i=s.log.length-1;i>=0;i--){
   const a=s.log[i]
   if(a.t<(s.earlyPass??131))continue
   for(const line of a.lines||[]){
     const attack=line.match(/^(.+?)(?:由[^，]+出击|在城内发动突袭)，(?:攻占|未能攻下)(.+)。$/)
     const sweep=!attack&&line.match(/^(.+?)守军击退潜伏的(.+)。$/)
     if(!attack&&!sweep)continue
     const name=attack?attack[1]:sweep[2],c=N[attack?attack[2]:sweep[1]]
     if(!c||!H.inland(c))continue
     const who=roster.findIndex((_,j)=>H.onOffensive(a.t,j,s.earlyPass)&&D.at(j,a.t)===name)
     if(who<0)continue
     a.crossing={who,name,place:c.name,...(a.t<131?{early:true}:{})}
     return
   }
 }
}
function restore(s){
 D.sync(s)
 restoreCrossing(s)
 News.restore(s)
 Infra.restore(s)
 if(s&&s.northLost==null)s.northLost=F.northSecured(s)||s.log.some(a=>a.board?.flags&&F.northSecured({red:Array.from(a.board.flags,x=>x==='1')}))
 // 旧版终局把未发生战斗的据点也改了颜色。读档时依据旧周报复原最后一次确认的态势。
 if(s?.end&&s.finalCities>0&&count(s)===5&&s.log?.length){
   const flags=C.map(c=>c.red)
   for(let i=s.log.length-1;i>=0;i--)T.applyNotices(flags,s.log[i])
   if(flags.filter(v=>!v).length===s.finalCities+5)s.red=flags
 }
 return s
}
// 去留批复随三大战役最后一周的周报存档。回到该周以前，批复随原报一同撤去。
const retirementDue=s=>!s.end&&s.t===F.afterCampaigns&&s.log[0]?.t===s.t-1&&s.log[0].steppedDown==null
function decideRetirement(s,stepDown){
 if(!retirementDue(s)||typeof stepDown!=='boolean')return false
 const a=s.log[0]
 a.steppedDown=stepDown
 if(stepDown)(a.bulletins??=[]).push({id:'stepDown',office:'侍从室',title:'蒋总裁宣布下野',urgent:false,
   body:'引退文告已发，由李宗仁代行总统职权。各战区呈送的军情和作战计划，仍照原有渠道送请蒋总裁裁决。'})
 return true
}
function address(s,text='委员长'){
 const retired=s.t>=F.afterCampaigns&&s.log.find(a=>a.t===F.afterCampaigns-1)?.steppedDown
 return retired?text.replace(/委员长|蒋介石/g,'蒋总裁'):text
}
function random(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296}
const live=(s,red=false)=>s.units.filter(u=>u.n>0&&u.red===red)
const region=u=>C[u.loc].zone
const troops=(s,z)=>live(s).filter(u=>region(u)===z)
const count=s=>s.red.filter(x=>!x).length
const scattered=(s,u)=>u.red&&u.scatterUntil>s.t
const visible=(s,u)=>u.n>0&&!scattered(s,u)&&(!u.red||u.seen>s.t||u.hide<(s.red[u.loc]?75:25))
const archive=s=>T.archive(s,start(0),visible)
// 守备名册只读转运账。它不进入野战序列，不参加陆战、增援、补充或终局判定。
// 传入周次时按该周界的地图计数，最后一次抢运只列入结算后的总册。
const mainlandXII=roster.findIndex(r=>r[1]==='黄维')
const islandId=-1
function islandGuard(s,week){
 const t=week??s.t
 const n=week==null?s.evac:t===s.t?s.evac-(s.finalEvac||0):s.log.find(a=>a.t===t-1)?.evac
 if(!n)return null
 const changes=[],batches=[]
 let vacant=false,received=0
 function record(at){
   const name=D.islandName(at,vacant)
   if(changes.at(-1)?.name!==name)changes.push({from:at,name})
 }
 for(let j=s.log.length-1;j>=0;j--){
   const a=s.log[j],at=a.t+1
   if(at>t)break
   // 只用当时已发出的覆没、重建通报。调走最后一批人或易帜均不等同于覆没。
   for(const notice of a.notices||[]){
     if(!notice.endsWith('全军覆没')&&!notice.endsWith('重建'))continue
     const title=D.at(mainlandXII,a.t)
     if(notice===title+'全军覆没')vacant=true
     if(notice===title+'重建')vacant=false
   }
   if(a.evac>received){
     const line=a.lines?.find(l=>l.includes('千人调往台湾'))
     batches.push({at,source:line?.split('抽调 ')[0]||'大陆各部',n:a.evac-received})
     received=a.evac
   }
   if(received&&at<t)record(at)
 }
 if(t===s.t){
   const original=s.units[mainlandXII]
   vacant=original?.wiped!=null&&!original.n
 }
 record(t)
 if(week==null&&s.finalEvac)batches.push({at:t,source:'最后抢运',n:s.finalEvac})
 return {i:islandId,name:changes.at(-1).name,leader:'胡琏',loc:N.台北.id,red:false,
   ctrl:95,n,base:n,reorganizing:true,changes,batches}
}
function forceReport(s,a,read=archive(s)){
 const report=T.forceReport(s,a,read,visible)
 report.island=islandGuard(s,report.t)
 return report
}
const exits=(s,c,red)=>c.links.filter(k=>s.red[k]===red)
// 预判失去 c 后是否还有连续的两段友方通路。与城破后的撤退共用同一判定。
const safeRear=(s,c)=>exits(s,c,false).filter(k=>C[k].links.some(j=>j!==c.id&&!s.red[j]))
const lastRoad=(s,c,u)=>!s.red[u.loc]&&c.links.includes(u.loc)&&C[u.loc].links.every(k=>k===c.id||s.red[k])
function wouldEncircle(s,c,troops){
 return troops.some(u=>lastRoad(s,c,u))||(troops.some(u=>u.loc===c.id)&&!safeRear(s,c).length)
}
const surrounded=(s,u)=>s.red[u.loc]===u.red&&!exits(s,C[u.loc],u.red).length
// 督战只改变下一周手令的服从判定。战报、军法令和自行易帜仍取常设控制度。
const supervised=u=>!!u?.n&&!u.red&&u.supervised!=null&&u.supervised===u.leader
const microControl=u=>Math.min(100,u.ctrl+(supervised(u)?10:0))
// 通辽、赤峰、海拉尔虽属华北战区，地理上仍在关外。
const outsidePass=u=>C[u.loc].zone!=='台湾'&&!H.inland(C[u.loc])
const northeastHeld=s=>C.every(c=>c.zone!=='东北'||s.red[c.id])
const restWeeks=4
// 从本部驻地沿己方交通线找最近的入关通路。只返回第一站，不隔城调兵。
function withdrawalStep(s,u){
 const queue=[u.loc],first=new Map([[u.loc,null]])
 for(const from of queue){
   for(const to of exits(s,C[from],false)){
     if(first.has(to))continue
     const step=first.get(from)??to
     if(H.inland(C[to]))return step
     first.set(to,step)
     queue.push(to)
   }
 }
}
// 仅供复核和识别玩家撤军意图，实际入关须另核撤离、占领和休整进度。
function abandonsNortheast(s,o){
 if(s.t>=115||s.earlyPass!=null)return false
 if(o.act==='pull')return o.withdrawNE===true&&o.z==='东北'&&o.uid==null&&live(s).some(outsidePass)
 if(o.act!=='move'||o.uid==null)return false
 const u=s.units[o.uid],to=C[o.target]
 if(!u?.n||u.red||!outsidePass(u)||!to||s.red[to]||!C[u.loc].links.includes(o.target))return false
 if(o.withdrawNE===true)return true
 if(microControl(u)>=80||!H.inland(to))return false
 if(region(u)!=='东北'&&N[roster[u.i][2]].zone!=='东北')return false
 return !live(s).some(v=>v!==u&&outsidePass(v))
}
const risk=u=>microControl(u)>=80?0:clamp(Math.round((80-microControl(u))*.96+Math.max(0,55-u.mor)*.38),8,85)
const refusesOnFailure=u=>W.refuseOnFailure.has(u.leader)
const riskLabel=u=>u.reorganizing?'正在重组 · 不可调遣':microControl(u)>=80?'可直接指挥':(refusesOnFailure(u)?'拒令风险 ':'投共风险 ')+risk(u)+'%'
// 从目标战区的己方城市反向搜索，只调动能沿友方交通线到达的部队。
function reserve(s,z){
 const queue=C.filter(c=>c.zone===z&&!s.red[c.id]).map(c=>c.id)
 const next=new Map(queue.map(k=>[k,null]))
 for(const id of queue){
 const u=live(s).find(v=>v.loc===id&&region(v)!==z)
 if(u)return {u,dest:next.get(id)}
 for(const k of C[id].links)if(!s.red[k]&&!next.has(k)){next.set(k,id);queue.push(k)}
 }
}
const actions={
 supervise:['亲自督战','占用本周军令，仅下周对该主官微操时控制度提高 10 个百分点',0],
 sweep:['扫荡驻地','破坏度 +12，四周内降低当地渗透和潜伏袭扰概率',3],
 conscript:['强征壮丁','按账面缺额补充至多六千人，征兵扣减士气至 20 即止',0],
 execute:['军法令','改由副职接任，成功后士气下降 50 点',4],
 rebuild:['重建番号','调集新兵重建，装备与士气偏低',8],
 levy:['改编保安团','就地编成小部队，装备简陋',0],
 draft:['拨发补充兵','向减员最重的三部各补最多八千人',5],
 audit:['核查战报','派员核对战果和伤亡，不改变部署',4],
 aid:['跨区增援','就近抽调一部沿交通线驰援',7],
 push:['集中进攻','主动争夺前沿城市',9],hold:['固守要地','增强守备，减少出击',3],
 rest:['补充整训','补兵换装，恢复士气',8],pull:['收缩防线','撤向后方，保存实力',0],
 scan:['清查潜伏','搜索敌踪，阻止渗透',4],trust:['安抚将领','提高控制度与士气',5],
 save:['筹措军需','征集物资，士气略降',0],ship:['转运赴台','抽调人员赴台，原部相应减员',6],
 keep:['维持部署','沿用各战区现行方针',0],
 strike:['指定进攻','指定目标，强令出击',6],guard:['原地坚守','构筑工事，守住本城',3],move:['调防','转往相邻己方城市',4]
}
const intents={aid:'调兵、增援战区、增派援兵',push:'进攻、夺城、歼敌、围堵、反攻',hold:'防守、构筑工事、保卫据点',rest:'整训、提供物资及休整',pull:'撤退、转移、保存有生力量',scan:'侦察、搜捕渗透部队、加强情报',trust:'安抚将领、笼络地方实力派',save:'征粮筹款、节约军需',ship:'向台湾转运、撤台',keep:'沿用原计划、交由前线自行处理'}
intents.audit='核实将领呈报的战果、伤亡，查核虚报、瞒报、吃空饷和兵力名册'
intents.rebuild='重建覆没部队、恢复番号'
intents.levy='改编保安团或地方民团'
intents.draft='征集新兵、动员补充兵补足现有部队'
const focus=(s,z)=>C.filter(c=>c.zone===z&&!s.red[c.id]&&c.links.some(k=>s.red[k]))
const order=(s,z)=>s.orders[z]?.until>s.t?s.orders[z].act:'keep'
const strategy=(act,z,title,desc)=>({act,z,title:title||actions[act][0],desc:desc||actions[act][1]})
const reliefTypes=['rebuild','levy','draft']
// 按总部账面兵力和仍在的番号触发，不让补充事件泄露瞒报数字。
function relief(s,requestedId){
 if(s.end||s.t>=168||(s.waves||0)>=3)return null
 const active=live(s)
 if(active.length&&(s.t<(s.nextWave||0)||F.event(s)))return null
 const [limit,men]=s.t<115?[13,960]:s.t<146?[9,610]:[5,320]
 const onPaper=active.reduce((a,u)=>a+R.strength(u),0)
 if(active.length>limit&&onPaper>men)return null
 const dead=s.units.filter(u=>!u.red&&!u.n&&!W.local(u.i)&&u.wiped!=null&&!u.rebuilt&&(requestedId==null||requestedId===u.i)).sort((a,b)=>b.base-a.base)[0]
 const damaged=active.filter(u=>R.strength(u)<u.base).sort((a,b)=>R.strength(a)/a.base-R.strength(b)/b.base).slice(0,3)
 const safe=C.filter(c=>c.zone!=='台湾'&&!s.red[c.id]&&exits(s,c,false).length)
 const rank=c=>(c.major?3:0)+exits(s,c,false).length-2*exits(s,c,true).length-(F.cut(s,c)?2:0)
 const depot=safe.sort((a,b)=>rank(b)-rank(a))[0]
 const rebuild=dead&&depot
 if(!rebuild&&!damaged.length)return null
 const z=rebuild?depot.zone:region(damaged[0])
 const choices=[]
 const size=rebuild?Math.min(42,Math.ceil(dead.base*.38)):0
 const restoredName=rebuild?D.at(dead.i,s.t):null
 // 只允许覆没时逃出的在任主官归队。军法已执行的主官不能借原番号复任。
 const barred=rebuild&&s.log.some(a=>a.ruling?.ok&&a.ruling.leader===dead.leader)
 const fate=rebuild&&(barred?'被枪毙':R.recordedFate(s,dead))
 if(rebuild)choices.push(strategy('rebuild',z,'重建'+restoredName,depot.name+' · 新编 '+size+' 千人，装备 46'))
 if(damaged.length)choices.push(strategy('draft',z,'补充现有部队','给'+damaged.length+'支部队各补最多八千人'))
 if(rebuild)choices.push(strategy('levy',z,'改编保安团',depot.name+' · 原番号下编入 '+Math.ceil(size/2)+' 千人'))
 if(choices.length<3)choices.push(strategy('keep',z,active.length?'暂缓动员':'放弃重建，结束指挥'))
 if(choices.length<3)choices.push(strategy('save',z,'先筹军需'))
 const title=!active.length?'最后的预备队':rebuild?'重建覆没部队':s.t<115?'后方补训团':'紧急征补'
 const body='陆军现存 '+active.length+' 支机动部队，账面 '+onPaper/10+' 万人。'+(rebuild?
   dead.name+'已全军覆没。'+(dead.name!==restoredName?'按现行编制，重建后称'+restoredName+'。':'')+
   (fate==='逃跑'?dead.leader+'已逃出，正收容旧部。':'原主官已'+fate+'，拟由副职接任。')+
   '可在'+depot.name+'用新兵重建，或就地改编保安团。':
   '补训处请优先填补'+damaged[0].name+'等部的缺额。')+(!active.length?'本周若不重建，将因无兵可调而结束本局。':'尚余 '+(3-(s.waves||0))+' 批兵员。')
 return {title,z,body,choices,dead,depot,damaged,size,fate,recovery:true}
}
function auditOrder(s,z,reviewId){
 const who=reviewId==null?z:s.units[reviewId]?.leader||roster[reviewId][1]
 if(reviewId!=null){
 const last=s.log.find(a=>a.dispatches?.some(r=>r.who===reviewId&&r.checked==null))
 z=last?.dispatches.find(r=>r.who===reviewId&&r.checked==null)?.z||z
 }
 return {...strategy('audit',z,'核查'+who+'战报','核对历次战果和损失，原部署不变'),reviewId}
}
const events={
4:['松花江畔','东北','东北各部来电，铁路以外的乡村很难掌握。军列只能先运弹药或先运补充兵，请定下一步方针。','rest整补关外各军|scan清查沿线敌踪|hold依托城市设防'],
10:['陇海线告急','中原','铁路巡道员接连报告夜间发现火光。沿线仓库要不要留兵看守？前线请求统一调度。','hold保护车站|scan派员查缉|push争取主动'],
17:['塞北秋风','华北','塞外已见初雪。各军要求提前拨发冬装，绥远方面则主张趁封冻前再出击一次。','rest赶运冬装|push秋季攻势|save筹集冬粮'],
25:['岁末军饷','华东','前方来函催饷，后方仓库也见了底。参谋部建议从地方筹款，或暂缓攻势。','save就地筹款|trust抚恤前线|pull缩短战线'],
71:['入冬前夜','东北','北风骤紧，车站堆积的煤炭只能供应一部分军列。长官部请示，是护路还是先运部队？','hold守路保站|pull集中兵力|rest优先补给'],
91:['春季整军','华北','各部的缺额摆在案头。军政部门建议缩编，地方将领担心被裁撤，急电请您表态。','trust保留建制|rest补足缺额|save紧缩开支'],
112:['物价飞涨','华东','一车军粮的价钱又翻了一番。江南各仓请求动用储备，军需署则想再征一批。','save加征军粮|ship先运人员赴台|hold守住仓廪'],
143:['长江防务','华东','江面雾气未散，南岸船只已被征用。防江与转运争用同一批人手，请委员长裁决。','hold布防江岸|scan查缉渡口|ship组织海运'],
156:['南方防线','华南','各省请求截留过境军需。南方防线如何维持，取决于您愿意再投入多少资源。','rest补充南线|trust笼络地方|ship分批转运人员'],
170:['山城空运','西南','山路上的车队首尾相接，机场催要本周的乘机名单。地方将领请求留下军官，就地整编。','ship安排空运|trust稳住各部|hold据险固守'],
179:['冬季调度','华南','委员长，各地来电催问冬季部署。航空处报称天气稍有好转，可以加飞一趟。各部正等候您的回电。','ship增派运输机|keep各部自行处置|trust电慰全军']
}
// 衡量两道命令能否阻止本周易帜。军法未遂仍有留队可能，不能把枪毙成功率当作留队率。
const revoltAfterFailure=u=>refusesOnFailure(u)?0:40
function warning(s){
 const w=L.warning(s)
 if(!w)return
 const u=s.units[w.who],court=executionOrder(u)
 const soft=s.stock>=actions.trust[2]?'trust':'pull'
 const softChance=(10000-Math.round(L.riskAfter(w,soft)*100))/100
 const courtChance=(10000-(100-executionChance(u))*revoltAfterFailure(u))/100
 return {...w,soft,softChance,courtChance,courtError:validate(s,court)}
}
function briefing(s){
 const alert=warning(s),b=dispatchBrief(s,alert)
 if(!alert)return b
 // 密报可能与其他战区的专电同周送达。保留三项战略部署，另列缺少的处置选项。
 const {z,who,soft}=alert
 let softIndex=b.choices.findIndex(o=>o.z===z&&o.act===soft)
 if(softIndex<0)softIndex=b.choices.push(strategy(soft,z,(soft==='trust'?'安抚':'收缩')+z+'各部'))-1
 const courtIndex=b.choices.push(executionOrder(s.units[who]))-1
 b.alert={...alert,softIndex,courtIndex}
 return b
}
function dispatchBrief(s,alert){
 const wave=relief(s)
 if(wave)return wave
 const special=F.event(s)
 let entry=special||B.followup(s)||events[s.t]
 const last=s.log[0]
 if(alert&&!entry&&last?.alarm!==alert.who){
   entry=[alert.place+'密报',alert.z,alert.name+'驻守'+alert.place+'，'+alert.reason+'。'+alert.signal,'hold守住现有阵地|trust派员安抚各部|pull撤出前沿']
 }
 if(!entry&&last?.notices.length){
 const loss=last.notices.find(n=>n.startsWith('失守'))
 const c=loss&&N[loss.slice(5)]
 if(c&&s.t%3===1)entry=[c.name+'失守之后',c.zone,'委员长，'+c.name+'守军的电台已沉默。'+(c.links.some(k=>!s.red[k])?'邻近据点请求统一命令，是否趁敌立足未稳反击？':'通往前线的道路已经中断，后方各部请求整顿。'),'push组织反攻|hold加固第二道防线|scan清查后方']
 const change=last.notices.find(n=>n.includes('投共')||n.includes('接受和平改编'))
 if(change)entry=[last.defection?'前线震动':'兵变余波',last.defection?.z||last.z,change+'。各军都在打听总部的态度。是否派员安抚各部，以免更多将领动摇？','trust安抚各部|scan重查联络网|hold戒备要地']
 }
 const remain=regions.filter(z=>C.some(c=>c.zone===z&&!s.red[c.id]))
 if(!entry||(!remain.includes(entry[1])&&s.t<179)){
 const front=remain.filter(z=>focus(s,z).length),pool=front.length?front:remain
 const z=pool[(s.t*13+Math.floor(s.t/3))%pool.length]||'华南'
 const cs=focus(s,z),city=cs[s.t%cs.length]||C.find(c=>c.zone===z&&!s.red[c.id])||N.台北
 const a=troops(s,z).sort((a,b)=>a.mor-b.mor)[0],who=a?a.leader+'来电':z+'专员来电',name=city.name
 const near=city.links.filter(id=>s.red[id]).map(id=>C[id].name)
 const entries=[
 [name+'防务',who+'，'+name+'附近的哨所要求增加守兵。'+(near.length?'敌控的'+near.slice(0,2).join('、')+'距此仅一程。':'目前尚无部队接敌。')+'守将请求明示攻守。','hold加固城防|push主动出击|rest增拨军需'],
 [z+'军需案',who+'，'+(a?a.name+'装备值仅余 '+a.eq+'。':'地方守备队缺乏弹药。')+name+'仓库请求调拨军需，沿途商会也愿意代为筹措。','rest拨发装备|save就地征集|hold固守待援'],
 [name+'密电',name+'夜间电台收到陌生呼号，地方警备人员无法确认来源。参谋部建议查明是否有部队潜入我方腹地。','scan展开搜索|hold稳守据点|keep交由前线处置'],
 [z+'战线取舍',who+'，'+z+'尚有 '+cs.length+' 座城与敌相邻。'+(a?'若把'+a.name+'撤下来，就能休整数日。':'地方守军盼望得到支援。')+'是否允许各部后撤？','pull主动收缩|hold寸土不让|push以攻代守'],
 [z+'人事案',a? a.leader+'请示战后整编方案。侍从室评估，您对他的控制度为 '+a.ctrl+'%。此刻派人慰问或能换取支持。':name+'守备人员催问援兵何时到达。地方代表团也在门外，请您给个答复。','trust派员安抚|rest慰劳部队|save集中军资'],
 [name+'作战会报',who+'，'+name+'补给车队已备齐。'+(s.t>100?'沿海船位有限，是否优先转运人员？':'前方要求把这批物资用在进攻上，也有人主张先把兵练好。'),s.t>100?'ship向台湾转运|rest就地整训|scan排查渗透':'push发起攻势|rest整训各部|scan侦察敌情'],
 [z+'局势',z+'现有 '+troops(s,z).length+' 支机动部队。'+name+'方面接到两份相反的建议，一份主张守城，一份提议保全队伍。请您定夺。','hold就地设防|pull保存实力|keep沿用原案']
 ]
 const e=entries[(s.t+Math.floor(s.t/7)*3)%entries.length]
 entry=[e[0],z,e[1],e[2]]
 }
 let [title,z,body,line]=entry
 if(!troops(s,z).length&&s.t!==179){
 const help=reserve(s,z)
 title=special?special[0]:z+'守备空虚'
 const front=focus(s,z)[0]
 body=(special?special[0]+'期间，':'委员长，')+z+'目前没有机动部队。'+(front?front.name+'守备队催问援军何时抵达。':'各地只能依靠地方守备队。')+(help?help.u.leader+'所部可以循交通线驰援。':'援路已断，守备队只能就地应变。')
 line=(help?'aid从邻区调兵':'save就地筹措军需')+'|hold加固城防|scan排查渗透'
 }
 const campaign=special&&entry===special
 const choices=line.split('|').map(v=>{const [,act,label]=v.match(/^([a-z]+)(.+)$/);return strategy(act,z,label,campaign&&troops(s,z).length?F.policies[act]:null)})
 if(z==='东北'&&(s.orders.东北?.withdrawNE||s.passPlan)&&!choices.some(o=>o.act==='keep')){
   choices[2]=strategy('keep',z,s.passPlan?'维持关内布防':'继续执行撤军令','沿用原令，不另调援军')
 }
 if(alert&&alert.z===z)for(const o of choices){
   if(o.act==='trust')o.desc='安抚成功后提高控制度与士气，四周内不自行易帜'
   if(o.act==='pull')o.desc='向后方转进，本周倒戈风险降低 45%'
 }
 if(!choices.some(o=>cost(o)<=s.stock))choices[2]=strategy('save',z)
 return {title,z,body:address(s,body),choices,campaign:!!campaign}
}
const cost=o=>actions[o.act][2]
const micro=o=>o.uid!=null
const northLost=s=>s.northLost||F.northSecured(s)
const conscripts=u=>Math.max(0,Math.min(Infra.levySize,u.base-R.strength(u)))
const conscriptCost=u=>L.levyCost(u,conscripts(u),Infra.levySize,Infra.levyMorale,microControl(u)<80?9:0)
const conscriptNote=u=>'补入 '+conscripts(u)+' 千人，'+(conscriptCost(u)?'士气 −'+conscriptCost(u):'士气不再扣减')
function validate(s,o){
 if(s.end)return '本局已结束'
 if(!o||!actions[o.act])return '请选定一项方针'
 if(o.uid===islandId)return '胡琏所部正在重组，暂不可调遣。'
 if((o.scorchPolicy||o.scorch||o.act==='conscript')&&!northLost(s))return '华北尚未失守，暂无此项动员令'
 if(o.scorch&&(o.act!=='pull'||micro(o)))return '焦土撤退须指定收缩战区'
 if(cost(o)>s.stock)return '军需不足，可手书「筹集军需」'
 if(micro(o)){
 const u=s.units[o.uid]
 if(o.act==='supervise'){
   if(!u||!u.n||u.red||s.red[u.loc])return '该部无法督战'
   if(o.leader!==u.leader)return '主官已变更，请重新拟令'
   if(s.t>=179)return '本周无法安排督战行程'
   if(s.t-s.lastMicro<3)return '等待 '+(3-s.t+s.lastMicro)+' 周可督战，次周可微操'
   return ''
 }
 if(s.t-s.lastMicro<4)return '越级指挥尚需等待 '+(4-s.t+s.lastMicro)+' 周'
 if(!u||!u.n||u.red)return '该部无法指挥'
 if(o.act==='execute')return o.leader===u.leader?'':'主官已变更，请重新拟令'
 if(o.act==='sweep'||o.act==='conscript'){
   if(o.target!==u.loc||s.red[u.loc])return '只可在本部驻守的己方城市执行'
   if(o.act==='conscript'&&!conscripts(u))return '本部账面已满编，暂无缺额'
   return ''
 }
 if(!['move','strike','guard'].includes(o.act))return '无效手令'
 if(o.act!=='guard'&&(!C[u.loc].links.includes(o.target)||s.red[o.target]!== (o.act==='strike')))return '目标必须是相邻的'+(o.act==='strike'?'敌城':'己方城市')
 }else if(!regions.includes(o.z)||!Object.hasOwn(intents,o.act))return '无效战区或方针'
 if(o.act==='audit'&&!R.hasPending(s,o))return '暂无相应的待核战报'
 if(reliefTypes.includes(o.act)&&!relief(s,o.rebuildId)?.choices.some(v=>v.act===o.act))return '本周没有相应的补充或重建名额'
 if(o.act==='aid'&&!reserve(s,o.z))return '没有可沿己方交通线赶到该战区的援军'
 if(o.withdrawNE&&o.act==='pull'&&o.z==='东北')return live(s).some(outsidePass)?'':'本战区已无机动部队，请先增援'
 if(['push','rest','trust','pull'].includes(o.act)&&!troops(s,o.z).length&&!(o.act==='push'&&fortress(C[o.target]||{})))return '本战区已无机动部队，请先增援'
 if(o.act==='push'&&o.target!=null&&!s.red[o.target])return '该城已在我方控制下'
 return ''
}
// 军法会损伤士气，只有易帜风险高且军法优势明显时才预选。手动处置不受此限。
const courtPolicy={risk:60,edge:10}
// 以终章推演的「优先首选」为常规方针。只读当周可见军情，不试算战果或消耗随机数。
function recommend(s,b=briefing(s)){
 if(s.end)return null
 const legal=b.choices.slice(0,3).filter(o=>!micro(o)&&!validate(s,o))
 const first=legal[0],find=act=>legal.find(o=>o.act===act)
 // 保留补训处的重建优先级，不能因其他战区的密报错过仅有一周的补员窗口。
 if(b.recovery&&first)return b.choices.indexOf(first)
 if(b.z==='东北'&&(s.orders.东北?.withdrawNE||s.passPlan)&&find('keep'))return b.choices.indexOf(find('keep'))
 const w=b.alert
 if(w){
   if(w.risk>=courtPolicy.risk&&w.courtChance>=w.softChance+courtPolicy.edge&&
      !validate(s,b.choices[w.courtIndex]))return w.courtIndex
   if(!validate(s,b.choices[w.softIndex]))return w.softIndex
 }
 if(!legal.length)return null
 const isolated=troops(s,b.z).some(u=>{
   const c=C[u.loc]
   return exits(s,c,false).length===1&&c.links.some(k=>s.red[k])
 })
 let pick=isolated&&find('pull')
 if(!pick&&s.stock-cost(first)<10)pick=find('save')||find('keep')||find('pull')
 if(!pick&&s.t>=146)pick=find('ship')
 if(!pick&&s.t>=52&&first.act==='push')pick=find('hold')||find('pull')
 return b.choices.indexOf(pick||first)
}
// 离线推演等同于签发当周预选项，不对外部传入的命令免除复核。
function stepRecommended(s){
 const b=briefing(s),o=b.choices[recommend(s,b)]
 return step(s,o,o?.act==='execute'&&o.uid===b.alert?.who)
}
function commandText(u,act,target){
 if(act==='conscript')return '在'+C[u.loc].name+'强征壮丁'
 return ({strike:'进攻',guard:'坚守',move:'调往',sweep:'扫荡'}[act])+C[act==='guard'?u.loc:target].name
}
// 军法令与移动、攻守手令共用越级指挥间隔。此处只生成军令，签发并确认后才抽签。
const executionChance=u=>clamp(Math.round(25+u.ctrl*.65)-(u.mor<25?8:0),15,90)
function executionOrder(u){
 return {uid:u.i,act:'execute',leader:u.leader,z:region(u),title:'枪毙'+u.leader,desc:u.name+' · 成功率 '+executionChance(u)+'%，成功后士气 −50'}
}
// 地方主官另有图集，原先已指派的副职仍沿用旧档中的肖像号。
const staffFace=u=>u.face??null
// 军法换将和覆没后的补任共用副职名册，不额外抽取战斗随机数。
function appoint(s,u){
 const names='敬川 怀远 文岳 绍廷 柏年 仲衡 维安 守仁 澄江 允章 士钧 明谦 秉义 青岳 景修 绍桐 伯川 启文 松年 继礼 德勋 怀瑾 砚秋 崇礼'.split(' ')
 const surnames='沈方罗韩余丁郭程温武杜宋任高孟陆许姚顾江周邵唐秦'
 // 早期存档可能缺少任命计数。即使重新编号，也不能复用已执行军法的姓名。
 const unavailable=new Set(s.log.filter(a=>a.ruling?.ok).map(a=>a.ruling.leader))
 for(const v of s.units)if(v.face!=null)unavailable.add(v.leader)
 let n=s.appointments||0
 const nameAt=i=>surnames[(i+Math.floor(i/names.length))%surnames.length]+names[i%names.length]
 while(unavailable.has(nameAt(n)))n++
 const occupied=new Set(s.units.filter(v=>v.n).map(staffFace))
 const faces=names.map((_,i)=>(n+i)%names.length)
 u.face=faces.find(k=>!occupied.has(k))??faces[0]
 u.leader=nameAt(n)
 u.ctrl=82;s.appointments=n+1
}
function sentence(s,u,modify){
 const result={who:u.i,name:u.name,leader:u.leader,face:u.face,place:C[u.loc].name,
   chance:executionChance(u),before:u.mor,ctrl:u.ctrl}
 result.ok=random(s)*100<result.chance
 if(result.ok){
   appoint(s,u)
   modify(u,-50)
   result.next=u.leader;result.nextFace=u.face
 }else{
   modify(u,-10,0,-20)
   result.revolt=!refusesOnFailure(u)&&random(s)*100<revoltAfterFailure(u)
 }
 result.after=u.mor
 return result
}
function direct(u,act,target=u.loc){
 if(act==='execute')return executionOrder(u)
 if(act==='supervise')return {uid:u.i,act,leader:u.leader,z:region(u),title:'亲自督战 · '+u.leader,desc:u.name+' · '+actions.supervise[1]}
 const alert=act==='strike'&&fortress(C[target])?' · 高风险':''
 const bonus=supervised(u)?'督战后控制度 '+microControl(u)+'% · ':''
 const effect=act==='sweep'?actions.sweep[1]:act==='conscript'?conscriptNote(u):act==='strike'&&L.broken(u)?'军心或装备已不足以组织进攻':''
 return {uid:u.i,act,target,z:region(u),title:u.leader+' · '+commandText(u,act,target),desc:u.name+' · '+bonus+riskLabel(u)+alert+(effect?' · '+effect:'')}
}
function step(s,o,force=false){
 restore(s)
 const error=validate(s,o)
 if(error)throw Error(error)
 // 督战是委员长本周的行程。部队照常作战，不代替下一周的越级指挥。
 const visit=o.act==='supervise'?s.units[o.uid]:null
 const officer=visit?null:s.units[o.uid]
 const executing=o.act==='execute'
 const forced=officer&&!executing&&microControl(officer)<80
 if(executing&&!force)throw Error('须确认军法令')
 if(forced&&!force)throw Error('须确认强行微操')
 const vacating=abandonsNortheast(s,o)
 const undo=T.checkpoint(s)
 const board=T.snapshot(s,visible)
 const alert=warning(s)
 const lines=[],prev=count(s),before=s.stock,notices=[],acted=new Set()
 const wave=relief(s,o.rebuildId),hadArmy=live(s).length>0
 const trapped=new Map()
 const intel=R.weekly(s)
 const log=m=>lines.push(m)
 if(visit)log(address(s)+'亲赴'+C[visit.loc].name+'督战，召见'+visit.name+'主官'+visit.leader+'。各部仍按原部署行动。')
 if(supervised(officer)&&!executing)log('督战生效，'+officer.leader+'本次手令按控制度 '+microControl(officer)+'% 判定，原控制度 '+officer.ctrl+'%。')
 const works=Infra.weekly(s)
 const unlocked=northLost(s)
 if(unlocked&&typeof o.scorchPolicy==='boolean'&&o.scorchPolicy!==!!s.scorchPolicy){
   s.scorchPolicy=o.scorchPolicy
   log('总部'+(s.scorchPolicy?'准予撤退时执行':'撤销')+'焦土政策。')
 }
 // 只有从前线真实撤走的国军能带走军需，一城只结算一次。移防、失联及易帜不触发。
 function onRetreat(from){
   const z=C[from].zone
   if(!unlocked||!(s.scorchPolicy||o.scorch&&o.z===z))return
   const gained=works.scorch(from)
   if(gained!=null)log(C[from].name+'撤守时执行焦土政策，设施严重损毁，抢运军需 +'+gained+'。')
 }
 // 道路通行单独抽签。检查路况不应把同一场交战原有的胜负抽签往后推一位。
 const traffic={seed:(s.seed+Math.imul(s.t+1,2654435761))>>>0}
 function blocked(u,to){
   const risk=Infra.motionRisk(s,u.loc,to)
   if(!risk||random(traffic)*100>=risk)return false
   log(u.name+'由'+C[u.loc].name+'前往'+C[to].name+'，沿线设施重损，机动失败，本周停在原地。')
   return true
 }
 // 两路共发一封入关急电。仅作战报记录，不改变隐蔽、胜率或后续行动。
 const awaitingCrossing=!s.passPlan&&s.t>=(s.earlyPass??131)&&!s.log.some(a=>a.crossing)
 let crossing
 function confirmCrossing(u,c){
   if(awaitingCrossing&&!crossing&&H.onOffensive(s.t,u.i,s.earlyPass)&&H.inland(c)){
     crossing={who:u.i,name:u.name,place:c.name,...(s.t<131?{early:true}:{})}
   }
 }
 const phase=F.phase(s.t),special=F.event(s)
 const early=F.earlyDefense(s.t),expel=F.expel(s.t)
 const withdrawn=new Set()
 const support=z=>F.support(s,z)
 if(s.t===phase.from)log(phase.name+'。'+phase.hint)
 const grant=special&&special[1]===o.z&&troops(s,o.z).length&&special[3].split('|').some(x=>x.startsWith(o.act))
 if(grant){
   s.support??={}
   if(o.act!=='ship')s.support[o.z]={act:o.act,until:s.t+6,title:special[0]}
   log(special[0]+' · '+F.policies[o.act]+(o.act==='ship'?'。':'，持续六周。'))
 }
 s.stock-=cost(o)
 const modify=(u,m,e=0,k=0)=>{u.mor=clamp(u.mor+m);u.eq=clamp(u.eq+e);u.ctrl=clamp(u.ctrl+k)}
 const removeMen=(u,n)=>{
 const l=Math.min(n,u.n)
 if(u.raw)u.raw=Math.round(u.raw*(u.n-l)/u.n)
 u.n-=l
 return l
 }
 const loss=(u,n,combat=true)=>{
 const l=removeMen(u,n)
 if(!u.red){
 s.lost+=l
 if(l&&!u.n){
 u.wiped=s.t;u.gaps={}
 notices.push(u.name+'全军覆没')
 log(u.name+'失去建制，主官'+u.leader+W.officerFate(u)+'。')
 }
 }
 // 行军减员已有当月补给和疲劳扣减，不能再扣一轮接战损失。
 if(combat&&l)modify(u,-3,-2)
 return l
 }
 const choice=a=>a[Math.floor(random(s)*a.length)]
 const roadChoice=ids=>Infra.chooseRoad(s,ids,random(s))
 const retreat=(u,from,att,rout=false)=>{
 let dest=C[from].links.filter(k=>s.red[k]===u.red)
 // 城已易手，若退往某邻城就会立即被围，优先保留还有后路的选择。
 if(!u.red&&(early||rout)&&dest.length>1){
   const safe=safeRear(s,C[from])
   if(safe.length)dest=safe
 }
 if(dest.length){
 u.loc=u.red?roadChoice(dest):support(region(u))==='pull'?dest.sort((a,b)=>threat(C[a])-threat(C[b]))[0]:choice(dest)
 if(!u.red)onRetreat(from)
 if(rout){
   log(u.name+'在'+C[from].name+'失去指挥，余部溃退至'+C[u.loc].name+'。')
 }else if(!u.red&&expel){
   withdrawn.add(u.i)
   log(u.name+'由'+C[from].name+'撤至'+C[u.loc].name+'。')
 }
 return
 }
 if(u.red){trapped.set(u.i,att);return}
 loss(u,u.n)
 }
 const threat=c=>c.links.filter(k=>s.red[k]).length/c.links.length
 function take(id,red,att){
 const c=C[id]
 if(!red&&fortress(c))return false
 s.red[id]=red
 for(const u of live(s,!red).filter(u=>u.loc===id)){
 if(u.red&&(scattered(s,u)||(!visible(s,u)&&exits(s,c,true).length)))continue
 const covered=!u.red&&support(c.zone)==='pull'
 const rout=L.broken(u)
 // 追歼时仍按各部实有兵力结算。守军有路可以突围，掩护撤退和亲自坚守均可减损。
 const pursuit=H.rush(s,att)
 const rate=pursuit ? (covered||u===guarding ? .16 : order(s,c.zone)==='hold' ? .26 : .4) :
   u.red ? .09 : W.local(u.i) ? (covered ? .12 : .25) : covered ? .035 : .09-.035*early
 const casualties=Math.ceil(u.n*rate)
 loss(u,rout?Math.min(u.n-1,casualties):casualties)
 if(u.n)retreat(u,id,att,rout)
 }
 if(att)att.loc=id
 notices.push((red?'失守':'收复')+' · '+c.name)
 const hub=F.links.find(([name])=>name===c.name)
 if(hub){
 log(c.name+(red?'失守，':'收复，')+hub[1]+'补给线'+(red?'受阻，周边守军动摇。':'重新接通。'))
 for(const v of live(s))if(hub[2].includes(C[v.loc].prov))modify(v,red?(support(region(v))==='trust'?-1:-6):3)
 }
 return true
 }
 // 强令只检定一次。拒令也用掉本周行动，但不产生坚守、截击等执行效果。
 const failed=forced&&random(s)*100<risk(officer)
 const refused=failed&&refusesOnFailure(officer)
 const guarding=!failed&&o.act==='guard'?officer:null
 const power=L.power
 // 点名警务小队坚守只能加强哨位，不给整座城市套用野战部队的工事加成。
 function fortification(def,mode){
   const direct=guarding&&def.includes(guarding)&&!L.broken(guarding)
   if(def.length&&def.every(L.broken))return mode==='hold'?{defense:1,pressure:1}:{defense:.65,pressure:1.2}
   if(direct&&!W.police(guarding.i))return {defense:2.8,pressure:.17}
   if(mode==='hold')return {defense:1.85,pressure:.53}
   return direct?{defense:1.2,pressure:.85}:{defense:1,pressure:1}
 }
 // 驻城兵团与掩护交通线的邻军分开计算。每次接战前重查道路，不能穿过敌占城市支援。
 function defenseAt(c,def){
   const own=def.reduce((n,u)=>n+power(u),0)
   if(!early)return {value:own}
   const cover=live(s).filter(u=>lastRoad(s,c,u))
   const relief=Math.min(28,cover.reduce((n,u)=>n+power(u),0)*2.5)
   return {value:own*(1+F.garrisonBonus(s.t))+relief*early,cover}
 }
 function coverReport(c,cover){
   if(cover?.length)log(cover.map(u=>u.name).join('、')+'分兵掩护唯一退路，'+c.name+'守军击退进攻。')
 }
 // 失散算在原电损失内。地方征补另行列账，不冲减战报。
 function scatter(u,c){
   const lost=loss(u,L.scatterLoss(u))
   log(u.name+'勉强守住'+c.name+'，'+(lost?'大批官兵失散，正就地收容。':'残部失去战斗力。'))
   return lost
 }
 // 选定主动出击目标时与实际交战共用同一胜率。估算不消耗随机数，也不预演战果。
 function assessment(u,c,def,bonus=1,ordered=false){
   const mode=order(s,c.zone)
   const defense=u.red?defenseAt(c,def):{value:def.reduce((n,v)=>n+power(v),0)}
   const d=(c.major?4.8:3.1)+defense.value
   const earlyNorth=!u.red&&!ordered&&s.t<37&&(c===N.延安||c===N.绥德)
   const rush=H.rush(s,u)
   const p=power(u)*bonus*(rush?H.assault(u):u.red?phase.counter:phase.attack)*(earlyNorth ? .26 : 1)
   const fortified=(rush?1:F.shield(s,c))*(support(c.zone)==='hold'?1.5:1)*(F.cut(s,c)?.79:1)
   const odds=clamp(p/(p+d*(u.red?fortified*fortification(def,mode).defense:1)),.04,.91)
   return {odds,defense,rush,mode}
 }
 function attack(u,id,bonus=1,ordered=false){
 const c=C[id],origin=C[u.loc]
 if(!u.red&&fortress(c)){
 // 只有本周明确点名目标的手令可以冒险出击，沿用的战区方针不算。
 if(!ordered||o.target!==id)return
 const num=loss(u,Math.ceil(u.n*.07))
 intel.file(u,c,'barrier',num,0)
 log(u.leader+'进攻'+c.name+'失败（'+barrier(c)+'）。');return
 }
 if(!u.red&&blocked(u,id))return
 if(L.broken(u)){
   const lost=loss(u,Math.min(u.n-1,Math.ceil(u.n*.08)))
   intel.file(u,c,'repelled',lost,0,'出击溃退')
   log(u.name+'无力向'+c.name+'展开攻势，前队溃退，余部留在'+origin.name+'。')
   return
 }
 const def=live(s,!u.red).filter(v=>v.loc===id&&!scattered(s,v))
 // 有野战部队争夺、炮火支援或城内突袭时，交通和仓储设施承受更重破坏。
 const mass=def.reduce((n,v)=>n+v.n,u.n)
 works.battle(id,(def.length?(mass>=100?11:7):3)+(origin===c?3:0)+(!u.red&&support(c.zone)==='push'?4:0))
 if(u.red)confirmCrossing(u,c)
 else for(const v of def)confirmCrossing(v,c)
 const {odds,defense,rush,mode}=assessment(u,c,def,bonus,ordered)
 if(u.red)u.seen=s.t+2
 const win=random(s)<odds&&u.n>1
 const beforeDefense=def.map(v=>v.n)
 const fire=L.firePlan(u.red?def:[u],s.t)
 // 抢占空城与进攻有野战部队设防的据点分开结算。守城减损不适用于进攻。
 const contested=!u.red&&s.t<52&&def.length>0
 const nominal=Math.ceil(u.n*(contested ? (win ? .04 : .10) : (win ? .018 : .065)))
 const casualty=loss(u,u.red?fire.inflict(nominal):nominal)
 if(win){
 take(id,u.red,u);modify(u,6)
 }else{
 let inflicted=0,nominalTotal=0
 for(const v of def){
   if(L.broken(v))scatter(v,c)
   else if(v.red){
     nominalTotal+=Math.ceil(v.n*.018)
     const total=fire.inflict(nominalTotal)
     loss(v,total-inflicted);inflicted=total
   }else if(rush)loss(v,Math.ceil(Math.min(u.n,v.n)*(mode==='hold'||v===guarding ? .04 : .09)))
   else loss(v,Math.ceil(v.n*(.018-.006*early)))
 }
 coverReport(c,defense.cover)
 }
 if(u.red){
 intel.defense(def,beforeDefense,c,win?'rout':'defend',casualty,fire.weights)
 if(win)H.recover(u,def.reduce((n,v,i)=>n+beforeDefense[i]-v.n,0))
 log(D.fieldName(u)+(origin===c?'在城内发动突袭，':'由'+origin.name+'出击，')+(win?'攻占':'未能攻下')+c.name+'。')
 }else{
 if(!win&&def.length)H.recover(def[0],casualty)
 const enemyLoss=def.reduce((n,v,i)=>n+beforeDefense[i]-v.n,0)
 // 占领空城、敌人原地潜伏和我军进攻受挫都不算击退敌军。
 const droveOff=win&&def.some(v=>v.n&&v.loc!==id)
 intel.file(u,c,win?'capture':'repelled',casualty,enemyLoss,undefined,droveOff)
 }
 }
 B.begin(s,unit)
 if(!s.t&&s.breakout)works.battle(N.宣化店.id,12)
 if(wave){
 if(reliefTypes.includes(o.act)){
 s.waves=(s.waves||0)+1;s.nextWave=s.t+12
 if(o.act==='draft'){
 for(const v of wave.damaged){R.reinforce(v,8);modify(v,4,2)}
 log('补训团向'+wave.damaged.map(v=>v.name).join('、')+'拨发补充兵，各部最多八千人。')
 }else{
 const v=wave.dead,local=o.act==='levy'
 if(wave.fate!=='逃跑'){
   appoint(s,v)
   log('原主官已'+wave.fate+'，由副职'+v.leader+'接任。')
 }
 Object.assign(v,{n:local?Math.ceil(wave.size/2):wave.size,loc:wave.depot.id,mor:local?36:55,eq:local?28:46,gaps:{},rebuilt:true,wiped:null})
 const changed=D.update(v,s.t)
 if(changed)v.reformation={from:s.t,name:v.name}
 acted.add(v.i)
 notices.push(v.name+'重建')
 log(v.leader+'在'+wave.depot.name+(local?'改编保安团':'接收新兵')+(changed?'，按新番号重建为'+v.name:'，恢复'+v.name+'番号')+'，新编 '+v.n+' 千人。')
 }
 }else s.nextWave=s.t+4
 }
 // 最后一部须奉玩家手令实际越过关口。战败、消失或易帜不能补成一次成功撤军。
 let withdrew=false
 function checkExit(u){
   if(s.t>=115||s.earlyPass!=null||!H.inland(C[u.loc])||live(s).some(outsidePass))return
   s.passPlan={vacated:s.t+1}
 }
 let ruling
 if(officer){
 acted.add(officer.i);s.lastMicro=s.t
 if(executing){
   ruling=sentence(s,officer,modify)
   if(alert?.who===officer.i)ruling.stayChance=alert.courtChance
   notices.push(ruling.ok?ruling.leader+'被枪毙，'+ruling.next+'接任':'枪毙'+ruling.leader+'未遂')
   log(ruling.ok?officer.name+'由副职接掌，部队军心大乱。':officer.leader+'仍掌兵权，所部士气和控制度下降。')
 }else if(refused){
 const place=C[officer.loc].name,task=commandText(officer,o.act,o.target)
 notices.push(officer.leader+'拒绝执行手令')
 log(officer.name+'自'+place+'复电，'+officer.leader+'拒绝执行「'+task+'」的手令，要求自行处置。该部仍在国军序列。')
 }
 if((failed&&!refused)||ruling?.revolt){
 officer.red=true;officer.ctrl=0;officer.hide=58;officer.seen=s.t+2;s.flips++
 const city=C[officer.loc]
 notices.push(officer.leader+'率部投共')
 log('强行干预引发兵变。'+officer.name+'转入解放军序列。')
 if(!live(s).some(v=>v.loc===officer.loc))take(officer.loc,true,officer)
 }else if(!executing&&!failed){
 // 强令的额外士气代价与征兵一并封顶，预览和执行使用同一数值。
 const levyPenalty=o.act==='conscript'?conscriptCost(officer):0
 modify(officer,forced&&o.act!=='conscript'?-9:0,0,-4)
 if(o.act==='strike')attack(officer,o.target,1.42,true)
 if(o.act==='move'&&!blocked(officer,o.target)){
   // 点名撤军和强令调防都要实际成行。拒令、投共或沿线受阻均不触发。
   officer.loc=o.target
   if(vacating)checkExit(officer)
   if(o.withdrawNE)withdrew=true
   log(officer.name+(o.withdrawNE?'奉令撤至':'调往')+C[o.target].name+'。')
 }
 if(o.act==='guard'){modify(officer,6,2);log(officer.name+'奉令固守'+C[officer.loc].name+'。')}
 if(o.act==='sweep'){
   works.sweep(officer.loc)
   log(officer.name+'在'+C[officer.loc].name+'扫荡，设施受损。含本周在内四周，敌军潜入和潜伏袭扰的概率降低两成。')
 }
 if(o.act==='conscript'){
   const n=conscripts(officer),mor=officer.mor
   R.reinforce(officer,n);modify(officer,-levyPenalty)
   officer.raw=(officer.raw||0)+n
   log(officer.name+'在'+C[officer.loc].name+'强征壮丁，补入 '+n+' 千人，士气 '+mor+' → '+officer.mor+'。')
 }
 }
 }else{
 const team=o.withdrawNE?live(s).filter(outsidePass):troops(s,o.z)
 if(['hold','push','rest','pull','scan','aid'].includes(o.act)){
 s.orders[o.z]={act:o.act,until:s.t+4}
 if(o.withdrawNE&&o.act==='pull'&&o.z==='东北'){
   // 长春到关内超过四站。亲拟撤军令延续至全部撤出或由新的战区部署接替。
   s.orders[o.z]={act:'pull',withdrawNE:true,until:180}
   withdrew=true
   log('东北战区接奉撤军手令，令'+team.map(u=>u.leader).join('、')+'各部沿己方交通线向关内撤退。')
 }else if(!['aid','scan'].includes(o.act))log(o.z+'战区收到四周部署令：'+actions[o.act][0]+'。'+(team.length?'受令主官有'+team.map(u=>u.leader).join('、')+'。':'各城由守备队执行。'))
 }
 if(o.act==='aid')s.orders[o.z].uid=reserve(s,o.z).u.i
 if(o.act==='save'){s.stock+=15;for(const u of live(s))modify(u,-2);log('筹得军需 15，全军士气 −2。')}
 if(o.act==='ship'){
 const u=(team.length?team:live(s)).sort((a,b)=>b.n-a.n)[0]
 if(u){const n=removeMen(u,6+Math.floor(s.t/25)+(grant?5:0));s.evac+=n;log(u.name+'抽调 '+n+' 千人调往台湾。')}
 }
 if(o.act==='scan'){
 const found=live(s,true).filter(u=>region(u)===o.z&&!scattered(s,u))
 for(const u of found){u.hide=clamp(u.hide-32);u.seen=s.t+5}
 log(o.z+'清查发现 '+found.length+' 支解放军部队。')
 }
 if(o.act==='push'&&o.target!=null&&s.red[o.target]){
 const u=team.sort((a,b)=>dist(C[a.loc],C[o.target])-dist(C[b.loc],C[o.target]))[0]
 if(u&&C[u.loc].links.includes(o.target)){attack(u,o.target,support(o.z)==='push'?1.7:1.25,true);acted.add(u.i)}
 else if(fortress(C[o.target])){
 log('进攻'+C[o.target].name+'失败（'+barrier(C[o.target])+'）。')
 if(u){intel.file(u,C[o.target],'barrier',loss(u,Math.ceil(u.n*.04)),0);acted.add(u.i)}
 }else if(u){s.orders[o.z].target=o.target;log(u.name+'准备向'+C[o.target].name+'方向推进。')}
 }
 if(!team.length&&['trust','pull','rest','push'].includes(o.act))log(o.z+'没有机动部队，前线无法执行调令。')
 }
 // 先按周初密报检定，避免本次安抚的加成反过来令本次检定必定成功。
 const defection=!(officer?.red)&&L.resolve(s,alert,o,random)
 let appeasement
 if(o.act==='trust'){
   if(alert?.z===o.z){
     appeasement={who:alert.who,leader:alert.leader,chance:alert.softChance,ok:!defection}
     log('安抚'+alert.leader+' · 本周阻止易帜概率 '+alert.softChance+'%。'+
       (defection?'来使未能说服该部，安抚失败。':'该部接受安抚，暂缓私下接洽。'))
   }
   const loyal=troops(s,o.z).filter(u=>u.i!==defection?.who)
   for(const u of loyal){
     modify(u,5,0,6)
     if(s.t>=130)u.calmUntil=s.t+4
   }
   if(loyal.length){
     log(o.z+(defection?'其余各部':'各部')+'控制度 +6，士气 +5。')
     if(s.t>=130)log('接受安抚的各部，含本周在内四周内不会自行倒戈。')
   }
 }
 if(defection){
   const d=defection,u=s.units[d.who]
   d.ledger=R.strength(u)
   u.red=true;u.ctrl=0;u.hide=52;u.seen=s.t+3;u.defected=s.t;s.flips++
   notices.push(u.leader+(d.peace?'部接受和平改编':'率部投共'))
   if(d.handover)take(u.loc,true,u)
   else u.loc=N[d.dest].id
   log(d.place+'方面，'+d.reason+'。'+(d.handover?'当地防务一并移交。':'同城友军仍守原地，该部转往'+d.dest+'。'))
 }
 for(const z of regions){
 if(order(s,z)!=='aid')continue
 const plan=s.orders[z],u=s.units[plan.uid]
 if(!u.n||u.red||region(u)===z){plan.until=s.t;continue}
 if(acted.has(u.i))continue
 const path=reserve({...s,units:[u]},z)
 if(!path){log(u.name+'增援路线中断。');plan.until=s.t;continue}
 acted.add(u.i)
 if(blocked(u,path.dest))continue
 u.loc=path.dest
 log(u.name+'驰援'+z+'，抵达'+C[u.loc].name+'。')
 if(region(u)===z)plan.until=s.t
 }
 const evacuating=s.orders.东北?.withdrawNE&&order(s,'东北')==='pull'
 for(const u of live(s)){
 const leave=evacuating&&outsidePass(u)
 const z=region(u),mode=leave?'pull':order(s,z),here=C[u.loc]
 if(acted.has(u.i))continue
 if(mode==='rest'){modify(u,4,support(z)==='rest'?6:3);R.reinforce(u,2);continue}
 if(mode==='hold')modify(u,1)
 if(mode==='scan'||mode==='hold')continue
 // 已撤至关内者不自行折返。玩家仍可点名反攻或明确调兵增援。
 const links=(evacuating||s.passPlan)&&!outsidePass(u)?here.links.filter(k=>H.inland(C[k])):here.links
 const near=links.filter(k=>s.red[k]),ours=links.filter(k=>!s.red[k])
 if(mode==='pull'){
 if(leave||near.length&&ours.length){
   const to=leave?withdrawalStep(s,u):ours.sort((a,b)=>threat(C[a])-threat(C[b]))[0]
   if(to==null){log(u.name+'入关退路中断，暂留'+here.name+'。');continue}
   if(blocked(u,to))continue
   u.loc=to
   if(leave)checkExit(u)
   if(near.length)onRetreat(here.id)
   if(expel)withdrawn.add(u.i)
   log(u.name+'退至'+C[u.loc].name+'。')
 }
 modify(u,2,1);continue
 }
 const go=mode==='push',guns=support(z)==='push'
 if(W.local(u.i)&&!go)continue
 // 西安方向等待主攻令，不为接近尚未列为主攻目标的延安而反向调走部队。
 if(!go&&s.t<37&&z==='西北'&&near.includes(N.延安.id))continue
 const main=s.t>=35&&s.t<52&&['西北','华东'].includes(z)
 const shaanbei=s.t>=37&&s.t<46&&z==='西北'&&near.includes(N.延安.id)
 const rate=shaanbei ? .63 : main ? .17 : (z==='西北'&&s.t<35 ? .004 : phase.blue)
 if(random(s)>(go?Math.max(.48,rate):rate))continue
 if(L.broken(u)&&!go)continue
 const target=go?s.orders[z]?.target:null
 // 陕北主攻前，除非收到进攻令，部队优先在原方向作战。
 const objectives=near.filter(k=>fieldTarget(s,C[k])&&(s.t>=37||target===k||go&&z==='西北'||(k!==N.延安.id&&k!==N.绥德.id)))
 if(objectives.length){
 const goal=objectives.includes(target)?target:main&&objectives.includes(N.延安.id)?N.延安.id:choice(objectives)
 if(guns)modify(u,0,-3)
 attack(u,goal,(go?1.22:1)*(main?1.26:1)*(guns?1.4:1))
 }
 else if(ours.length){
 const targets=C.filter(c=>fieldTarget(s,c)&&(target==null?c.zone===z||go:target===c.id))
 if(targets.length){
   const goal=targets.sort((a,b)=>dist(here,a)-dist(here,b))[0]
   const to=ours.sort((a,b)=>dist(C[a],goal)-dist(C[b],goal))[0]
   if(!blocked(u,to))u.loc=to
 }
 }
 }
 if(evacuating&&!live(s).some(outsidePass))delete s.orders.东北
 // 新的反攻或调防可以打断占领和休整。即使本周末又失去该城，也不能算完整的一周。
 if(s.passPlan&&live(s).some(outsidePass))delete s.passPlan
 if(s.passPlan&&!northeastHeld(s))delete s.passPlan.secured
 B.advance(s,failed?{act:'keep'}:o,{take,random,intel,log,order})
 const field={order,support,random,loss,intel,log,guarding,battle:works.battle}
 H.contact(s,field)
 // 未控制华北时，南下目标可能被搁置。其他战线不额外消耗随机数。
 const commitOffensive=c=>{
 if(B.withdrawing(s,c))return false
 const weight=F.initiative(s,c)*F.effort(s,c)
 return weight===1||random(s)<weight
 }
 // 1946 年争取逐出守军，通常放过最后的退路及本周已撤下来的部队。
 // 一次行动只判断一次是否愿意追歼。若只剩围歼机会，多数情况下暂缓出击。
 const avoidPursuit=.9
 const wouldPursue=(c,team)=>wouldEncircle(s,c,team)||team.some(u=>withdrawn.has(u.i)&&u.loc===c.id)
 function frontOptions(candidates){
   if(!expel)return candidates
   const team=live(s)
   const available=candidates.filter(c=>!B.withdrawing(s,c))
   const open=available.filter(c=>!wouldPursue(c,team))
   return open.length<available.length&&random(s)<avoidPursuit ? open : available
 }
 // 战役目标、北方围攻和指定行军优先，路况只影响可自由选择的方向。
 const drives=F.operations(s),advantage=F.northAdvantage(s)
 const objectives=new Set([...drives,...F.northernOperations(s,advantage)].flatMap(d=>d.goals.map(c=>c.id)))
 function selectFront(candidates,local=false){
   // 地方守备压力没有野战部队经过，仍按原规则攻城。
   const pick=pool=>local?choice(pool):C[Infra.chooseRoad(s,pool.map(c=>c.id),random(s),objectives)]
   if(expel){
     const team=live(s)
     const forward=candidates.filter(c=>F.shield(s,c)===1)
     const pool=forward.length?forward:candidates
     const defended=pool.filter(c=>team.some(u=>u.loc===c.id)&&!wouldPursue(c,team))
     return pick(defended.length&&random(s)<.8 ? defended : pool)
   }
   const main=candidates.filter(c=>!F.deferWest(s,c))
   if(main.length)candidates=main
   // 只有临时警务队驻守的城市仍是薄弱目标，普通保安部队和正规军照常掩护。
   const exposed=candidates.filter(c=>F.shield(s,c)===1&&(!local||!live(s).some(u=>u.loc===c.id&&!W.police(u.i))))
   return pick(exposed.length?exposed:candidates)
 }
 const autumn=s.t>=166 // 1949 年 9 月 3 日开始的第一周
 const pursuits=[]
 // 优先打有驻军、退路少的据点。先在东北和华北争取局部歼灭，九月后扩及各战区。
 function pursuitTarget(u,roads){
   if((!advantage&&!autumn)||u.n<=1||u.regroupUntil>s.t)return
   let best,score=-Infinity
   for(const id of roads){
     const c=C[id],north=advantage&&F.northern(c)
     if(s.red[id]||(!north&&!autumn)||B.withdrawing(s,c)||F.initiative(s,c)<1||F.effort(s,c)<1)continue
     if(H.northeastArmy(u)&&outsidePass(u)&&H.inland(c)&&!H.onOffensive(s.t,u.i,s.earlyPass))continue
     const def=live(s).filter(v=>v.loc===id)
     if(!def.length)continue
     const {odds}=assessment(u,c,def)
     if(odds<(north?.55:.65))continue
     const exitsLeft=exits(s,c,false).length
     const detour=objectives.has(id)?0:.18*Infra.aversion(s,id)
     const value=odds+(exitsLeft<=1?.25:0)+(north?.4:0)+(c===F.sichuanGoal(s) ? .6 : 0)-detour
     if(value>score){best=id;score=value}
   }
   return best
 }
 for(const u of live(s,true)){
 if(u.defected===s.t)continue
 if(trapped.has(u.i))continue
 if(scattered(s,u))continue
 const c=C[u.loc],scan=order(s,c.zone)==='scan'
 H.replenish(s,u,scan)
 if(s.passPlan&&H.northeastArmy(u)){
   // 先占领，再按完整周休整。两路都不参加普通出击、潜伏突袭或南下抢攻。
   if(s.passPlan.secured==null&&s.t>=s.passPlan.vacated&&!(u.regroupUntil>s.t)){
     const to=H.occupationStep(s,u)
     if(to!=null){
       if(s.red[to])u.loc=to
       else{
         take(to,true,u)
         u.seen=s.t+2
         log(D.fieldName(u)+'进驻'+C[to].name+'，当地守备撤离。')
       }
     }
   }
   continue
 }
 if(H.march(s,u,field))continue
 // 残部暂避后可以重新收容兵员。清查会切断其补充，不能无限原地恢复。
 if(u.scatterUntil&&!scan&&u.n<u.base*.75){
 u.n+=s.t>=52?2:1
 if(s.t%3===0)modify(u,2,1)
 }
 u.hide=clamp(u.hide+Math.floor(random(s)*13)-5,28,95)
 if(scan){u.seen=s.t+2;u.hide=clamp(u.hide-20)}
 // 撤军途中仍可在关外交战，普通出击与隐蔽机动不能绕过提前入关的条件。
 const stayOutside=evacuating&&s.t<115&&H.northeastArmy(u)&&outsidePass(u)
 const roads=stayOutside?c.links.filter(k=>!H.inland(C[k])):c.links
 if(!s.red[u.loc]){
 const defenders=live(s).filter(v=>v.loc===u.loc)
 const detected=visible(s,u)&&defenders.length>0
 // 警务队单独发现敌军时须实际接战，不能自动令对方损兵一成二并撤退。
 const ready=defenders.filter(v=>!L.broken(v))
 if(detected&&ready.some(v=>!W.police(v.i))){
 works.battle(u.loc,9)
 confirmCrossing(u,c)
 const fire=L.firePlan(ready,s.t)
 intel.defense(ready,ready.map(v=>v.n),c,'sweep',loss(u,fire.inflict(Math.ceil(u.n*.12))),fire.weights)
 log(c.name+'守军击退潜伏的'+D.fieldName(u)+'。');retreat(u,u.loc,ready[0])
 }else if(detected||H.rush(s,u)||(!scan&&pursuitTarget(u,[u.loc])!=null)||(!(u.regroupUntil>s.t)&&random(s)<(scan?.08:s.t<35?.16:s.t<52?.22:.29)*Infra.covertRate(s,u.loc)*F.initiative(s,c)*F.effort(s,c)/F.shield(s,c)&&
   (!expel||!wouldPursue(c,live(s))||random(s)>=avoidPursuit))){
 attack(u,u.loc)
 // 敌后袭取孤城后留下地方守备，机动部队趁当周夜色转移，避免重复困在同一据点。
 if(u.n&&surrounded(s,u)&&roads.length){
 // 转移时也遵守西南进攻次序，避免借夜间转移绕过尚未打通的通道。
 const routes=roads.filter(id=>!F.deferWest(s,C[id])&&F.effort(s,C[id])>0)
 u.loc=roadChoice(routes.length?routes:roads)
 u.hide=clamp(u.hide+12)
 }
 }
 else if(!scan&&random(s)<.18*Infra.covertRate(s,u.loc)){s.stock-=2;log(c.zone+'补给线遇袭，军需 −2。')}
 continue
 }
 const target=pursuitTarget(u,roads)
 if(target!=null){
   attack(u,target)
   pursuits.push({who:u.i,place:C[target].name,taken:s.red[target]})
   continue
 }
 // 提前南下时不再等待常规出击抽签。每周至多走两站，遭遇守军只打一仗即停。
 if(H.rush(s,u)){
   for(let leg=0;leg<2;leg++){
     const id=H.pursuit(s,u,F.northSecured(s))
     if(id==null)break
     if(!s.red[id]){
       if(!B.withdrawing(s,C[id]))attack(u,id)
       break
     }
     u.loc=id
   }
   continue
 }
 const advance=H.offensive(s,u,F.sichuanGoal(s))
 // 畅通的后方线路每周行军一站。前方有守军时，按本阶段的出击率和攻防规则作战。
 if(advance!=null&&s.red[advance]){u.loc=advance;continue}
 if(random(s)>phase.red)continue
 const next=roads.filter(k=>!s.red[k]).map(k=>C[k])
 if(advance!=null){
 if(!commitOffensive(C[advance]))continue
 attack(u,advance)
 }else if(next.length){
 const options=frontOptions(next)
 if(!options.length)continue
 let goal=selectFront(options)
 if(!commitOffensive(goal)){
 const other=options.filter(c=>c!==goal&&!F.jiangnan(c)&&F.effort(s,c)===1&&!B.withdrawing(s,c))
 if(!other.length)continue
 goal=selectFront(other)
 }
 const id=goal.id
 if(order(s,C[id].zone)!=='scan'&&u.hide>=60&&random(s)<(expel ? .10 : .31)*Infra.covertRate(s,id)){
 u.loc=id;u.hide=clamp(u.hide+10)
 }else attack(u,id)
 }else{
 const front=C.filter(x=>!s.red[x.id]&&x.zone!=='台湾'&&!F.deferWest(s,x)&&(!stayOutside||!H.inland(x))).sort((a,b)=>dist(a,c)-dist(b,c))[0]
 if(front&&roads.length)u.loc=H.approach(s,u.loc,roads,front)
 }
 if(u.n)u.n=Math.min(u.base*2,u.n+2)
 }
 // 只有与敌方相邻的据点会受压。战役可同时发生，但同一周不反复检定同一城。
 const tested=new Set(),sieges={}
 function pressure(rate,drive){
 for(let k=rate;k>0;k--){
 if(random(s)>=k)continue
 const front=frontOptions(C.filter(c=>!s.red[c.id]&&!tested.has(c.id)&&c.links.some(i=>s.red[i])))
 if(!front.length)break
 const c=drive?F.priority(s,drive,front):selectFront(front,true)
 if(!c)continue
 tested.add(c.id)
 if(!commitOffensive(c))continue
 const def=live(s).filter(u=>u.loc===c.id),specialty=support(c.zone),mode=order(s,c.zone)
 works.battle(c.id,(drive?10:4)+(def.length?4:0))
 const resistance=fortification(def,mode).pressure
 const cover=({hold:.55,scan:.65,trust:.72,pull:1.1})[specialty]||1
 const supply=F.cut(s,c)&&specialty!=='trust'?1.3:1
 const defense=defenseAt(c,def)
 const force=1+defense.value/10
 // 连周遭围攻会削弱守备。一旦解围或攻势中断就清零，仍按每周实有兵力、工事判定。
 const rounds=drive?.siege?s.log[0]?.sieges?.[c.id]||0:0
 const risk=(.64+.48*threat(c)+(drive?.19:0))*supply*cover*resistance/(F.shield(s,c)*force)+rounds*.14
 if(random(s)>=Math.min(.96,risk)){
 if(drive?.siege)sieges[c.id]=rounds+1
 for(const v of def)if(L.broken(v))intel.file(v,c,'defend',scatter(v,c),0,'失散')
 if(defense.cover?.length)coverReport(c,defense.cover)
 else if(drive)log(drive.title+' · '+c.name+'守军守住阵地。')
 continue
 }
 const beforeDefense=def.map(v=>v.n)
 const fire=L.firePlan(def,s.t)
 take(c.id,true)
 intel.defense(def,beforeDefense,c,'rout',0,fire.weights)
 log((drive?drive.title+' · ':'')+c.name+'防线瓦解，守军撤离。')
 }
 }
 for(const d of drives)pressure(d.rate,d)
 for(const d of F.northernOperations(s,advantage))pressure(d.rate,d)
 pressure(phase.pressure)
 // 提前入关且平津实际失守后，其他战线才跟进。仍逐城检查接壤、守备与补给。
 if(s.earlyPass!=null&&(!awaitingCrossing||crossing)&&s.red[N.北平.id]&&s.red[N.天津.id]&&live(s,true).some(u=>H.rush(s,u)))
   pressure(Math.max(0,1.8-phase.pressure))
 // 周末封口。驻城与所有友城断开即被合围；主动潜伏在敌区不反复触发。
 const pockets=live(s).filter(u=>surrounded(s,u))
 const redPockets=live(s,true).filter(u=>!scattered(s,u)&&(surrounded(s,u)||trapped.has(u.i)))
 for(const v of pockets){
 const c=C[v.loc]
 if(!surrounded(s,v))continue
 for(const u of live(s).filter(u=>u.loc===c.id)){
 const lost=loss(u,u.n)
 intel.file(u,c,'wiped',lost,0)
 }
 take(c.id,true)
 log(c.name+'各路均被切断，守军全军覆没。')
 }
 for(const u of redPockets){
 const c=C[u.loc]
 if(!u.n||exits(s,c,true).length||fortress(c))continue
 const reporter=trapped.get(u.i)||live(s).filter(a=>!L.broken(a)&&(region(a)===c.zone||c.links.includes(a.loc))).sort((a,b)=>dist(c,C[a.loc])-dist(c,C[b.loc]))[0]
 const before=u.n
 // 可化整为零留在当地，或穿过包围圈向两至三程内的友城转移。
 const routes=new Set(c.links)
 for(let i=0;i<2;i++)for(const k of [...routes])for(const j of C[k].links)routes.add(j)
 const rear=[...routes].filter(k=>k!==c.id&&s.red[k]&&exits(s,C[k],true).length)
 const left=Math.floor(u.n*(.18+.18*random(s)))
 loss(u,before-left)
 let outcome='全歼属实'
 if(left){
 const moved=rear.length&&random(s)<.5
 if(moved)u.loc=roadChoice(rear)
 u.hide=95;u.seen=0;u.scatterUntil=s.t+4
 u.mor=clamp(u.mor-12);u.eq=clamp(u.eq-15)
 outcome=moved?'残部已转移':'残部化整为零潜伏'
 }
 if(s.red[c.id])take(c.id,false)
 intel.annihilation(reporter,c,u,before,outcome,D.fieldName(u))
 log(c.name+'方面报称全歼'+D.fieldName(u)+'。')
 }
 const supply=F.supply(s)
 if(s.t%4===3)for(const u of live(s)){
 if(s.t>75)modify(u,-2,-1,-1)
 if(C[u.loc].red&&supply.upkeep)modify(u,-supply.upkeep,-supply.upkeep)
 if(F.cut(s,C[u.loc])&&support(region(u))!=='trust')modify(u,-3,-2)
 if(s.stock<10)modify(u,-4,-3)
 if(s.t>118)intel.file(u,C[u.loc],'wear',loss(u,Math.ceil(u.n*.018),false),0)
 }
 s.stock=clamp(s.stock+Math.min(6,1+Math.floor(count(s)/26))-supply.upkeep,0,150)
 const lostNorth=!s.northLost&&(unlocked||F.northSecured(s))
 if(lostNorth)s.northLost=true
 // 新兵先经历完整一周，余下未训人员逐周减半。周末新报到的部队不重复领兵。
 for(const u of s.units)if(u.raw)u.raw=Math.floor(u.raw/2)
 const levies=L.press(s,o,intel.dispatches)
 const arrival=L.mobilize(s,unit)
 if(arrival){
   notices.push(arrival.leader+' · '+arrival.name+'报到')
   log(arrival.text)
 }
 // 只有本周督战并且周末仍在任的主官能带入下一周，连续督战也不叠加。
 for(const u of s.units)if(u.supervised!=null)delete u.supervised
 if(visit){
   if(visit.n&&!visit.red&&visit.leader===o.leader){
     visit.supervised=visit.leader
     notices.push('亲自督战 · '+visit.leader+'下周微操控制度 '+visit.ctrl+'% → '+microControl(visit)+'%')
   }else log(visit.name+'已退出国军现役序列，本次督战未能生效。')
 }
 if(!lines.length&&!intel.dispatches.length&&!levies&&o.act!=='audit')log('各战区无重大交火，按原定计划部署。')
 const summary={t:s.t,title:o.title,act:o.act,z:o.z,board,lines,notices,delta:count(s)-prev,supply:s.stock-before,dispatches:intel.dispatches,evac:s.evac,
   event:wave?.title||special?.[0],upkeep:supply.upkeep}
 const repairs=works.finish()
 if(repairs)summary.facilities=repairs
 if(lostNorth)notices.push('华北防线失守，撤退时可选焦土政策，缺员部队可强征壮丁')
 if(levies)summary.levies=levies
 if(o.uid!=null)summary.uid=o.uid
 if(refused)summary.refusal=officer.leader
 if(ruling)summary.ruling=ruling
 if(appeasement)summary.appeasement=appeasement
 if(alert)summary.alarm=alert.who
 if(crossing)summary.crossing=crossing
 if(pursuits.length)summary.pursuits=pursuits
 if(Object.keys(sieges).length)summary.sieges=sieges
 if(withdrew)summary.withdrawNE=true
 if(s.passPlan){
   const plan=s.passPlan
   if(live(s).some(outsidePass))delete s.passPlan
   else{
     if(plan.vacated===s.t+1)summary.northeastVacated=true
     if(!northeastHeld(s))delete plan.secured
     else if(plan.secured==null){
       plan.secured=s.t+1
       summary.northeastSecured=true
     }else if(s.t+1-plan.secured>=restWeeks){
       // 占领当周不计休整。第四个完整周结束，下一周起才能沿交通线南下。
       s.earlyPass=s.t+1
       delete s.passPlan
     }
   }
 }
 if(arrival)summary.arrival=arrival
 if(defection)summary.defection=defection
 News.record(s,summary)
 // 归档的是当周原报数。复核结果以批注保留，不回写原报。
 const totals=R.totals(summary)
 summary.loss=totals.loss;summary.hit=totals.hit
 s.log.unshift(summary)
 if(o.act==='audit')summary.review=R.audit(s,o,s.t)
 s.t++
 s.holds+=count(s)-5
 // 上周接战用旧署名，新周以新番号呈报。敌方仅通报已经探明的部队。
 const renames=D.sync(s,visible)
 if(renames.length)summary.renames=renames
 const noTroops=!live(s).length
 const lastChance=noTroops&&hadArmy&&relief(s)
 if(s.t>=180||(noTroops&&!lastChance)||count(s)<=5){
 s.end=true;s.finalCities=count(s)-5
 const left=live(s).reduce((a,u)=>a+u.n,0)
 s.finalEvac=Math.round(left*(.04+s.stock*.0006));s.evac+=s.finalEvac
 // 终章保留撤离前最后一张态势图。各城的归属和各部兵力均不由结局改写。
 }else{
 const note=F.note(s)
 if(note)summary.note=note
 }
 summary.undo=undo()
 return summary
}
return {start,restore,retirementDue,decideRetirement,address,archive,forceReport,islandGuard,canRewind:T.canRewind,rewind:T.rewind,date,live,visible,region,fortress,count,barrier,order,risk,riskLabel,supervised,microControl,abandonsNortheast,outsidePass,withdrawalStep,refusesOnFailure,actions,intents,briefing,recommend,courtPolicy,stepRecommended,strategy,step,validate,direct,cost,micro,troops,auditOrder,relief,surrounded,scattered,warning,executionChance,executionOrder,staffFace,northLost,conscripts,conscriptNote}
})(typeof module!='undefined'?require('./world'):World)
if(typeof module!='undefined')module.exports=Game

