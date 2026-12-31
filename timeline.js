// 控城走势只读已经确认的城市易手。双方实际兵力仅在终局解密。
// 周数为完成的回合数，0 表示开局。最后的剧情清盘不写进曲线。
const Timeline = ((W)=>{
 const R=typeof module!=='undefined'?require('./reports'):Reports
 const D=typeof module!=='undefined'?require('./designations'):Designations
 const Infra=typeof module!=='undefined'?require('./facilities'):Facilities
 const mainland=W.cities.filter(c=>c.zone!=='台湾')
 const start=mainland.filter(c=>!c.red).length
 // 回看图只含已知情况。回档另存当周改变过的字段的原值，既不嵌套旧战报，
 // 也无需根据估算兵力或新版战斗规则重演。[] 表示周初没有这个字段，[v] 表示原值 v。
 function stateOnly({log,...state}){return state}
 function difference(before,after){
   if(before===after)return
   if(!before||!after||typeof before!=='object'||typeof after!=='object'||
     Array.isArray(before)!==Array.isArray(after))return [before]
   const patch={}
   if(Array.isArray(before)){
     // 新报到的部队直接截去。旧的数组元素只保存有变化的下标。
     if(before.length!==after.length)patch.length=[before.length]
     for(let i=0;i<before.length;i++){
       if(before[i]===after[i])continue
       const d=difference(before[i],after[i])
       if(d)patch[i]=d
     }
   }else{
     for(const k of Object.keys(before)){
       const d=difference(before[k],after[k])
       if(d)patch[k]=d
     }
     for(const k of Object.keys(after))if(!Object.hasOwn(before,k))patch[k]=[]
   }
   if(Object.keys(patch).length)return patch
 }
 function checkpoint(s){
   const before=structuredClone(stateOnly(s))
   return ()=>difference(before,stateOnly(s))
 }
 function applyUndo(state,patch){
   for(const [k,d] of Object.entries(patch)){
     if(k==='__proto__'||k==='constructor'||k==='prototype')throw Error('回档记录无效')
     if(!Array.isArray(d))applyUndo(state[k],d)
     else if(d.length)state[k]=d[0]
     else delete state[k]
   }
 }
 // 只允许沿连续的周报回退。较早的旧档仍可查看地图，续玩后从接手周开始可回档。
 function earliest(s){
   let t=s.t
   for(const a of s.log){
     if(a.t!==t-1||a.undo?.t?.[0]!==a.t)break
     t--
   }
   return t
 }
 function canRewind(s,t){
   return Number.isInteger(t)&&t>=0&&t<s.t&&t>=earliest(s)
 }
 function rewind(s,t){
   if(!canRewind(s,t))return null
   // 对副本操作，保留原进度供备份。t 是已经完成的周数，即第 t+1 周下令前。
   const copy=structuredClone(s)
   for(const a of copy.log.splice(0,s.t-t))applyUndo(copy,a.undo)
   // 核查会在较早的来电上加批注。未来才核实的来电必须恢复为待核。
   for(const a of copy.log)for(const r of a.dispatches||[]){
     if(r.checked!=null&&r.checked>=t)delete r.checked
   }
   return copy
 }
 // 每封周报附签发军令前的地图。只记录当时看得见的数，核查来电不会改写旧图。
 function snapshot(s,visible){
   const army=s.units.filter(u=>visible(s,u)).map(u=>
     [u.i,u.loc,+u.red,R.mapStrength(u),u.mor,u.eq,u.red?u.hide:u.ctrl,u.name,...(u.face==null?[]:[u.leader,u.face])])
   return {flags:s.red.map(Number).join(''),stock:s.stock,army,...Infra.snapshot(s),...(s.levied?{levied:{...s.levied}}:{})}
 }
 function unpack(t,board){
   const units=board.army.map(([i,loc,side,n,mor,eq,stat,name,leader,face])=>({
     i,loc,red:!!side,n,base:n,mor,eq,hide:side?stat:0,ctrl:side?null:stat,
     name,leader:leader||W.roster[i][1],face,seen:t+1
   }))
   return {t,red:Array.from(board.flags,v=>v==='1'),stock:board.stock,units,levied:board.levied,...Infra.unpack(t,board)}
 }
 const city=name=>W.byName[name==='大连'?'葫芦岛':name]
 function applyNotices(red,a){
   for(const line of a.notices||[]){
     const m=line.match(/^(失守|收复) · (.+)$/)
     const c=m&&city(m[2])
     if(c)red[c.id]=m[1]==='失守'
   }
 }
 // 没有附图的旧周报只能推算国军。用原电的损失、最后一次报到的地点和明示的调动，
 // 不从终局的敌军位置倒推，也不把战后解密的损失补回当周。
 function advanceLegacy(state,a){
   applyNotices(state.red,a)
   state.stock+=a.supply||0
   for(const u of state.units){
     let withdrew
     for(const line of a.lines||[]){
       if(line.startsWith(u.leader+'在')){
         const m=line.match(/在(.+?)(?:改编保安团|接收新兵).*新编 (\d+) 千人/)
         if(m){u.loc=city(m[1])?.id;u.n=+m[2]}
       }
       if(u.n&&line.startsWith('补训团向')&&line.includes(u.name))u.n=Math.min(u.base,u.n+8)
       if(!line.startsWith(u.name))continue
       const move=line.match(/(?:撤至|退至|抵达|调往|奉令固守)([^，。]+)。$/)
       const sent=line.match(/抽调 (\d+) 千人调往台湾/)
       if(sent)u.n=Math.max(0,u.n-Number(sent[1]))
       else if(move&&line.includes('撤至'))withdrew=city(move[1])?.id
       else if(move)u.loc=city(move[1])?.id
     }
     for(const r of a.dispatches||[]){
       if(r.who!==u.i)continue
       u.n=Math.max(0,u.n-r.loss)
       if(['capture','defend','sweep','wear'].includes(r.kind))u.loc=city(r.place)?.id
       if(r.kind==='rout')u.loc=withdrew
       if(r.kind==='wiped'||r.destroyed)u.n=0
     }
     if(a.notices?.includes(u.name+'全军覆没')||a.notices?.includes(u.leader+'率部投共'))u.n=0
     if(state.red[u.loc])u.loc=null
     u.name=D.at(u.i,a.t+1)
   }
 }
 function archive(s,opening,visible){
   const boards=new Map(s.log.map(a=>[a.t,a.board]))
   const oldEnd=s.end&&s.finalEvac>0&&!s.log[0]?.board&&!s.units.some(u=>!u.red&&u.n)
   const legacy=new Map()
   if(!boards.get(0)&&s.t){
     boards.set(0,snapshot(opening,visible))
     opening.units=opening.units.filter(u=>!u.red)
     for(let i=s.log.length-1;i>=0;i--){
       const a=s.log[i],t=a.t+1
       if(boards.get(t)||t===s.t&&!oldEnd)break
       advanceLegacy(opening,a)
       const units=opening.units.filter(u=>u.n&&u.loc!=null).map(({i,name,leader,n,loc})=>({i,name,leader,n,base:n,loc,red:false}))
       legacy.set(t,{t,red:opening.red.slice(),stock:opening.stock,units,estimated:true,...Infra.unpack(t)})
     }
   }
   return t=>{
     if(t===s.t&&!oldEnd)return s
     const board=boards.get(t)
     return board?unpack(t,board):legacy.get(t)
   }
 }
 // 战报结算时点等于下一周下令前。原报只取当时可见的名册，终局才从回档记录
 // 还原同一周的实有兵力。旧档缺少回档记录时不拿今天的兵力倒推。
 function forceReport(s,a,read,visible){
   const t=a.t+1,frame=read(t),start=read(a.t)
   const exact=s.end&&(t===s.t?(frame===s?s:null):rewind(s,t))
   const active=v=>(v?.units||[]).filter(u=>u.n&&(!u.red||visible(v,u)))
   // 缺图但保留了回档数据时，直接按当时的侦察和瞒报记录还原名册。
   const source=exact&&(!frame||frame.estimated)?exact:frame
   const book=new Map(active(source).map(u=>[u.i,u]))
   const before=new Map(active(start).filter(u=>!u.red).map(u=>[u.i,u]))
   const involved=new Set([a.uid,a.ruling?.who,a.arrival?.who,a.defection?.who,a.crossing?.who,
     ...(a.dispatches||[]).map(r=>r.who),...(a.levies?.rows||[]).map(r=>r.who)])
   const own=[],enemy=[],left=[],byId=new Map()
   const lines=a.notices||[]
   // 不把原始棋子、瞒报空额或不可见敌军传给界面。
   for(const u of exact?exact.units.filter(u=>u.n):book.values()){
     const {i,loc,red,name,leader,face,mor,eq}=u,b=book.get(i)
     const row={i,loc,red,name,leader,face,mor,eq,stat:red?u.hide:u.ctrl,
       ledger:b?R.mapStrength(b):null,involved:involved.has(i)}
     if(exact)row.actual=u.n
     if(red){
       enemy.push(row)
       continue
     }
     if(loc!=null&&source&&!source.estimated)row.roads=W.cities[loc].links.filter(k=>!source.red[k]).length
     if(a.arrival?.who===i)row.note='新到'
     else if(lines.includes(name+'重建')||u.rebuilt)row.note='已重建'
     else if((a.dispatches||[]).some(r=>r.who===i&&r.kind==='rout'))row.note='退守'
     else if(before.has(i)&&before.get(i).loc!==loc)row.note='移驻'
     const disorder=a.dispatches?.find(r=>r.who===i&&r.disorder)?.disorder
     if(disorder)row.note=disorder==='失散'?'守住，官兵失散':disorder
     const levy=a.levies?.rows.find(r=>r.who===i)
     if(levy)row.note=[row.note,(levy.priority||'征补')+' +'+levy.n/10+'万'].filter(Boolean).join(' · ')
     if(lines.some(l=>l.startsWith('亲自督战 · '+leader+'下周')))row.visit=Math.min(100,u.ctrl+10)
     own.push(row)
     byId.set(i,row)
   }
   // 退出序列只依照该周已通报的事实。易帜后不再向旧部的发报栏提供新驻地。
   const fallen=new Map(R.fallen(a,frame).map(d=>[d.who,d]))
   for(const i of new Set([...before.keys(),...involved])){
     if(i==null||W.pla(i)||byId.has(i))continue
     const fall=fallen.get(i)
     const u=fall||before.get(i)||a.dispatches?.find(r=>r.who===i)
     const replacement=a.ruling?.ok&&a.ruling.who===i?a.ruling:null
     const name=u?.name||u?.sender||D.at(i,a.t),leader=replacement?.next||u?.leader||W.roster[i][1]
     let exit
     if(a.defection?.who===i)exit=a.defection.peace?'和平改编':'自发投共'
     else if(lines.includes(leader+'率部投共'))exit='已投共'
     else if(fall||lines.includes(name+'全军覆没'))exit='全军覆没'
     else if(a.lines?.some(l=>l.startsWith(name+'抽调 ')&&l.includes('调往台湾')))exit='全数转运台湾'
     if(!exit&&!involved.has(i))continue
     const row={i,name,leader,face:replacement?.nextFace??u?.face,exit:exit||'当周状态未记录'}
     if(fall&&exit==='全军覆没')row.fate=fall.fate
     left.push(row)
     byId.set(i,row)
   }
   const priority=(x,y)=>Number(y.involved)-Number(x.involved)
   return {t,own:own.sort(priority),enemy:enemy.sort(priority),left,byId,fallen:[...fallen.values()],exact:!!exact,estimated:!!source?.estimated}
 }
 function series(s){
   const values=[start]
   for(let i=s.log.length-1;i>=0;i--)values.push(values.at(-1)+s.log[i].delta)
   return values
 }
 // 兵力以千人为单位。只在副本上逆推一次，按当周阵营计算，含隐蔽和失散中的残部。
 // 老版本可能在终局清空国军，或只留下带迷雾的地图，不能把估计数当作实数补进曲线。
 function strengthSeries(s){
   if(!s.end)return []
   if(s.finalEvac>0&&!s.log[0]?.board&&!s.units.some(u=>!u.red&&u.n))return []
   const units=structuredClone(s.units),first=earliest(s),points=[]
   for(let t=s.t;t>=first;t--){
     let blue=0,red=0
     for(const u of units)if(u.n>0){
       if(u.red)red+=u.n
       else blue+=u.n
     }
     points.push({t,blue,red})
     if(t===first)break
     const patch=s.log[s.t-t].undo.units
     if(patch)applyUndo(units,structuredClone(patch))
   }
   return points.reverse()
 }
 function assess(s){
   const v=series(s),end=v.length-1
   const peak=Math.max(...v.slice(0,53)), late=Math.min(170,end)
   const advance=end>=52 && peak>=start+5 && v[52]>start
   const shrink=end>=115 && v[52]-v[115]>=10 && v[115]<start
   const collapse=end>=131 && v[115]>0 && v[late]<=v[115]/2 &&
     (v[115]-v[late])*63 >= 2*Math.max(0,v[52]-v[115])*(late-115)
   const trend=advance&&shrink&&collapse
   const owned=new Set(mainland.filter(c=>!c.red).map(c=>c.name))
   const checkpoints={}
   let yanan=false
   for(let i=s.log.length-1;i>=0;i--){
     const a=s.log[i],t=a.t+1
     for(const msg of a.notices){
       if(msg.startsWith('失守 · '))owned.delete(msg.slice(5))
       if(msg.startsWith('收复 · '))owned.add(msg.slice(5))
     }
     if(t>=38&&t<=46&&owned.has('延安'))yanan=true
     if([115,124,136,145,152].includes(t))checkpoints[t]=new Set(owned)
   }
   const held=(t,name)=>checkpoints[t]?.has(name)
   const shenyang=end>=124&&held(115,'沈阳')&&!held(124,'沈阳')
   const xuzhou=end>=136&&held(115,'徐州')&&!held(136,'徐州')
   const beiping=end>=136&&held(115,'北平')&&!held(136,'北平')
   const nanjing=end>=152&&held(115,'南京')&&held(136,'南京')&&held(145,'南京')&&!held(152,'南京')
   const strict=trend && yanan && shenyang && xuzhou && beiping && nanjing && end>=175
   return {advance,shrink,collapse,trend,yanan,shenyang,xuzhou,beiping,nanjing,strict,peak,end,values:v}
 }
 // 战后按首次易手或首次接战确认的周报定位。入关采用密云战斗后国军获悉的时间。
 const dates=[
   ['延安','1947.03.19','收复'],['石家庄','1947.11.12'],['延安','1948.04.22'],
   ['济南','1948.09.24'],['锦州','1948.10.15'],['长春','1948.10.19'],['沈阳','1948.11.02'],
   ['徐州','1948.12.01'],[null,'1948.12.05','入关'],['北平','1949.01.31'],['南京','1949.04.23'],['太原','1949.04.24'],
   ['西安','1949.05.20'],['广州','1949.10.14'],['重庆','1949.11.30']
 ]
 function milestones(s){
   if(!s.end)return []
   const first=new Map()
   let crossing
   for(let i=s.log.length-1;i>=0;i--){
     if(s.log[i].crossing&&crossing==null)crossing=i
     for(const line of s.log[i].notices||[])if(!first.has(line))first.set(line,i)
   }
   return dates.map(([city,date,change='失守'])=>{
     const report=change==='入关'?crossing:first.get(change+' · '+city)
     return {city,date,change,report,week:report==null?null:s.log[report].t+1}
   })
 }
 return {start,series,strengthSeries,assess,milestones,snapshot,archive,forceReport,applyNotices,checkpoint,earliest,canRewind,rewind}
})(typeof module!=='undefined'?require('./world'):World)
if(typeof module!=='undefined')module.exports=Timeline
