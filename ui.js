(()=>{
const $=q=>document.querySelector(q),G=Game,W=World,C=W.cities,R=Reports,D=Designations,Infra=Facilities
const icons={
 rewind:'M3 11a9 9 0 1 1 2.6 7.4 M3 4v7h7 M12 7v5l3 2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2.2M12 17v.2',
 menu:'M3 5h18M3 12h18M3 19h18',
 gear:'M4 20V4m1 1q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
 city:'M2 21H22 M4 21V10H20V21 M3 10V5H6V7H10V5H14V7H18V5H21V10 M10 21V15H14V21',
 group:'M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4q6 3 0 7m1 3q5 1 4 7',
 box:'M2 7l10-5 10 5v11l-10 5-10-5z M2 7l10 5 10-5M12 12v11M7 4.5l10 5v4',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17',
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 down:'M6 9l6 6 6-6',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19L19 5',plus:'M4 12h16M12 4v16',minus:'M4 12h16',
 home:'M2 8V3h5m10 0h5v5M2 16v5h5m10 0h5v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 orders:'M3 5h18v15H3z M3 6l9 8 9-8',book:'M5 2h15v20H5q-2 0-2-2V4q0-2 2-2M3 19h17M8 7h8M8 11h6',
 pen:'M4 17L18 3l3 3-14 14-5 1z M14 7l3 3 M12 21h10',
 sign:'M3 11l18-8-7 18-3-7-8-3z M11 14L21 3',pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 sword:'M3 3l5 1 11 12-3 3L4 8zM13 21l8-8M18 18l4 4M3 21l7-7M3 14l7 7M14 9l5-5 3-1-1 4-4 5',
 shield:'M12 2l9 4q0 13-9 16Q3 19 3 6zM12 7v9',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2'
}
const icon=(name,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
const times=(k,f)=>Array.from({length:k},(_,i)=>f(i)).join('')
$('#crest').innerHTML=`<g fill="currentColor">${times(12,i=>`<path transform="rotate(${30*i})" d="M-3 -10L0 -21 3 -10Z"/>`)}<circle r="9.5"/>${[1,-1].map(side=>`<g transform="scale(${side} 1)"><path fill="none" stroke="currentColor" stroke-width="1.6" d="M-8 29Q33 22 24-14"/>${times(10,i=>`<path transform="rotate(${-32+i*12})" d="M24 0Q29 0 29-8Q25-5 24 0M24 0Q19-2 20-8Q24-6 24 0"/>`)}</g>`).join('')}</g>`
$('#compass').innerHTML+=times(8,i=>`<g transform="rotate(${45*i}) scale(${i%2?.62:1})"><path d="M0-43L7 0H-7Z" fill="#efe0b3" stroke="currentColor"/><path d="M0-43L7 0H0Z" fill="currentColor"/></g>`)+'<circle r="4" fill="currentColor"/>'
for(const k of ['help','menu','plus','minus','home'])$('[data-a='+k+']').innerHTML=icon(k,22)
const storage='jf1946.v1.'
// 各栏独立导入。保留第 1 栏原有的导入标记，手动保存后不再自动覆盖。
const bundledGames=[null,
 typeof SlotOneGame==='undefined'?null:SlotOneGame,
 typeof SlotTwoGame==='undefined'?null:SlotTwoGame,
 typeof SlotThreeGame==='undefined'?null:SlotThreeGame
]
const importKey=k=>storage+'imported.'+bundledGames[k]?.seed
function offerBundle(k){
 try{return !!bundledGames[k]&&!localStorage.getItem(importKey(k))}catch{return false}
}
function installBundle(k,replace=false){
 if(!offerBundle(k))return false
 const slot=storage+k,bundled=bundledGames[k],bundleKey=importKey(k)
 let prior
 try{
   prior=localStorage.getItem(slot)
   if(!replace&&prior!=null)return false
   const data=JSON.stringify(bundled)
   localStorage.setItem(slot,data)
   if(localStorage.getItem(slot)!==data)throw Error()
   localStorage.setItem(bundleKey,'1')
   return true
 }catch{
   if(prior!==undefined)try{
     localStorage.removeItem(bundleKey)
     if(prior==null)localStorage.removeItem(slot)
     else localStorage.setItem(slot,prior)
   }catch{}
   return false
 }
}
// 旧版附带局只有在内容完全相同时才自动更新。核对期间有新的存档写入便放弃替换。
async function offerLatestGame(){
 for(const k of [1,2,3])installBundle(k)
 if(!offerBundle(1))return
 try{
   const prior=localStorage.getItem(storage+'1')
   if(!prior||!globalThis.crypto?.subtle)return
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(prior))
   const hex=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
   if(hex==='4a6e8bfd3a669d19745e6fcfd7773a380e92bd2a520ff734c3759a711a027ab0'&&localStorage.getItem(storage+'1')===prior)installBundle(1,true)
 }catch{}
}
offerLatestGame()
function read(k){try{return G.restore(JSON.parse(localStorage.getItem(storage+k)))}catch{return null}}
function store(k){try{localStorage.setItem(storage+k,JSON.stringify(s));return true}catch{toast('浏览器无法保存，请允许本地存储。');return false}}
// 偏好独立于战局存档。只有新一周、读档或主动勾选时才恢复预选。
let autoJudge=false
try{autoJudge=localStorage.getItem(storage+'autoJudge')==='1'}catch{}
const defaultChoice=()=>autoJudge?'auto':null
let s=read('auto')||G.start(),tab=0,selected=G.live(s)[0]?.i,city=s.units[selected]?.loc??null,choice=defaultChoice(),custom=null,writing='',online=false,layer='战局',timer,revision=0
// 回看只切换地图与页首的数据源。军令、存档和核查始终针对当前进度。
let replay=null,scorchDraft=null
const view=()=>replay?.frame??s
const address=text=>G.address(s,text)
// 台北的旗号是收容登记点，独立于大陆作战序列。切换周次时和地图一同更新。
let mapGuard=null
const map=makeMap($('#map'),view,selectCity,()=>mapGuard)
map.select(city)
const modal=$('#modal'),panel=$('#panel'),pop=$('#popup')
async function checkMode(){
 if(location.protocol!=='http:'||location.hostname!=='127.0.0.1')return
 try{
   const r=await fetch('/api/mode',{signal:AbortSignal.timeout(3500)})
   if(r.status===404)return // 普通静态服务器
   const mode=r.ok&&await r.json()
   online=typeof mode.online==='boolean'?mode.online:null
 }catch{online=null}
}
const modeReady=checkMode()
const pct=v=>Math.round(v)+'%',num=n=>Number((n/10).toFixed(1))+'万'
function toast(m){$('#toast').textContent=m;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,3200)}
const btn=(a,t,d='',cls='',disabled=false)=>`<button data-a="${a}" data-id="${d}" class="${cls}" ${disabled?'disabled':''}>${t}</button>`
// 肖像跟随原始档案号。改编、重建或更换阵营不改变主官的头像。
function portrait(u){
 if(u.reorganizing&&u.leader==='胡琏')return '<img class="portrait huLian" src="assets/hu-lian.png" alt="胡琏肖像">'
 const face=G.staffFace(u)
 if(face!=null)return `<div class="portrait deputy" role="img" aria-label="${u.leader}肖像" style="background-position:${face%6*20}% ${Math.floor(face/6)*100/3}%"></div>`
 if(W.local(u.i)){
   const j=u.i-W.firstLocal
   return `<div class="portrait local" role="img" aria-label="${u.leader}肖像" style="background-position:${j%4*100/3}% ${Math.floor(j/4)*100}%"></div>`
 }
 const pla=W.pla(u.i),late=u.i>=W.firstCorps,cols=late?2:4,rows=late?2:pla?3:4
 const index=late?u.i-W.firstCorps:pla?u.i-16:u.i
 const x=index%cols*100/(cols-1),y=Math.floor(index/cols)*100/(rows-1)
 return `<div class="portrait${pla?' enemy':late?' corps':''}" role="img" aria-label="${u.leader}肖像" style="background-position:${x}% ${y}%"></div>`
}
const filedOfficer=d=>({i:d.who,leader:d.leader||W.roster[d.who][1],face:d.face})
function guardRecord(u){
 const f=W.guardProfile(u)
 return f?`<div class="guardRecord"><b>${u.leader} · ${f.post}</b><small>${f.bio}</small></div>`:''
}
function islandCard(g,t){
 if(!g)return ''
 const body=`${portrait(g)}<span class="islandTitle">
 <b>${g.name}</b><small>司令官 ${g.leader}　控制度 ${g.ctrl}%</small>
 <small>${G.riskLabel(g)}</small></span><span class="islandMen">${num(g.n)}<small>台北登记</small></span>`
 return btn('islandBook',body+icon('right',13),t,'islandCard')
}
function islandBook(t){
 const g=G.islandGuard(s,t)
 if(!g)return
 const at=t??s.t
 const stage=s.end&&at===s.t?(t==null?' · 含最后抢运':' · 最后抢运前'):''
 openDialog('台海守备 · 接收名册',`<small>${G.date(at)}${stage}</small>
 <section class="islandCard islandProfile">
   <button class="islandArt" data-a="islandArt" aria-expanded="false" aria-label="放大胡琏立绘" title="放大胡琏立绘">
     ${portrait(g)}${icon('plus',20)}${icon('minus',20)}
   </button>
   <div class="islandBio">
     <small>${g.name}</small>
     <div><b>${g.leader}</b> 司令官</div>
     <div class="islandFacts"><span>控制度 <b>${g.ctrl}%</b></span><span>台北登记 <b>${num(g.n)}</b></span></div>
     <small>${G.riskLabel(g)}</small>
   </div>
 </section>
 <p>撤台官兵在台北登记，由胡琏统一接收。各部正在清点人员、整补装备，不能调回大陆，不计入前线兵力。</p>
 <h4>番号沿革</h4>${islandHistory(g,false)}
 <h4>历批抵台 · 共 ${num(g.n)} 人</h4>
 ${g.batches.slice().reverse().map(b=>`<div class="islandBatch"><time>${G.date(b.at)}</time><span>${b.source}</span><b>${num(b.n)}</b></div>`).join('')}
 ${t!=null&&at?btn('report','查阅当周战报',s.t-at,'row'):''}`)
}
function islandHistory(g,showPortrait=true){
 return `<section class="service"><div>${showPortrait?portrait(g):icon('shield',17)}<b>${g.leader}部</b><span>台海守备</span></div>
 ${g.changes.map(e=>`<p><time>${G.date(e.from)}</time>${e.name}</p>`).join('')}</section>`
}
function islandWire(g,t){
 if(!g)return ''
 const batch=g.batches.at(-1),changed=g.changes.at(-1).from===t
 const arrival=batch?.at===t?batch.source+'转来官兵 '+num(batch.n)+' 人，已点收。':''
 if(!arrival&&!changed)return ''
 const renamed=changed&&g.changes.length>1?'本部自即日起改称'+g.name+'。':''
 return `<div class="intel-note"><div class="sender">${portrait(g)}<b>台北来电 · ${g.leader}</b></div><p>${renamed}${arrival}${renamed?'本部':g.name}现有 ${num(g.n)} 人，正在重组，暂不可调遣。</p></div>`
}
const bar=(label,value,type='')=>`<div class="bar ${type}"><div>${label}<b>${value}</b></div><i style="--v:${value}%"></i></div>`
const controlText=u=>'控制度 '+u.ctrl+'%'+(G.supervised(u)?'　督战微操 '+G.microControl(u)+'%':'')
const present=c=>s.units.filter(u=>u.loc===c.id&&G.visible(s,u))
const riskTag=c=>G.fortress(c)?'<em class="riskTag">高风险</em>':''
function cityStatus(v,c){
 const n=v.damage?.[c.id]||0,risk=Infra.risk(n),weeks=Infra.sweepWeeks(v,c.id)
 const flood=Infra.flood(v.t,c.id)
 const unknown=v.damageUnknown||v.t===v.damageSince
 return `<div class="cityStatus">
 <div><b>破坏度 ${unknown?'未记录':n+'% · '+Infra.rating(n)}</b>${flood?'<span>≈ 黄泛区</span>':''}</div>
 ${unknown?'<small>旧档未记录当周设施情况。</small>':`<i style="--level:${n}%;--tone:${n>=60?'#e26f4c':n>=30?'#e19a50':'#d9b866'}"></i>
 <small>${risk?'国军机动受阻概率至少 '+risk+'%':n?'设施受损，尚可通行':'本地道路通畅'}${weeks?'　扫荡余 '+weeks+' 周':''}</small>
 ${risk?'<small>解放军倾向绕行，仍可正常通过。</small>':''}`}
 ${v.scorched?.[c.id]!=null?'<small>第 '+(v.scorched[c.id]+1)+' 周已执行焦土政策</small>':''}
 ${v.levied?.[c.id]?'<small>地方强征累计 '+num(v.levied[c.id])+' / '+num(LateWar.quota(c))+'</small>':''}
 </div>`
}
// 旧档沿用原战果。捷报按同一地点和番号对照当周来电。
function reportLine(line,fallen,a){
 line=address(line)
 const victory=line.match(/^(.+?)方面报称全歼([^。，]+)([。，].*)$/)
 if(victory){
   const [,place,enemy,rest]=victory
   const wire=a.dispatches?.find(r=>r.kind==='annihilation'&&r.place===place&&r.enemy===enemy)
   if(wire)return place+'方面报称全歼'+D.enemyLabel(wire,a.t)+rest
 }
 if(line.endsWith('逃跑。')&&fallen.some(d=>d.fate==='投降'&&line.endsWith('失去建制，主官'+d.leader+'逃跑。')))
   return line.replace(/逃跑。$/,'投降。')
 return line.replace(/进攻([\u4e00-\u9fff]+)失败（(?:黑龙江|朝鲜边境)[^）]*）/g,
   (text,name)=>W.byName[name]?'进攻'+name+'失败（'+G.barrier(W.byName[name])+'）':text)
}
function selectCity(c,index){
 const g=mapGuard?.loc===c.id?mapGuard:null
 if(view()!==s){
   pop.hidden=true
   map.select(c.id)
   const v=view(),units=v.units.filter(u=>u.loc===c.id)
   const entries=units.map(u=>`<div class="row">${portrait(u)}<div><b>${u.name}　${u.leader}</b>
     <small>${u.red?'解放军':'国军'} · ${v.estimated||u.red?'估计':'账面'} ${R.strengthLabel(u)}</small>
     ${v.estimated?'':`<small>士气 ${u.mor}　装备 ${u.eq}　${u.red?'隐蔽 '+u.hide:'控制度 '+u.ctrl+'%'}</small>`}</div></div>`).join('')
   openDialog(c.name+' · '+weekLabel(v.t),`<p>${G.date(v.t)}　${c.prov} · ${c.zone}　${v.red[c.id]?'解放军':'国军'}控制</p>
   ${cityStatus(v,c)}<h4>当周已知驻军 · ${units.length+Number(!!g)} 支</h4>
   ${v.estimated?'<small>旧档按国军来电估算，驻地及人数可能有出入。</small>':''}
   ${islandCard(g,v.t)}${entries||(!g?'<p>当时没有可查的驻军记录。</p>':'')}`)
   return
 }
 // 城点、地名进入城情，只有军旗或名册才指定部队。
 city=c.id;selected=g&&index===g.i?undefined:index
 map.select(city);inspector();pop.hidden=true
 if(g&&index===g.i)islandBook(s.t)
}
function pickUnit(id,center=true){
 const u=s.units[id]
 if(!u||!G.visible(s,u))return
 selectCity(C[u.loc],id);map.select(city,center)
}
function inspector(){
 const u=s.units[selected],c=C[city],el=$('#unit')
 el.hidden=city==null
 if(el.hidden)return
 const us=present(c)
 const g=mapGuard?.loc===city?mapGuard:null
 const flag=s.red[city]?'解放军':'国军'
 const unitSelected=u&&G.visible(s,u)
 el.classList.toggle('cityCard',!unitSelected)
 const head=`<small>${btn('city',icon('pin',14)+c.name,c.id,'cityLink')}</small>`
 el.innerHTML=unitSelected?`${portrait(u)}<div class="who"><h3>${u.name}${head}</h3><div>${u.leader}<span>${u.red?'解放军':s.end?'国军':G.microControl(u)>=80?'可微操':G.refusesOnFailure(u)?'可能拒令':'可能投共'}</span>${riskTag(c)}</div></div>
 <div class="stats"><div class="bar"><div>${u.red?'估计兵力':'账面兵力'}</div><strong>${R.strengthLabel(u)}</strong></div>${bar('士气',u.mor,'mor')}${bar('装备',u.eq,'eq')}${u.red?bar('隐蔽',u.hide):bar(G.supervised(u)?'督战':'控制',G.microControl(u))}</div>${btn('unitInfo',icon('right'),u.i,'more')}`:
 `<div class="cityTitle"><b>${c.name}</b>${c.prov} · ${c.zone}<span>${flag}控制</span>${riskTag(c)}</div>
 ${cityStatus(s,c)}
 <div class="garrison"><small>已知驻军 · ${us.length+Number(!!g)} 支</small>${btn('cityInfo','查看城市 '+icon('right',14),city,'more')}</div>
 ${islandCard(g,s.t)}
 ${us.map(v=>btn('inspect',`${v.name} · ${v.leader}<span>${R.strengthLabel(v,true)} ${icon('right',12)}</span>`,v.i,'stationed')).join('')}`
 el.insertAdjacentHTML('beforeend',btn('dismiss',icon('close',13),'','dismiss'))
 el.onclick=e=>{if(!e.target.closest('button'))unitDialog(u,c,us)}
}
function openDialog(title,html,required=false){
 modal.innerHTML=`<div class="dialogHead"><h2>${title}</h2>${required?'':btn('close',icon('close',20))}</div><div class="dialogBody">${html}</div>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function serviceRecord(u){
 const entries=D.history(u)
 if(entries.length<2)return ''
 return `<section class="service"><div>${portrait(u)}<b>${u.leader}部</b><span>${u.name}</span></div>
 ${entries.map(e=>`<p><time>${G.date(e.from)}</time>${e.name}</p>`).join('')}
 ${D.shared(u)?'<small>合编后按所部记录战果与伤亡。</small>':''}</section>`
}
function designationList(red){
 const units=s.units.filter(u=>u.red===red&&(!red||s.end||G.visible(s,u))&&D.history(u).length>1)
 return units.sort((u,v)=>D.history(v).at(-1).from-D.history(u).at(-1).from)
}
function designationBook(red){
 const intro=red?(s.end?'战后档案已解密。':'只列当前已探明的部队。'):'亲拟手令可沿用旧番号或直接写主官姓名。'
 const g=!red&&G.islandGuard(s)
 openDialog((red?'解放军':'国军')+'番号沿革',`<p>${intro}日期按游戏周计算。改编不改变驻地、兵力或原有损失。</p>${g?.changes?.length>1?islandHistory(g):''}${designationList(red).map(serviceRecord).join('')}`)
}
function forceWarning(u){
 return G.refusesOnFailure(u)?'若强令失败，'+u.leader+'会拒绝执行手令，所部仍属国军。':'若强令失败，'+u.leader+'会率部投共。'
}
function unitDialog(u,c,us=present(c)){
 const g=mapGuard?.loc===c.id?mapGuard:null
 const warning=G.warning(s)
 const warrant=u&&!u.red&&!s.end?G.executionOrder(u):null
 const blocked=warrant&&G.validate(s,warrant)
 const court=warrant?`<section class="martial"><div><b>军法令</b> · 成功率 ${G.executionChance(u)}%<small>${blocked||'耗费 4 军需，成功后士气 −50'}</small></div>${btn('sentence',warrant.title,u.i,'',!!blocked)}</section>`:''
 const visitError=warrant&&G.validate(s,G.direct(u,'supervise'))
 const visit=warrant?btn('localOrder','<b>亲自督战</b><small>'+(visitError||'一周 · 下周控制度 +10 个百分点')+'</small>',u.i+'-supervise','visitOrder',!!visitError):''
 const inbox=u&&!u.red?s.log.findIndex(a=>a.dispatches?.some(r=>r.who===u.i&&r.checked==null)):-1
 const local=warrant?['sweep',...(G.northLost(s)?['conscript']:[])].map(act=>{
   const o=G.direct(u,act),err=G.validate(s,o)
   const note=act==='sweep'?'军需 −3 · 破坏度 +12':G.conscriptNote(u)
   return btn('localOrder',G.actions[act][0]+'<small>'+(err||note)+'</small>',u.i+'-'+act,'',!!err)
 }).join(''):''
 const micro=u&&!u.red&&!s.end?`<h4 class="orderHeading">越级指挥</h4>
 ${G.supervised(u)?'<em>督战生效 · 仅本周微操控制度 '+u.ctrl+'% → '+G.microControl(u)+'%</em>':''}
 <p>${G.microControl(u)<80?'控制度不足 80，<em>'+G.riskLabel(u)+'</em>。'+forceWarning(u):'控制度达标，可直接下令。'} 越级手令占用本周决策，每四周一次。</p>
 ${visit}
 <div class="localOrders">${local}</div>
 ${s.t-s.lastMicro<4?'<p>还需等待 '+(4-s.t+s.lastMicro)+' 周。</p>':`<div class="grid">${[c.id,...c.links].map(k=>btn('micro',(k===c.id?'坚守':s.red[k]?'进攻':'调往')+' · '+C[k].name+riskTag(C[k]),u.i+'-'+k)).join('')}</div>`}`:''
 openDialog(c.name+' · '+c.zone,`<p>${c.prov}　${s.red[c.id]?'解放军':'国军'}控制${G.fortress(c)?'<br><em>进攻风险极高。'+G.barrier(c)+'。</em>':''}</p>
 ${cityStatus(s,c)}
 <h4>已知驻军 · ${us.length+Number(!!g)} 支</h4>
 ${islandCard(g,s.t)}
 ${us.map(v=>btn('inspect',portrait(v)+`<div>${v.name}　${v.leader}<br><small>${v.red?'估计':'账面'} ${R.strengthLabel(v)}　士气 ${v.mor}　装备 ${v.eq}　${v.red?'隐蔽 '+v.hide:controlText(v)}</small></div>`,v.i,'row '+(u===v?'active':''))).join('')||(!g?'<p>未发现机动部队，仍可能有敌军潜伏。</p>':'')}
 ${u&&D.history(u).length>1?'<h4>番号沿革</h4>'+serviceRecord(u):''}
 ${u&&warning?.who===u.i?warningCard(warning,true):''}
 ${u?.face!=null?'<small>副职接任 · '+u.leader+'为本局虚构主官</small>':''}
 ${u?.joined!=null?'<small>'+G.date(u.joined)+' 编入战斗序列</small>':''}
 ${guardRecord(u)}
 ${u&&W.local(u.i)?`<small>地方部队 · ${W.police(u.i)?'特务队':'地方守备'}　同等兵力、士气和装备下，战力为正规军的 ${pct(LateWar.combatFactor(u.i)*100)}。${W.police(u.i)?'单独守城时，发现潜伏敌军仍须交战。':'平时留驻守城，城破时更易溃散。'}</small>`:''}
 ${u&&!u.red&&u.raw?'<small>新兵尚在补训，未受训壮丁接战时按三人抵一人计算。</small>':''}
 ${u&&!u.red&&LateWar.broken(u)?'<div class="intel-note">濒临溃散<small>已无力组织有效还击。失守时余部会循友军道路溃退，守住也可能大量失散。可调往后方补充整训。</small></div>':''}
 ${u&&!u.red&&!s.end?`<div class="intel-note">战报评估 · ${R.confidence(u.ctrl)}<small>控制度越低，越可能虚报战果、隐瞒损失。</small>
 ${inbox<0?'<small>暂无待核来电</small>':'<div class="twins">'+btn('report','查看待核来电',inbox)+btn('audit','拟令核查'+u.leader,u.i)+'</div>'}</div>`:''}
 ${court}${micro}<h4>相邻城市</h4>${u&&!u.red?'<p>'+exitText(c)+'。周末无友城可退即全军覆没。</p>':''}<div class="grid">${c.links.map(k=>btn('city',C[k].name+' · '+(s.red[k]?'解放军':'国军')+riskTag(C[k]),k)).join('')||'无陆路连接'}</div>`)
}
function exitText(c){
 const routes=c.links.filter(k=>!s.red[k])
 return routes.length===1?'仅余一条退路，通往'+C[routes[0]].name:routes.length?'可退往 '+routes.length+' 座友城':'已被合围'
}
const atRisk=u=>C[u.loc].links.filter(k=>!s.red[k]).length<=1
const weekLabel=t=>s.end&&t===s.t?'撤离前态势':'第 '+(t+1)+' 周'
const forceTotal=a=>num(a.reduce((sum,u)=>sum+R.strength(u),0))
function headline(){
 const v=view(),a=G.live(v),date=G.date(v.t).split('.')
 $('#time').innerHTML=`<b>${date[0]} <small>年</small> ${date[1]} <small>月</small> ${date[2]} <small>日</small></b><small>${weekLabel(v.t)}　·　${v===s?address('蒋介石'):'战局回看'}</small>`
 $('#resources').innerHTML=[['city','控制城市',G.count(v),' / '+C.length],['group',v.estimated?'图上估算':'账面兵力',forceTotal(a),''],['gear','平均士气',v.estimated?'—':Math.round(a.reduce((sum,u)=>sum+u.mor,0)/(a.length||1)),''],['box','军需',v.stock,'']].map(([ic,t,val,unit])=>`<div>${icon(ic,23)}<div><small>${t}</small><b>${val}<small>${unit}</small></b></div></div>`).join('')
}
function top(){
 headline()
 $('[data-a=region]').innerHTML=icon('map')+'战区总览'+icon('down',14)
 $('[data-a=layers]').innerHTML=icon('layers')+layer+'图'+icon('down',14)
 const urgent=G.live(s).filter(atRisk).length
 const badge=urgent?`<span class="routeBadge" title="${urgent} 支部队至多剩一条退路" aria-label="退路告急 ${urgent} 支">${urgent}</span>`:''
 $('nav').innerHTML=['军情决策','部队名册'+badge,'历周战报'].map((t,i)=>btn('tab',icon(['orders','group','book'][i])+t,i,tab===i?'on':'')).join('')
}
const crossingTitle=d=>d.early?'东北部队提前入关':d.name.startsWith('东')?'东野入关':'四野入关'
const crossingBrief=d=>crossingTitle(d)+' · '+d.place+'接战'
const headlines=a=>[...(a.crossing?[crossingBrief(a.crossing)]:[]),...(a.bulletins||[]).map(d=>d.title)]
const lostOfficers=a=>R.fallen(a).map(d=>d.leader+d.fate)
const priorityReport=a=>a.crossing||a.bulletins?.some(d=>d.urgent)||a.review||a.defection||a.ruling||a.refusal||a.dispatches?.some(r=>r.destroyed)||a.notices.some(n=>n.includes('投共'))
function recap(a){
 if(!a)return ''
 if(a.ruling)return a.ruling.ok?a.ruling.next+'接任'+a.ruling.name:'枪毙'+a.ruling.leader+'未遂'+(a.ruling.revolt?'，所部投共':'')
 if(a.defection)return a.defection.leader+'部 · '+(a.defection.peace?'和平改编':'自发投共')
 if(a.appeasement?.ok)return a.appeasement.leader+'部接受安抚，四周内不自行易帜'
 if(a.review)return '核查完毕 · '+a.review.count+' 封中有 '+a.review.discrepancies+' 封不实'
 if(a.refusal)return a.refusal+'拒绝执行手令'
 if(a.crossing)return crossingBrief(a.crossing)
 const received=mapGuard?.batches.at(-1)
 if(received?.at===a.t+1)return '台北来电 · 胡琏接收 '+num(received.n)+' 人，正在重组'
 if(a.arrival)return a.arrival.place+' · '+a.arrival.leader+'率'+a.arrival.name+'报到'
 const stats=R.totals(a)
 const prefix=stats.pending?stats.pending+' 封待核 · ':''
 const fallen=a.notices.filter(n=>n.endsWith('全军覆没'))
 if(fallen.length)return fallen.join('　')
 const broken=a.dispatches?.find(r=>r.disorder)
 if(broken)return D.sender(broken)+' · '+(broken.disorder==='失散'?'守军失散':broken.disorder)
 if(a.bulletins?.length)return '专报 · '+headlines(a).join('　')
 if(a.renames?.length)return '番号变更 · '+a.renames.map(x=>x.leader+'部改称'+x.to).join('　')
 const claimed=a.dispatches?.find(r=>r.kind==='annihilation'&&r.checked==null)
 if(claimed)return prefix+claimed.place+'报称全歼'+D.enemyLabel(claimed,a.t)
 if(a.notices.length)return prefix+a.notices.join('　')
 if(stats.pending)return prefix+'报歼敌 '+stats.hit+' 千，损失 '+stats.loss+' 千'
 return reportLine(a.lines[0]||a.title,R.fallen(a),a)
}
const attachment=a=>a?.note?`<div class="attachment"><b>${a.note.office}附笺</b>${a.note.body}</div>`:''
function warningCard(w,detail=false){
 const u=s.units[w.who],trust=w.soft==='trust'
 const info=portrait(u)+`<div><b>${w.leader}部 · ${w.leader==='傅作义'?'私下议和':'自发投共风险'} ${w.risk}%</b>
 <small>${w.place} · ${w.name} ${detail?'':icon('right',12)}</small></div>`
 const blocked=w.courtError&&(s.stock<G.actions.execute[2]?'军需不足':w.courtError)
 const calm=`<span>${trust?'拟令安抚':'拟令收缩'} <strong>${w.softChance}%</strong></span>
   <small>${trust?'5 军需 · 成功稳住四周':'军需不足 · 收缩免费'}</small>`
 const court=`<span>军法从事 ${blocked?'':'<strong>'+w.courtChance+'%</strong>'}</span>
   <small>${blocked||'4 军需 · 枪毙'+w.leader+' '+G.executionChance(u)+'%'}</small>`
 return `<div class="unrest">
   ${detail?'<div class="alertOfficer">'+info+'</div>':btn('officerFile',info,w.who,'alertOfficer')}
   <div class="responseLabel">本周阻止易帜概率</div>
   <div class="responses">${btn('appease',calm,w.who)}${btn('discipline',court,w.who,'discipline',!!blocked)}</div>
 </div>`
}
const choiceIndex=b=>choice==='auto'?G.recommend(s,b):choice
function showDecision(b){
 const index=choiceIndex(b)
 const o=choice===3?custom:b?.choices[index]
 for(const button of panel.querySelectorAll('.options button')){
   const active=(choice===3||index<3)&&Number(button.dataset.id)===index
   button.classList.toggle('active',active)
   button.setAttribute('aria-pressed',String(active))
 }
 const w=b?.alert
 const court=w&&o?.act==='execute'&&o.uid===w.who
 for(const button of panel.querySelectorAll('.responses button')){
   const active=!!(w&&(button.dataset.a==='discipline'?court:o?.act===w.soft&&o.z===w.z))
   button.classList.toggle('active',active)
   button.setAttribute('aria-pressed',String(active))
 }
 const status=$('#decisionStatus')
 const prefix=choice==='auto'?'预选 ':autoJudge?'改选 ':''
 const label=court?'军法':choice===3?'手令':index>=3?'密报':'ABC'[index]
 status.textContent=o?prefix+label+' · '+o.title:autoJudge?'请改选或重新呈阅':'每周预选，等您签发'
 status.title=status.textContent
 const commit=$('#panel [data-a=commit]'),automaticCourt=court&&choice==='auto'
 commit.disabled=!o
 commit.classList.toggle('courtSign',!!automaticCourt)
 commit.innerHTML=icon('sign',20)+(automaticCourt?'签发军法令<span>枪毙'+w.leader:'签发军令<span>推进一周 ')+icon('right',14)+'</span>'
}
function setAutoJudge(e){
 autoJudge=e.target.checked
 try{localStorage.setItem(storage+'autoJudge',autoJudge?'1':'0')}catch{}
 if(autoJudge){
   revision++
   choice='auto'
   $('textarea').removeAttribute('aria-invalid')
   $('#feedback').textContent=''
 }else if(choice==='auto')choice=null
 showDecision(G.briefing(s))
}
function brief(){
 const b=G.briefing(s),last=s.log[0],what=recap(last)
 const priority=autoJudge&&last&&priorityReport(last)
 const losses=lostOfficers(last)
 const summary=losses.length?losses.join('、')+'　'+what:priority&&last.bulletins?.some(d=>d.urgent)?headlines(last).join('　'):what
 const alert=b.alert
 const supervised=s.units.find(G.supervised)
 const options=[...b.choices.slice(0,3),...(custom?[custom]:[])]
 const stage=s.t>=140?2:(s.t>=85||b.z==='东北'?1:0)
 panel.innerHTML=`<div class="scene" style="background-position:center ${stage*50}%">
 <div>${btn('timeline',Fronts.phase(s.t).name+icon('right',13),'','stamp')}${b.recovery?'补训处 · 急电':b.z+'战区'+(b.campaign?' · 专电':'')}</div><h1>${b.title}</h1></div>
 <div class="report">
 ${last?btn('report',icon('book',15)+'<span>'+(priority?'要报':'上周')+'　'+summary+'</span>'+(last.levies?'<b>强征 +'+num(last.levies.total)+'</b>':'')+icon('right',14),0,priority?'recap priority':'recap'):''}
 ${alert?warningCard(alert):''}
 ${supervised?btn('visitOrders',`<span><b>亲自督战 · ${supervised.leader}</b><small>仅本周微操控制度 ${supervised.ctrl}% → ${G.microControl(supervised)}%</small></span>下令${icon('right',14)}`,supervised.i,'visitNow'):''}
 <p class="dispatch">${b.body}</p>
 ${attachment(last)}
 <div class="rule">战略部署${G.northLost(s)?`<label class="scorch" title="签发后持续生效。每城限一次，撤退时破坏度 +70，军需最多 +3。"><input id="scorchPolicy" type="checkbox" ${(scorchDraft??s.scorchPolicy)?'checked':''}>败退时执行焦土政策</label>`:''}</div>
 <div class="options">${options.map((o,i)=>btn('choose',`<i>${i===3?icon('pen',17):'ABC'[i]}</i><div><b>${o.title}</b><small>${i===3?o.z+' · ':''}${o.desc}</small></div><span class="price">${G.cost(o)?'−'+G.cost(o)+' '+icon('box',15):o.act==='save'?'+15 '+icon('box',15):'免费'}</span>`,i,G.validate(s,o)?'poor':'')).join('')}</div>
 <div class="rule">或亲拟手令</div>
 <div id="write"><textarea placeholder="如「固守华北」" aria-label="亲拟手令" aria-describedby="feedback"></textarea>${btn('parse',icon('pen',17)+'呈阅')}</div>
 <small id="feedback" aria-live="polite"></small></div>
 <footer>
 <div class="decisionBar"><label><input id="autoJudge" type="checkbox" ${autoJudge?'checked':''}>${address()}全自动判断</label>
 <small id="decisionStatus" aria-live="polite"></small></div>
 ${btn('commit','','','gold',true)}</footer>`
 $('#autoJudge').onchange=setAutoJudge
 const policy=$('#scorchPolicy')
 if(policy)policy.onchange=()=>{
   scorchDraft=policy.checked
   toast(scorchDraft?'签发后持续执行。实际撤退时当地破坏度 +70，军需至多 +3，每城限一次。':'下次签发后停止全军焦土政策。')
 }
 showDecision(b)
 $('textarea').value=writing
 $('textarea').oninput=e=>{
 revision++;writing=e.target.value
 clearDraft()
 }
 $('textarea').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();parse()}}
}
function roster(red=false){
 const a=G.live(s,red).filter(u=>G.visible(s,u))
 const alert=G.warning(s)
 const priority=u=>u.i===alert?.who?2:Number(atRisk(u))
 if(!red)a.sort((u,v)=>priority(v)-priority(u))
 const g=red?null:G.islandGuard(s)
 const changed=designationList(red).length+Number(g?.changes.length>1),shared=a.filter(D.shared)
 const note=s.end?'大陆部队保留撤离前已知的驻地与账面兵力。'+(g&&s.finalEvac?'台海守备另计，已含最后抢运的 '+num(s.finalEvac)+' 人。':''):
   red?'敌军兵力为估计数。清查潜伏可发现隐蔽目标。':'前线账面兵力可能高于实有兵力。点击将领档案可核查战报或越级指挥。'+(g?'胡琏部另册登记，可查历批抵台人数。':'')
 panel.innerHTML=`<div class="list"><div class="twins">${btn('roster','国军',0,red?'':'active')}${btn('roster','已探明解放军',1,red?'active':'')}</div><p>${note}</p>
 ${changed?btn('designations',icon('book',16)+'番号沿革 <small>'+changed+' 部</small>'+icon('right',14),red?1:0,'bookLink'):''}
 ${red?'':guardButton()}
 ${islandCard(g)}
 ${a.map(u=>{
 const group=shared.length>1&&D.shared(u)
 const band=group&&shared[0]===u?`<div class="rule">${u.name} · 合编</div>`:''
 const title=group?u.leader+'部　<small class="former">原'+D.history(u)[0].name+'</small>':u.leader+'　'+u.name+(W.local(u.i)?'　<small class="former">地方守备</small>':'')
 const post=W.guardProfile(u)?.post
 const warning=u.i===alert?.who?'<em>私下接洽 · 自行易帜风险 '+alert.risk+'%</em>':!red&&u.calmUntil>s.t?'<small>安抚中 · 余 '+(u.calmUntil-s.t)+' 周</small>':''
 return band+btn('find',portrait(u)+`<div><b>${title}${u.rebuilt?' · 重建':u.joined===s.t?' · 新到':''}</b>${post?'<small class="postName">'+post+'</small>':''}<small>${C[u.loc].name} · ${R.strengthLabel(u)}　士气 ${u.mor}　装备 ${u.eq}</small><small>${red?'隐蔽值 '+u.hide:controlText(u)+'　'+(G.microControl(u)<80?'强令':'')+G.riskLabel(u)}</small>${warning}${!red&&LateWar.broken(u)?'<em>濒临溃散 · 宜整训</em>':''}${!red&&atRisk(u)?'<em>'+exitText(C[u.loc])+'</em>':''}</div>`,u.i,group?'row grouped':'row')
 }).join('')||(g?'<p>大陆暂无在册部队。</p>':'<p>暂无已知部队。</p>')}
 ${!red?s.units.filter(u=>u.wiped!=null&&!u.red&&!u.n).map(u=>`<div class="posture"><div>${u.name}<small>第 ${u.wiped+1} 周覆没</small></div><em>${u.leader}${R.recordedFate(s,u)}</em></div>`).join(''):''}</div>`
}
function chart(values,t){
 const end=values.length-1
 const x=i=>end?36+i*332/end:36, y=v=>154-v*.86
 const path=values.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ')
 const ticks=Math.min(end,3)
 const labels=Array.from({length:ticks+1},(_,k)=>{
   const i=Math.round(k*end/(ticks||1))
   return [i,G.date(i).slice(2)]
 })
 return `<svg class="trend" viewBox="0 0 402 180" aria-label="大陆控城数，开局 ${values[0]} 城，当前选中 ${values[t]} 城" role="img">
 ${end?'':'<text x="202" y="87" text-anchor="middle">签发军令后逐周记录</text>'}
 ${[0,50,100,150].map(v=>`<path d="M36 ${y(v)}h342" stroke="#bcc8cf35"/><text x="27" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}
 ${labels.map(([i,l])=>`<path d="M${x(i)} 8 V154" stroke="#bcc8cf55" stroke-dasharray="3 4"/><text x="${x(i)}" y="173" text-anchor="middle">${l}</text>`).join('')}
 <path d="${path} V154 H36Z" fill="#d3aa5b1d"/>
 <path d="${path}" fill="none" stroke="#ebc47e" stroke-width="2.4" stroke-linejoin="round"/>
 <path d="M${x(t)} 8V154" stroke="#fce4b4" stroke-dasharray="3 3"/><circle cx="${x(t)}" cy="${y(values[t])}" r="4" fill="#ffdb92" stroke="#5b451e"/>
 </svg>`
}
function chartButton(){
 const v=Timeline.series(s)
 return btn('timeline',`<span>大陆控城走势 ${icon('right',14)}<small>峰值 ${Math.max(...v)}　<span>${s.end?'撤台前':'当前'} ${v.at(-1)}</span></small></span>${chart(v,s.t)}`,'','trendCard')
}
function timeline(){
 const v=Timeline.series(s),supply=Fronts.supply(s),phase=Fronts.phase(s.t)
 const selectedWeek=view().t
 const defense=Math.round(Fronts.garrisonBonus(s.t)*100)
 const active=W.regions.filter(z=>Fronts.support(s,z)).map(z=>{
   const p=s.support[z]
   return `<p>${z} · ${p.title}，余 ${p.until-s.t} 周<br><small>${Fronts.policies[p.act]}</small></p>`
 }).join('')
 const r=s.end?Timeline.assess(s):null
 const status=s.end?`<h4>${r.strict?'大势与五城节点均吻合':r.trend?'大势吻合，进程有别':'战局偏离历史走势'}</h4>
 <p>${[['advance','先攻'],['shrink','收缩'],['collapse','崩溃']].map(([key,l])=>l+(r[key]?' ✓':' ×')).join('　')}</p>
 <p>${['延安','沈阳','徐州','北平','南京'].map((l,i)=>l+(r[['yanan','shenyang','xuzhou','beiping','nanjing'][i]]?' ✓':' ×')).join('　')}</p>
 <small>按控城走势和关键时间窗粗略对照，严格判定还需坚持到 1949 年 11 月。以最后一周战报确认的城池为准。</small>
 ${btn('milestones','对照史实日期 '+icon('right',14),'','bookLink')}`:
 `<h4>${phase.name} · ${Fronts.operations(s).map(d=>d.title).join('、')||'全局'}</h4><p>${phase.hint}</p>
 ${defense?'<p>驻城兵团防御战力 +'+defense+'%。仅剩一条退路时，部队会分兵掩护沿线友城。</p>':''}
 ${s.passPlan?'<p>关外机动部队已撤毕。'+(s.passPlan.secured!=null?'东北全境易手，前哨报敌军正在休整。':'东北尚有 '+C.filter(c=>c.zone==='东北'&&!s.red[c.id]).length+' 处据点在我手中。')+'</p>':s.earlyPass!=null?'<p>东北方面已撤军。'+(s.log.some(a=>a.crossing)?'北线敌军正追击各部，须提防退路被截断。':'关内各站加强警戒，敌军动向尚待前线证实。')+'</p>':Fronts.expel(s.t)?'<p>前线观察 · 敌军多以夺取据点、驱逐守军为主。孤军仍须提防截击。</p>':''}
 ${C.some(c=>!s.red[c.id]&&Fronts.jiangnan(c))?'<p>参谋部研判 · '+(Fronts.northSecured(s)?'平津及华北大部已失，须防敌军大举南下。':'华北战局未定，敌军南下意愿较低。江南守军仍须提防突袭。')+'</p>':''}
 <p>新占 ${supply.advanced} 城，每周额外消耗 ${supply.upkeep} 军需。${supply.broken?'失去枢纽 '+supply.broken+' 处，相关地区补给受阻。':'主要补给枢纽尚在。'}</p>${active}`
 const events=s.log.map((a,i)=>{
   const notice=a.event?btn('report',G.date(a.t).slice(2)+' '+a.event,i):''
   return notice+(a.northeastVacated?btn('report',G.date(a.t+1).slice(2)+' 关外撤空',i):'')+
     (a.crossing?btn('report',G.date(a.t+1).slice(2)+' '+crossingTitle(a.crossing),i):'')
 }).join('')
 openDialog('大陆控城走势',`<div id="weekPlot"></div>
 <input id="weekRange" type="range" min="0" max="${s.t}" value="${selectedWeek}" aria-label="回看周次" ${s.t?'':'disabled'}>
 <div id="weekEntry"></div><div id="plotMap"></div>${status}
 ${newsButton()}<div class="rule">战役电文</div><div class="weekLinks">${events||'暂无来电'}</div>`)
 const inspect=t=>{
  const a=s.log[s.t-t]
  $('#weekPlot').innerHTML=chart(v,t)
  $('#weekEntry').innerHTML=`<b>${G.date(t)}　${v[t]} 城　${t?delta(v[t]-v[t-1]):'开局'}</b>
  ${a?btn('report','第 '+t+' 周战报 '+icon('right',14),s.t-t):''}
  <small>${a?[...headlines(a),...lostOfficers(a),...a.notices].join('　')||a.title:'拖动滑块，回看各周战局。'}</small>`
  $('#plotMap').innerHTML=btn('viewWeek',icon('map',16)+'查看 '+G.date(t)+' 地图',t,'bookLink')
 }
 $('#weekRange').oninput=e=>inspect(+e.target.value)
 inspect(selectedWeek)
}
function replayCard(){
 return `<section class="replay" aria-label="战局回看">
 <div class="replayHead"><h3>${icon('clock',17)}战局回看</h3>
 <div class="mapModes">${['战局','兵力','破坏度'].map(m=>btn('mapLayer',m+'图',m)).join('')}</div></div>
 <div class="scrub"><button data-a="stepWeek" data-id="-1" aria-label="上一周">${icon('right',17)}</button>
 <input id="mapWeek" type="range" min="1" max="${s.t+1}" step="1" value="${s.t+1}" aria-label="地图回看周次" ${s.t?'':'disabled'}>
 <button data-a="stepWeek" data-id="1" aria-label="下一周">${icon('right',17)}</button></div>
 <div class="weekMarks">${btn('viewWeek','第一周',0)}<output for="mapWeek" id="mapDate"></output>${btn('latest',s.end?'终章':'当前')}</div>
 <div id="mapSummary"></div><small id="oldMap" hidden>旧档按战报复原城池，军旗只标国军最后可查的驻地与估算兵力。</small>
 <div id="rewindBar"></div>
 </section>`
}
function syncModes(){
 for(const b of document.querySelectorAll('.mapModes button'))b.setAttribute('aria-pressed',String(b.dataset.id===layer))
}
function showWeek(t){
 t=Math.max(0,Math.min(s.t,t))
 const v=replay.read(t)
 if(!v){
   $('#mapWeek').value=view().t+1
   return toast('旧档缺少这周的战报')
 }
 replay.frame=v
 mapGuard=G.islandGuard(s,t)
 const range=$('#mapWeek'),label=weekLabel(t)+' · '+G.date(t)
 range.value=t+1
 range.setAttribute('aria-valuetext',label)
 range.style.setProperty('--pos',(s.t?t*100/s.t:0)+'%')
 $('#mapDate').textContent=label
 $('.scrub button:first-child').disabled=t===0
 $('.scrub button:last-child').disabled=t===s.t
 $('#oldMap').hidden=!(v.estimated||v.damageUnknown||v.damageSince===v.t)
 $('#oldMap').textContent=(v.estimated?'旧档按战报复原城池与国军驻地。':'')+(v.damageUnknown||v.damageSince===v.t?'旧档未记录当周破坏度。':'')
 const i=s.log.findIndex(a=>a.t===t)
 const link=i>=0?btn('mapReport','本周战报'+icon('right',14),i):s.t?btn('mapReport',(s.end?'末周':'上周')+'战报'+icon('right',14),0):''
 $('#mapSummary').innerHTML=`<span>国军 <b>${G.count(v)}</b> 城　${v.estimated?'图上约':'账面 '}<b>${forceTotal(G.live(v))}</b></span>${link}`
 const first=Timeline.earliest(s),allowed=G.canRewind(s,t)
 const hint=allowed?'从'+weekLabel(t)+'开始重新下令':
   !s.t?'推进一周后可回档':first===s.t?(s.end?'这份旧档只有回看记录':'旧档从第 '+(first+1)+' 周起记录回档点'):
   t<first?'旧档最早可回到第 '+(first+1)+' 周':'拖动滑条选择过去的周次'
 $('#rewindBar').innerHTML=`<small>${hint}</small>${btn('rewind',icon('rewind',16)+'快速回档',t,'',!allowed)}`
 $('.history.active')?.classList.remove('active')
 if(i>=0)$(`.history[data-id="${i}"]`)?.classList.add('active')
 $('.trendCard small span').textContent=(t<s.t?'所选':s.end?'撤台前':'当前')+' '+replay.series[t]
 $('.trendCard .trend').outerHTML=chart(replay.series,t)
 const back=$('#replayReturn')
 back.hidden=t===s.t
 if(!back.hidden)back.innerHTML=icon('clock',16)+weekLabel(t)+' · '+(v.estimated?'旧档估算':'周初')+'<span>回到'+(s.end?'终章':'当前')+'</span>'
 $('#unit').hidden=v!==s||city==null
 if(v===s)inspector()
 map.select(v===s?city:null)
 headline()
}
function closeReplay(){
 if(!replay)return
 map.restore(replay.camera)
 layer=replay.layer;map.mode(layer);map.select(city)
 $('#replayReturn').hidden=true
 replay=null
}
function openWeek(t){
 modal.close()
 if(tab!==2){tab=2;revision++;render()}
 showWeek(t)
 panel.scrollTop=0
 if(innerWidth<=790)$('#board').scrollIntoView()
}
const changeText=d=>d.peace?'和平改编':'自发投共'
function newsButton(){
 const count=s.log.reduce((n,a)=>n+headlines(a).length,0)
 return count?btn('newsBook',icon('orders',16)+'战局大事记 <small>'+count+' 封专报</small>'+icon('right',14),'','bookLink'):''
}
function newsBook(){
 let year
 const rows=s.log.map((a,i)=>{
   const titles=headlines(a)
   if(!titles.length)return ''
   const date=G.date(a.t+1),y=date.slice(0,4)
   const divider=year===y?'':'<div class="rule">'+y+' 年</div>'
   year=y
   return divider+btn('report',`<time>${date.slice(5)}</time><span>${titles.join('<br>')}</span>${icon('right',15)}`,i,'newsLink')
 }).join('')
 openDialog('战局大事记',`<small>按收到专报的日期排列。点标题查看当周原报和地图。</small><div class="newsIndex">${rows}</div>`)
}
function guardButton(){
 const n=s.log.filter(a=>W.local(a.arrival?.who)).length
 return n?btn('guardBook',icon('group',16)+'地方主官档案 <small>'+n+' 人</small>'+icon('right',14),'','bookLink'):''
}
function guardBook(){
 // 只查实际收到的报到电，已经覆没或换将的部队也保留原任主官。
 const rows=s.log.map(({arrival:d,t},i)=>{
   if(!d||!W.local(d.who))return ''
   const u=filedOfficer(d)
   return `<article class="guardFile">
     ${portrait(u)}<div>${guardRecord(u)}
     <small>${d.name} · ${d.place} · ${num(d.n)} 人</small>
     ${btn('report',G.date(t+1)+'　报到原电'+icon('right',14),i)}</div></article>`
 }).join('')
 openDialog('地方主官档案',`<p>按本局报到时间登记原任主官。职务取自史料，临时编制、兵力和肖像为游戏演绎。</p>${rows}`)
}
function corpsButton(){
 const count=s.log.filter(a=>a.arrival||a.defection||a.ruling).length
 return count?btn('corpsBook',icon('book',16)+'兵团调入、军法与易帜 <small>'+count+' 周</small>'+icon('right',14),'','bookLink'):''
}
function fateButton(){
 const count=s.log.reduce((n,a)=>n+R.fallen(a).length,0)
 return count?btn('fateBook',icon('group',16)+'覆没部队主官去向 <small>'+count+' 条</small>'+icon('right',14),'','bookLink'):''
}
function fateBook(){
 const entries=s.log.flatMap((a,i)=>R.fallen(a).map(d=>({...d,i,t:a.t+1})))
 const totals=['被击毙','被俘','投降','逃跑'].map(f=>f+' '+entries.filter(d=>d.fate===f).length+' 次').join('　')
 const rows=entries.map(d=>btn('report',portrait(filedOfficer(d))+`<div><b>${d.leader}<em>${d.fate}</em> · ${d.name}</b>
   <small>第 ${d.t} 周　${G.date(d.t)}　${d.place}</small></div>`,d.i,'row fateEntry')).join('')
 openDialog('覆没部队主官去向',`<p>${totals}</p><small>按覆没时的主官逐次登记。点选可查当周原报。</small>${rows}`)
}
function corpsBook(){
 const list=s.log.flatMap((a,i)=>[a.arrival,a.defection,a.ruling].filter(Boolean).map(d=>{
   const type=d===a.ruling?(d.ok?'枪毙 · '+d.next+'接任':'军法令未遂'):a.arrival===d?'报到':changeText(d)
   return btn('report',portrait(filedOfficer(d))+`<div><b>${d.leader}　${d.name}</b>
     <small>${G.date(a.t+1)} · ${d.place} · ${d===a.ruling?'士气 '+d.before+' → '+d.after:num(d.n??d.ledger)}</small>
     <em>${type}</em></div>`,i,'row')
 }))
 openDialog('兵团与军法档案',`<p>按周末结算日列出。易帜兵力取事发前的账面数，点击条目查阅当周战报。</p>${guardButton()}${list.join('')}`)
}
function levyButton(){
 const total=s.log.reduce((n,a)=>n+(a.levies?.total||0),0)
 return total?btn('levyBook',icon('book',16)+'地方强征簿 <small>累计 '+num(total)+'</small>'+icon('right',14),'','bookLink'):''
}
function levyBook(){
 const weeks=s.log.filter(a=>a.levies)
 const total=weeks.reduce((n,a)=>n+a.levies.total,0)
 const list=s.log.map((a,i)=>{
   const d=a.levies
   return d?btn('report',`<div><small>第 ${a.t+1} 周 · ${G.date(a.t+1)}</small><b>${d.title}　${num(d.total)}</b><small>${d.rows.map(r=>r.place).join('、')}</small></div>${icon('right',15)}`,i,'row levyLink'):''
 }).join('')
 openDialog('地方强征簿',`<h3>${weeks.length} 周共强征 ${num(total)} 人</h3><p>仅统计地方自行摊派的壮丁。手令征兵、补训处拨补和整建制报到另计。点各周可查接收部队和士气、装备损耗。</p>${list}`)
}
function levyReport(d,dispatches){
 if(!d)return ''
 const condition=new Map(dispatches.filter(r=>r.disorder).map(r=>[r.who,r.disorder==='失散'?'守军失散':r.disorder]))
 return `<article class="telegram levies">
 <div class="sender"><div><b>地方强征 · ${num(d.total)} 人</b><small>${d.rows.length} 城交丁 · 未占本周军令</small></div><span>${d.title}</span></div>
 ${d.rows.map(r=>`<div class="levyRow"><div>${r.name}　${r.to?r.place+' → '+r.to:r.place}${condition.has(r.who)?' · '+condition.get(r.who):''}
 ${r.priority?`<small><em>${r.priority}</em>${r.loss?'　原报损失 '+num(r.loss):''}</small>`:''}
 <small>士气${r.mor?' −'+r.mor:'不扣减'}　装备${r.eq?' −'+r.eq:'不扣减'}</small></div><b>+${num(r.n)}</b></div>`).join('')}
 <small>到队新兵另计，不冲抵本周损失。未受训时三人抵一人，每周约半数完成补训。</small></article>`
}
function history(){
 replay={frame:s,read:G.archive(s),series:Timeline.series(s),camera:map.view(),layer}
 if(s.end)map.home()
 if(layer==='地形'){layer='战局';map.mode(layer);top()}
 const islandNames=new Map(mapGuard?.changes.map(c=>[c.from,c.name]))
 const rows=s.log.map((a,i)=>{
 const totals=R.totals(a,s.end)
 const status=totals.pending?totals.pending+' 封待核':totals.discrepancies?totals.discrepancies+' 封失实':a.dispatches?.length?'已核实':''
 const labels=[...headlines(a),...lostOfficers(a)]
 if(islandNames.has(a.t+1))labels.push('胡琏部 · '+islandNames.get(a.t+1))
 const tags=labels.map(title=>'<em>'+title+'</em>').join('')+(a.arrival?'<em>'+a.arrival.name+'报到</em>':'')+(a.defection?'<em>'+a.defection.leader+' · '+changeText(a.defection)+'</em>':'')+(a.levies?'<em>强征 '+num(a.levies.total)+'</em>':'')
 return btn('report',`<div><small>${G.date(a.t)}　${a.event||a.z}${a.refusal?' · <em>拒令</em>':''}${a.renames?.length?' · <em>改编</em>':''}${a.note?' · 附笺':''}</small>${a.title}${tags}<small>城池 ${delta(a.delta)}　军需 ${delta(a.supply)}</small></div><span class="fileStatus">${status}${icon('right',15)}</span>`,i,'row history')
 }).join('')
 panel.innerHTML=`<div class="list">${replayCard()}${newsButton()}${corpsButton()}${fateButton()}${levyButton()}${chartButton()}<h3>当前战区部署</h3>${W.regions.map(z=>`<div class="posture">${z}<span>${G.order(s,z)==='keep'?'自行处置':s.orders[z].withdrawNE?'撤向关内 · 至撤毕':G.actions[G.order(s,z)][0]+' · 剩余 '+(s.orders[z].until-s.t)+' 周'}</span></div>`).join('')}
 <h3>往来电文</h3><p>${s.end?'战后档案已解密。展开「军团现状」可对照当周账面兵力和实数，查阅当时未探明的部队。':'将领可能夸大战果、少报损失。打开待核战报可派员核查。'}</p>${rows}</div>`
 $('#mapWeek').oninput=e=>showWeek(+e.target.value-1)
 syncModes();showWeek(s.t)
}
const delta=k=>k>=0?'+'+k:k
const people=n=>(n*1000).toLocaleString('zh-CN')+' 人'
const telegramKinds={capture:'攻克',repelled:'进攻受挫',defend:'守住',rout:'失守',sweep:'搜剿潜伏部队',wear:'行军减员',barrier:'进攻失败',wiped:'退路断绝，全军覆没',annihilation:'报称全歼',intercept:'截击过境部队',contact:'外围接战'}
// 各封来电共用同一份周末名册。同一部队接战数次，残存兵力只取结算后的值。
function forceFigures(u,estimated){
 const known=u.actual!=null
 const book=u.ledger==null?'未探明':u.red?R.strengthLabel({red:true,n:u.ledger}):num(u.ledger)
 const figure=(key,value)=>`<span>${key}<b>${value??'—'}</b></span>`
 const numbers=figure(known?'实有兵力':estimated||u.red?'估计兵力':'账面兵力',known?num(u.actual):book)+
   figure('士气',u.mor)+figure('装备',u.eq)+figure(u.red?'隐蔽值':'控制度',u.stat==null?'—':u.stat+(u.red?'':'%'))
 let note=''
 if(known){
   const gap=u.ledger-u.actual
   note=u.red?(u.ledger==null?'当周未探明':'当周估计 '+book):
     '原账面 '+book+(gap?'　账面'+(gap>0?'多列':'少列')+' '+num(Math.abs(gap)):'　账实相符')
   note=`<small class="reconciled">战后核定 · ${note}</small>`
 }
 return `<div class="forceFigures">${numbers}</div>${note}`
}
function forceState(u,label,estimated){
 if(u.exit)return `<div class="forcePlace"><b>${label}</b><em>${u.exit}${u.fate?' · '+u.fate:''}</em></div>`
 const risk=u.roads===0?'已被合围':u.roads===1?'仅余一条退路':''
 const place=C[u.loc]?.name||'驻地不详'
 const note=[u.note,u.visit!=null?'督战微操 '+u.visit+'%':''].filter(Boolean).join(' · ')
 return `<div class="forcePlace"><b>${label} · ${place}</b>${note?'<span>'+note+'</span>':''}${risk?'<em>'+risk+'</em>':''}</div>
 ${forceFigures(u,estimated)}`
}
function forceSection(a){
 const read=replay?.read||G.archive(s)
 const v=G.forceReport(s,a,read),old=v.t!==s.t
 const now=old?G.forceReport(s,s.log[0],read):v
 const total=(list,key)=>num(list.reduce((n,u)=>n+u[key],0))
 const current=s.end?'撤离前':'现状'
 function compare(i){
   if(!old)return ''
   const u=now.byId.get(i)
   let state
   if(u)state=forceState(u,u.name+' · '+u.leader,now.estimated)
   else{
     const last=s.units[i]
     state=last?.red?'已易帜，退出国军序列':last?.wiped!=null?'第 '+(last.wiped+1)+' 周全军覆没，'+last.leader+R.recordedFate(s,last):
       last&&!last.n?'已退出国军序列':'暂无可查记录'
   }
   return `<details class="compareForce"><summary>${s.end?'查看撤离前状态':'对照现状'} · ${G.date(s.t)}${icon('down',14)}</summary>${state}</details>`
 }
 function inline(i,signature){
   const u=v.byId.get(i)
   if(!u)return ''
   const title=(old?'当周末':current)+(u.name!==signature?' · '+u.name:'')+(!signature?' · '+u.leader:'')
   return `<div class="forceState" data-unit="${i}">${forceState(u,title,v.estimated)}${compare(i)}</div>`
 }
 function card(u){
   return `<div class="forceRow" data-unit="${u.i}">${portrait(u)}<div>
   ${forceState(u,u.name+' · '+u.leader,v.estimated)}${u.red?'':compare(u.i)}</div></div>`
 }
 const heading=v.exact?'实有':v.estimated?'估计':'账面'
 const note=v.exact?'战后解密 · 国军原账面 '+total(v.own,'ledger')+'，实有 '+total(v.own,'actual')+'。':
   (s.end?'旧档缺少该周实数。':'')+(v.estimated?'据旧电估算，未记录的数值以横线表示。':'国军按当时名册统计。解放军只列已探明部队。')
 const roll=`<details class="armyRoll">
 <summary>${icon('group',17)}<b>军团现状</b><span>国军 ${v.own.length} 支 · ${heading} ${total(v.own,v.exact?'actual':'ledger')}</span>${icon('down',16)}</summary>
 <div class="rollBody"><small>${G.date(v.t)} 周末　${note}</small>
 ${v.island?'<div class="rule">台海守备 · 另册统计</div>'+islandCard(v.island,v.t)+'<div class="rule">大陆部队</div>':''}
 ${v.own.map(card).join('')||'<small>大陆无在册国军。</small>'}
 ${v.left.length?'<div class="rule">本周退出或失联</div>'+v.left.map(card).join(''):''}
 ${v.enemy.length?`<details class="enemyRoll"><summary>${v.exact?'解放军':'已探明解放军'} · ${v.enemy.length} 支${v.exact?' · 实有 '+total(v.enemy,'actual'):''}${icon('down',15)}</summary>${v.enemy.map(card).join('')}</details>`:''}
 </div></details>`
 return {inline,roll,island:v.island,fallen:v.fallen}
}
function telegram(r,forces,a,index,postscript){
 const u=r.who==null?null:filedOfficer(r),known=s.end||r.checked!=null
 const again=R.reappearance(s,r,a,G.visible)
 const claim=R.claim(r,a,index,again)
 const enemy=r.kind==='annihilation'?D.enemyLabel(r,a.t):''
 const action=claim&&r.kind==='defend'?'守住阵地':telegramKinds[r.kind]
 const remark=claim?(enemy?'。':'，')+'<span class="claim'+(again?' corrected':'')+'">'+claim+'</span>':''
 const correction=again?`<small class="correction">参谋处批注 · 第 ${again} 周再获该员活动情报。</small>`:''
 const scatter=r.disorder==='失散'
 const outcome=scatter?(r.loss?'阵地尚在，大批官兵失散':'勉强守住，残部无力还击'):r.disorder==='溃退'?'失守，余部溃退':r.disorder
 const body=`<div class="figures"><span>报称歼敌 <b>${people(r.hit)}</b></span><span>${r.destroyed?'清点损失':scatter?'报称失散':'自报损失'} <b>${people(r.loss)}</b></span></div>`
 let status=again?'伤亡待核':'待核',foot='',flag='pending'
 if(known){
 const over=r.hit-r.actual.hit,short=r.actual.loss-r.loss
 const reason=[over?'虚报战果 '+people(over):'',short?'瞒报损失 '+people(short):''].filter(Boolean)
 status=reason.length?'失实':(claim||postscript)?'数字相符':'相符'
 flag=reason.length?'false':'true'
 const when=r.checked==null?'战后核定':'第 '+(r.checked+1)+' 周核定'
 const note=claim&&r.kind==='annihilation'&&!again?'。击毙敌军主官一说未获证实。':''
 foot=`<div class="finding">${when} · ${reason.join('，')||((claim||postscript)?'伤亡数字与原电一致':'与原电一致')}${r.actual.outcome?'。'+r.actual.outcome:''}${note}</div>`
 if(reason.length)foot+=`<div class="figures"><span>实际歼敌 <b>${people(r.actual.hit)}</b></span><span>实际损失 <b>${people(r.actual.loss)}</b></span></div>`
 }else{
 foot=`<div class="request">${u?btn('audit','拟令核查'+(s.units[r.who].leader===u.leader?u.leader:'该部'),r.who):''}${btn('auditZone','核查'+r.z+'全区',r.z)}</div>`
 }
 return `<article class="telegram ${flag}">
 <div class="sender">${u?portrait(u)+`<div><b>${u.leader}</b> · ${D.sender(r)}<small>发报时控制度 ${r.ctrl}%　${R.confidence(r.ctrl)}</small></div>`:'地方守备队'}<span>${status}</span></div>
 <p>${r.z}战区 / ${r.place}　${outcome?'<em>'+outcome+'</em>':action}${enemy}${remark}</p>
 ${postscript?`<blockquote class="fieldNote"><b>附呈</b>${postscript}</blockquote>`:''}
 ${correction}${body}${forces.inline(r.who,D.sender(r))}${foot}</article>`
}
function findings(a){
 const v=a.review
 if(!v)return ''
 const links=v.weeks.map(t=>btn('report','第 '+(t+1)+' 周',s.log.findIndex(row=>row.t===t))).join('')
 return `<div class="intel-note">核查回执 · 共 ${v.count} 封，${v.discrepancies} 封失实
 <p>核减战果 ${people(v.excess)}，补登损失 ${people(v.missed)}。相关部队名册已校正。</p>
 ${links?'<small>查看原电与核定数字</small><div class="weekLinks">'+links+'</div>':''}</div>`
}
function wireDate(t){
 const [year,month,day]=G.date(t).split('.').map(Number)
 const digits='〇一二三四五六七八九'
 const cn=n=>(n<10?'':(n<20?'':digits[Math.floor(n/10)])+'十')+(n%10?digits[n%10]:'')
 return '民国'+cn(year-1911)+'年'+cn(month)+'月'+cn(day)+'日'
}
function bulletin(d,t,postscript){
 return `<article class="warWire"><div><span>${d.office}</span><time>${wireDate(t)}</time></div>
 <h4>${d.title}<span>${d.urgent?'特急':'专报'}</span></h4><p>${Chronicle.body(d)}</p>
 ${postscript?`<blockquote class="fieldNote"><b>战区附电</b>${postscript}</blockquote>`:''}</article>`
}
function worksReport(a){
 const repairs=a.facilities
 if(!repairs)return ''
 const rows=repairs.damaged.map(([id,before,after])=>`<div><span>${C[id].name}</span><b>${before}% → ${after}%</b>${Infra.rating(after)}</div>`).join('')
 return `<details class="worksReport" ${repairs.damaged.some(([,old,n])=>n>=60&&old<60)?'open':''}>
 <summary>工务处 · ${rows?repairs.damaged.length+' 处受损　':''}${repairs.repaired} 处修复中</summary>
 ${rows}<small>停战地区每周修复 2 点，破坏度达到 60% 时国军机动可能受阻。</small>
 ${btn('worksMap',icon('map',14)+'周末破坏度图',a.t+1)}</details>`
}
function crossingTelegram(d){
 if(!d)return ''
 const officer=filedOfficer(d)
 return `<article class="telegram crossing">
 <div class="sender">${portrait(officer)}<div><b>${crossingTitle(d)}</b><small>${d.name} · ${officer.leader}部</small></div><span>急电</span></div>
 <p>${address()}，我军在<em>${d.place}</em>与${officer.leader}部交火，证实该部已入关。${d.early?'敌军接连急进，前线各部请示能否先保退路，以免遭到分割围歼。':''}</p></article>`
}
// 覆没通报只合计该部当周的来电。查阅旧电或重建后仍按当周署名和核查进度显示。
function rollCall(a,d){
 const unit=R.totals({dispatches:a.dispatches.filter(r=>r.who===d.who)},s.end)
 const resumed=d.legacy&&d.fate!=='逃跑'&&s.log.find(b=>b.t>a.t&&b.notices?.includes(D.at(d.who,b.t)+'重建')&&
   b.lines?.some(l=>l.startsWith(d.leader+'在')&&l.includes('新编 ')))
 return `<div class="sender">${portrait(filedOfficer(d))}<div><b>${d.leader}</b> · ${d.place}
   <small class="notice">${d.name}全军覆没<span class="rollTotal">该部本周${unit.pending?'估计损失':'核定损失'} <span>${people(unit.loss)}</span></span></small>
   ${resumed?'<small>旧档按原规则于第 '+(resumed.t+1)+' 周由该主官复任。</small>':''}</div>
   <span>${d.fate}</span></div>
   ${d.excuse?`<p class="excuse"><b>战区呈辩</b>「${d.excuse}」</p>`:''}
   ${d.relief?`<p class="reliefClaim">${d.relief}</p>`:''}`
}
function pursuitTelegram(a){
 if(!a.pursuits?.length)return ''
 // 同一城可先挡住一支追兵，随后又被另一部攻下。按当周已确认的城池变化合并报告。
 const places=new Map()
 for(const d of a.pursuits){
   const held=places.get(d.place)||0
   places.set(d.place,held+Number(!d.taken))
 }
 const lines=Array.from(places,([place,held])=>{
   const lost=a.notices.includes('失守 · '+place)
   if(!held)return place+'守军不敌追兵，阵地失守。'
   return place+'守军击退'+(held>1?held+'次':'首轮')+'追击'+(lost?'，随后阵地失守。':'。')
 })
 return `<div class="intel-note pursuit"><b>前线急报 · 敌军追击</b><p>${lines.join('')}</p></div>`
}
function report(a){
 const result=a.ruling
 const notes=R.phrasing(s.log)
 const totals=R.totals(a,s.end)
 const dispatches=a.dispatches||[]
 const forces=forceSection(a)
 const fallen=forces.fallen
 const covered=new Set(fallen.map(d=>d.name+'全军覆没'))
 const label=totals.pending?'暂计':'核定'
 const numbers=dispatches.length?`<div class="reportSum"><span>${label}歼敌 <b>${people(totals.hit)}</b></span><span>${label}损失 <b>${people(totals.loss)}</b></span></div>`:''
 const pending=totals.pending?`<small>${totals.pending} 封来电待核。核查占用一周，消耗 ${G.actions.audit[2]} 军需。拟令后须签发才生效。</small>`:''
 openDialog('第 '+(a.t+1)+' 周战报',`<small>${G.date(a.t)} — ${G.date(a.t+1)}　${a.event||Fronts.phase(a.t).name}</small><h3>${a.z} · ${a.title}</h3>
 <div class="result">城池 ${delta(a.delta)}　军需 ${delta(a.supply)}${a.evac?'　累计转运 '+num(a.evac):''}</div>
 <div class="weekLinks">${btn('viewWeek',icon('map',14)+'周初地图',a.t)}${btn('viewWeek','周末地图'+icon('right',14),a.t+1)}${G.canRewind(s,a.t)?btn('reportRewind',icon('rewind',14)+'回到本周初',a.t):''}</div>
 ${forces.roll}
 ${islandWire(forces.island,a.t+1)}
 ${crossingTelegram(a.crossing)}
 ${pursuitTelegram(a)}
 ${fallen.length?`<article class="telegram losses"><div class="rule">军务局 · 覆没通报</div>${fallen.map(d=>rollCall(a,d)).join('')}</article>`:''}
 ${result?`<article class="telegram false ruling"><div class="sender">${portrait(filedOfficer(result))}<div><b>${result.leader}</b> · ${result.name}<small>${result.place}　枪毙成功率 ${result.chance}%${result.stayChance!=null?' · 阻止易帜 '+result.stayChance+'%':''}</small></div><span>${result.ok?'已执行':'未遂'}</span></div>
 ${result.ok?`<div class="sender">${portrait({face:result.nextFace,leader:result.next})}<div><b>${result.next}</b> · 副职接任<small>虚构主官　初始控制度 82%</small></div></div>`:''}
 <p>${result.ok?'原主官被枪毙，所部士气大跌。':result.revolt?'原主官率部投共。':'原主官留任，控制度下降 20 点。'}军法令生效时士气 ${result.before} → ${result.after}。</p>${forces.inline(result.who,result.name)}</article>`:''}
 ${a.uid!=null&&!result&&a.uid!==a.defection?.who&&!dispatches.some(d=>d.who===a.uid)?forces.inline(a.uid):''}
 ${[a.defection,a.arrival].filter(Boolean).map(d=>`<article class="telegram ${d===a.arrival?'true':'false'}">
 <div class="sender">${portrait(filedOfficer(d))}<div><b>${d.leader}</b> · ${d.name}<small>${d.z} · ${d.place}　${d===a.arrival?'调入 '+num(d.n):'原账面 '+num(d.ledger)}</small></div>
 <span>${d===a.arrival?'报到':changeText(d)}</span></div>
 ${d===a.arrival?guardRecord(filedOfficer(d)):''}
 <p>${d!==a.arrival?'所部退出国军序列，转入解放军，未计入战斗伤亡。':W.police(d.who)?'特务队临时编成，以警戒为主，缺少野战训练。防守要地宜另派驻军。':W.local(d.who)?'编入地方守备序列。训练不足，装备简陋，城破时损失较重。':'已列入国军名册，下周起可调动。'}</p>${forces.inline(d.who,d.name)}</article>`).join('')}
 ${levyReport(a.levies,dispatches)}
 ${a.upkeep?'<small>军需已扣除前沿守备开支 '+a.upkeep+' 点。</small>':''}
 ${!a.dispatches?'<small>旧版留档　损失 '+num(a.loss||0)+'</small>':''}
 ${(a.bulletins||[]).map(d=>bulletin(d,a.t+1,notes.get(d))).join('')}
 ${findings(a)}
 ${attachment(a)}
 ${a.renames?.length?`<div class="intel-note">番号变更 · ${G.date(a.t+1)} 起${a.renames.map(x=>`<p>${x.red?'侦获':'军令'}　${x.leader}部<br>${x.from} → ${x.to}</p>`).join('')}</div>`:''}
 ${a.notices.filter(l=>!covered.has(l)).map(l=>'<p class="notice">'+l+'</p>').join('')}
 ${a.lines.map(l=>'<p>'+reportLine(l,fallen,a)+'</p>').join('')}
 ${worksReport(a)}
 ${dispatches.length?'<div class="rule">前线来电</div>'+numbers+pending+dispatches.map((r,i)=>telegram(r,forces,a,i,notes.get(r))).join(''):''}
 ${btn('close','阅毕','','gold')}`)
}
function milestones(){
 if(!s.end)return
 const rows=Timeline.milestones(s).map(({city,date,change,report,week})=>{
   const link=week?btn('report',G.date(week),report):''
   if(change==='入关')return `<tr class="crossingDate"><th scope="row">东野入关<small>后称四野</small></th>
     <td>${date}<small>密云接战</small></td><td>${link?link+'<small>'+(s.log[report].crossing.early?'提前入关 · ':'')+s.log[report].crossing.place+'接战</small>':'未确认'}</td></tr>`
   return `<tr><th scope="row">${change==='收复'?'进驻'+city:city+'失守'}</th><td>${date}</td><td>${link||'未发生'}</td></tr>`
 }).join('')
 const col=s.column
 const march=col?.route?.length?`<div class="intel-note"><b>晋冀鲁豫野战军 · 南下行程</b>
   <p>${col.route.join(' → ')}</p><small>史实于 1947.08.27 进入大别山区。${col.arrived?'本局于 '+G.date(col.arrived)+' 当周抵达。':'本局未在行军期内抵达。'}沿途受阻 ${col.delays} 次。</small></div>`:''
 openDialog('史实日期对照',`<p>城池记首次易手，东野入关记国军首次在关内与其交火。点本局的周末日期可查原报。</p>
 <table class="dates"><thead><tr><th>战况</th><th>史实</th><th>本局</th></tr></thead><tbody>${rows}</tbody></table>
 <small>东野主力自 1948.11.23 起向冀东开进。12 月 5 日密云失守，国军据此判断东野已有部队入关。</small>
 ${march}<small>本局按周结算。日期对照不改变战局，也不计入五城判定。</small>`)
}
// 终局才建立曲线。拖动只移动标记和更新读数，绝不改变当前存档或回看地图。
function strengthChart(root){
 const points=Timeline.strengthSeries(s)
 if(!points.length){root.hidden=true;return}
 const first=points[0].t,last=points.at(-1),span=last.t-first
 const peak=Math.max(...points.map(p=>Math.max(p.blue,p.red)))
 const step=[50,100,200,250,500,750,1000].find(v=>v*4>=peak)||Math.ceil(peak/400)*100
 const ticks=Math.max(1,Math.ceil(peak/step)),cols=Math.min(3,span)
 const x=t=>32+286*(t-first)/(span||1),y=n=>146-134*n/(ticks*step)
 const line=key=>points.map(p=>x(p.t).toFixed(2)+','+y(p[key]).toFixed(2)).join(' ')
 const over=!first&&points[0].blue>=points[0].red&&points.find(p=>p.red>p.blue)
 const chart=span?`<svg class="strengthPlot" viewBox="0 0 340 174" role="img" aria-label="国军与解放军实有兵力折线图，单位万人">
   ${times(ticks+1,j=>`<path class="strengthGrid" d="M32 ${y(j*step)}H318"/><text x="25" y="${y(j*step)+4}" text-anchor="end">${j*step/10}</text>`)}
   ${times(cols+1,j=>{
     const t=first+Math.round(j*span/cols)
     return `<path class="strengthGrid" stroke-dasharray="3 5" d="M${x(t)} 12V146"/><text x="${x(t)}" y="167" text-anchor="middle">${t?t+'周':'开局'}</text>`
   })}
   <polyline class="strengthBlue" points="${line('blue')}"/>
   <polyline class="strengthRed" points="${line('red')}"/>
   <g class="strengthCursor">
     <path d="M0 6V151" stroke="#f3d9a1" stroke-dasharray="3 3"/>
     <circle class="strengthBlue" r="4.6"/>
     <path class="strengthRed" d="M0 -5.7L5.7 0 0 5.7 -5.7 0Z"/>
   </g>
 </svg>
 <input id="strengthRange" type="range" min="${first}" max="${last.t}" value="${last.t}" aria-label="按周查看双方实有兵力">`:''
 root.innerHTML=`<div class="strengthTitle"><b id="strengthTitle">国共兵力走势</b><small>实有兵力 · 万人</small></div>
 <div class="strengthLegend"><span class="strengthBlue">国军 <b></b></span><span class="strengthRed">解放军 <b></b></span></div>
 ${chart}
 <div class="strengthRead"><span></span>${btn('report','本周战报'+icon('right',13),0)}</div>
 ${over?`<button type="button" class="strengthJump">第 ${over.t} 周 · 解放军兵力首次超过国军${icon('right',13)}</button>`:''}
 ${first?`<small>${span?'此旧档从第 '+first+' 周末起有实数记录。':'此旧档只保留了终局兵力，无法绘制逐周曲线。'}</small>`:''}`
 const range=root.querySelector('input'),plot=root.querySelector('svg.strengthPlot')
 const read=root.querySelector('.strengthRead'),link=read.querySelector('button')
 const show=t=>{
   const p=points[t-first],label=t?'第 '+t+' 周末':'开局'
   root.querySelector('.strengthLegend .strengthBlue b').textContent=(p.blue/10).toFixed(1)
   root.querySelector('.strengthLegend .strengthRed b').textContent=(p.red/10).toFixed(1)
   read.querySelector('span').textContent=label+'　'+G.date(t)
   link.dataset.a=t?'report':'viewWeek'
   link.dataset.id=t?s.t-t:0
   link.innerHTML=(t?'本周战报':'开局地图')+icon('right',13)
   if(!range)return
   range.value=t
   range.setAttribute('aria-valuetext',label+'，'+G.date(t)+'，国军 '+num(p.blue)+'，解放军 '+num(p.red))
   const cursor=plot.querySelector('.strengthCursor')
   cursor.setAttribute('transform','translate('+x(t)+' 0)')
   cursor.querySelector('circle').setAttribute('cy',y(p.blue))
   cursor.querySelector('.strengthRed').setAttribute('transform','translate(0 '+y(p.red)+')')
 }
 show(last.t)
 if(!range)return
 range.oninput=()=>show(range.valueAsNumber)
 const seek=e=>{
   const box=plot.getBoundingClientRect(),at=(e.clientX-box.left)*340/box.width
   show(first+Math.round(span*Math.max(0,Math.min(1,(at-32)/286))))
 }
 plot.onpointerdown=e=>{
   if(e.button!==0)return
   plot.setPointerCapture(e.pointerId)
   seek(e)
 }
 plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))seek(e)}
 if(over)root.querySelector('.strengthJump').onclick=()=>show(over.t)
}
function finish(){
 const changes=s.log.filter(a=>a.defection),peace=changes.filter(a=>a.defection.peace).length
 const reports=s.log.flatMap(a=>a.dispatches||[])
 const errors=reports.filter(r=>r.hit!==r.actual.hit||r.loss!==r.actual.loss)
 const over=errors.reduce((n,r)=>n+r.hit-r.actual.hit,0),short=errors.reduce((n,r)=>n+r.actual.loss-r.loss,0)
 const claims=reports.filter(r=>r.kind==='annihilation')
 const saved=claims.filter(r=>r.hit>r.actual.hit)
 const pockets=claims.length?`<p>前线 ${claims.length} 次报称全歼，其中 ${saved.length} 次有残部潜伏或转移。</p>`:''
 const relief=s.waves?`<p>动用预备兵员 ${s.waves} 批，重建 ${s.units.filter(u=>u.rebuilt).length} 个番号。</p>`:''
 const last=G.live(s)
 const strength=last.length||!s.finalEvac?`<p>撤离前国军账面 ${forceTotal(last)}，实有 ${num(last.reduce((n,u)=>n+u.n,0))}。各周战报可查双方军团实数。</p>`:''
 const debrief=reports.length?`<div class="intel-note">战后复盘 · ${reports.length} 封来电中有 ${errors.length} 封失实${strength}<p>原报合计虚报战果 ${people(over)}，瞒报损失 ${people(short)}。</p>${pockets}${relief}${btn('tab','查阅解密战报 '+icon('right',15),2)}</div>`:''
 panel.innerHTML=`<div class="scene" style="background-position:center bottom"><div>终章　${G.date(s.t)}</div><h1>战败逃台</h1></div><div class="list"><h2>大陆指挥结束</h2><p>${s.log.some(a=>a.steppedDown)?'蒋总裁，您共指挥了':'您以蒋介石的身份指挥了'} ${s.t} 周。专机已降落台北。${s.finalCities?'撤离前最后一份周报里，还有 '+s.finalCities+' 座大陆据点在手。地图保留了当时的战线。':'大陆据点已全部陷落。'}</p>
 <section id="strengthTrend" aria-labelledby="strengthTitle"></section>
 ${btn('milestones',icon('book',16)+'史实日期对照 '+icon('right',14),'','bookLink')}
 ${newsButton()}
 ${lostOfficers(s.log[0]).length?btn('report','末周覆没 · '+lostOfficers(s.log[0]).join('、'),0,'row'):''}
 ${fateButton()}
 ${levyButton()}
 <h3>共撤往台湾 ${num(s.evac)} 人</h3>${islandCard(G.islandGuard(s))}
 <p>此前转运 ${num(s.evac-s.finalEvac)} 人，最后抢运 ${num(s.finalEvac)} 人。${s.finalEvac?'地图保留最后抢运前的兵力。':''}</p>
 <p>越级手令遭拒 ${s.log.filter(a=>a.refusal).length} 次，强令引发投共 ${s.flips-changes.length} 次。${changes.length?'另有 '+(changes.length-peace)+' 部自发投共、'+peace+' 部接受和平改编。':''}</p>${corpsButton()}<p>大陆累计守城 ${s.holds} 城周</p>${chartButton()}${debrief}${btn('report','最后一周战报',0,'row')}${btn('restart','重新推演','','gold')}</div>`
 strengthChart($('#strengthTrend'))
}
function askRetirement(showReport){
 const note={office:'侍从室密呈',title:'引退文告呈核',urgent:true,
   body:'委员长，辽沈、淮海、平津三大战役已告一段落。各界促和电报纷至。有人请您暂行引退，由李宗仁代行总统职权。文告已拟妥，是否发出，敬候钧裁。'}
 const resume=showReport||(!autoJudge&&priorityReport(s.log[0]))?1:0
 openDialog('是否下野？',`${bulletin(note,s.t)}
   <p>下野后改称「蒋总裁」。无论去留，仍由您签发军令，本次选择不消耗回合。</p>
   <div class="twins">${btn('remain','不下野',resume)}${btn('stepDown','宣布下野',resume,'gold')}</div>`,true)
}
function render(showReport=false){
 closeReplay()
 mapGuard=G.islandGuard(s,s.t)
 top();inspector();map.refresh()
 if(!tab){if(s.end)finish();else brief()}else if(tab===1)roster();else history()
 panel.scrollTop=0
 // 去留由玩家亲自裁决。同周的要报等答复后再打开，避免两个弹窗互相覆盖。
 if(G.retirementDue(s))askRetirement(showReport)
 else if(showReport)report(s.log[0])
}
function showMenu(){
 const slots=[1,2,3].map(k=>{
   const a=read(k)
   // 不同推演可能在同一天结束，来电总数便于分辨终局档。
   let detail=''
   if(a?.end){
     const switched=a.log.filter(r=>r.defection&&!r.defection.peace).length
     const executed=a.log.filter(r=>r.ruling?.ok).length
     detail=`<br><small>${a.t} 周 · ${a.log.reduce((n,r)=>n+(r.dispatches?.length||0),0)} 封来电</small>`
     if(switched||executed)detail+=`<br><small>自发投共 ${switched} 次 · 枪毙 ${executed} 次</small>`
   }
   return `<div class="slot"><div>${k}　${a?G.date(a.t):'空存档'}${detail}</div>${btn('save','保存',k)}${btn('load','读取',k,'',!a)}</div>`
 }).join('')
 const backup=read('beforeRewind')
 const switchBack=backup?btn('backup',icon('rewind',18)+'<div>回档前备份<small>'+saveLabel(backup)+'</small></div><span>切换进度</span>'+icon('right',15),'','row backupLink'):''
 const incoming=[1,2,3].filter(offerBundle).map(k=>btn('bundle','导入随附推演 · 第 '+k+' 栏 '+icon('right',15),k,'row')).join('')
 openDialog('系统菜单',`<p>每周自动保存。本浏览器另有三个手动存档位。</p>${slots}${incoming}${switchBack}<p>手令判定　${online?'OpenRouter 在线 · 仅提交拟写内容':'本地中文规则'}</p>${btn('restart','重新开局','','row')}`)
}
function help(){
 openDialog(address()+'手册',`<h3>一周一令</h3><p>1946 年 6 月 29 日，中原急电送到案头。你扮演${address('蒋介石')}，每周签发一道军令。各战区争用同一批兵员和军需，何处进攻、何处固守，由你决定。</p>
 <p>勾选「${address()}全自动判断」后，每周从战略部署和密报处置中预选一项。点击签发才推进一周。你仍可改选或亲拟手令，下周恢复预选。要报会在军情下方标出，点击即可查阅。取消勾选后恢复手动决策。</p>
 <h4>战略与手令</h4><p>进攻、固守、收缩、整训、清查会在战区持续四周。跨区增援会从附近战区抽调部队，逐周沿己方交通线行军，最多四周，同区新方针会覆盖旧方针。将领自行调兵。其余命令即时执行。军需按控制城市每周恢复，低于 10 会影响士气和装备。</p>
 <p>可手书「华北固守」「整补东北各军」「安抚西南将领」「筹集军需」「维持部署」。每次拟一道军令，限 160 字。参谋部无法确认时不呈签。手令原文不存档。${online?'在线判定会将手令发送至 OpenRouter，须经本地和在线双方确认。':'当前使用本地中文规则。'}</p>
 <p>也可写「重兵进攻延安」「不惜代价固守北平」「抽调精锐增援华北」。这些措辞沿用原有部署规则，不额外调兵、增加战力或消耗军需。</p>
 <p>亲拟「东北撤军」时，各部沿己方交通线逐站撤向关内，直至撤毕或另发战区部署令。点名主官撤退时，本周只调动该部一站。签发前可暂缓，签发后请留意平津来电。</p>
 <h4>战局与战役</h4><p>点击战区旁的红印，可查看阶段、战役支援和逐周控城走势。每控制 5 座开局时的敌城，每周多耗 1 军需。枢纽失守会削弱周边守备。战役专电中匹配的部署可额外获得六周支援，转运则当周生效。支援与常规四周部署分别计时。</p>
 <p>野战部队可能绕过城镇隐蔽行军。固守可拖延通过，清查会暴露敌踪并压制补充。解放军可依靠相邻根据地补训、从战场缴获装备。前锋孤军深入时，城池没丢也可能损兵。</p>
 <h4>番号沿革</h4><p>部队会按战局日期更换番号，名册与将领档案可查沿革。亲拟手令可使用主官姓名、现番号或旧番号，旧战报保留发报时的称呼。合编后的各部共用野战军番号，仍可分地作战。</p>
 <h4>合围与重建</h4><p>部队名册旁的红色数字提示退路告急的部队数。前期国军可分兵掩护最后一条退路，失守时优先撤往还有后路的友城。点击红色印章可查看当前防御加成。</p>
 <p>士气、装备低于 24 时各按现值与 24 的比例折减战力。两项合计只剩一半或更少时，该部濒临溃散，无法有效还击。失守时优先向仍有后路的友城溃退。勉强守住时约有四分之一至近一半官兵失散，计入损失。</p>
 <p>部分兵团会随战局陆续报到，需要防区内仍有通往友城的据点。历周战报可查调入记录。</p>
 <p>后期前线可能自行投共或接受和平改编。密报上方显示不干预的风险，两项处置显示本周阻止易帜的概率。安抚耗费 5 军需，将当周风险减半。接受安抚的部队从本周起四周内不会自行倒戈。军需不足时可免费收缩。</p>
 <p>军法从事针对密报中的主官。即使枪毙未遂，主官也可能留队，因此阻止易帜和枪毙成功的概率不同。重建与密报同周时，自动判断优先重建。处置密报时首选安抚，只有易帜风险达到 ${G.courtPolicy.risk}% 且军法的把握至少高 ${G.courtPolicy.edge} 个百分点，才会预选军法。红色签发按钮写明主官姓名，点击即执行。手动选择仍须复核。</p>
 <p>周末驻城所有相邻陆路均被敌军控制，或城破无路可退，国军就会全军覆没。解放军可能重创后分散潜伏或转移，前线仍报全歼，核查可辨真伪。潜伏中的部队不重复判围。</p>
 <p>国军部队覆没时，军务局通报主官被击毙、被俘、投降或逃跑。主官投降时，所部已失去建制，兵员计入损失。重建时只有逃出的主官可以归队，其余由副职接任。打开历周战报中的「覆没部队主官去向」可逐条回看。</p>
 <p>兵团、军团或编制达五万人的正规部队覆没时，战区会呈文辩解。若归咎于「人海战术」，呈辩会点出敌军指挥官。标有「据推测」时，该员参战的消息尚未证实。</p>
 <p>若沿交通线两格外有友军，被围守军有时会点名指责友军救援不力。双方主官若有旧怨，末电会直斥对方「见死不救」。呈辩和末电都只是各自的一面之词。</p>
 <p>若国军缺员严重，补训处可调拨补充兵或重建番号。全局最多三批，通常间隔十二周，投共或整建制调离的部队不能重建。若失去最后一支机动部队，有条件时仍可紧急动员一次。</p>
 <h4>前线来电与核查</h4><p>控制度越低，主官越可能夸大战果、少报损失。全歼捷报列出敌军主官和当周番号。若日后再发现该主官，原报的击毙消息会加注「（不实）」并注明周次。伤亡数字另行核查，作战按实有人数结算。</p>
 <p>战报里的「军团现状」按周末列出各部驻地、兵力、士气、装备与控制度。旧报可展开「对照现状」，查看该部现在的去向。战后解密时，原账面和实有兵力并列。</p>
 <p>国军整建制覆没时，总部会按番号清点该部本周全部损失。覆没通报列出合计，已包含在周报总数中。核查后可见实数。</p>
 <p>点开周报拟令，或手书「核查华北战报」「核实傅作义的损失」。签发后占用一周并消耗 4 军需，核清该战区或该将领的所有待核来电，校正名册。核查不打断前线部署。战后所有电文解密。</p>
 <h4>地图与情报</h4><p>拖动地图，滚轮缩放。蓝点为国军，红点为解放军。点城点或地名查看城情和全部已知驻军，点军旗查看部队，再点驻地名返回城情。隐蔽值高的部队能潜入己方城市破坏补给。清查可揭示本战区敌军。</p>
 <p>从左上角切换到「兵力图」，军旗下的数字以万人计。国军显示账面数，解放军显示估计数。点选已探明的部队可查看主官肖像。</p>
 <p>打开「历周战报」，拖动滑条或按左右箭头，从第一周回看各周下令前的战局图、兵力图和破坏度图。点城市查当时的驻军，点「当前」回到本周。旧图保留当时已知的情报，回看不推进时间。</p>
 <h4>快速回档</h4><p>拖动战局回看的滑条，点「快速回档」，也可在战报里点「回到本周初」。确认后回到所选周签发军令之前，重新决策。回档前的进度另存一份，可从系统菜单切回。再次回档会替换这份备份，三个手动存档不受影响。旧档从更新后首次下令的那周开始支持回档。</p>
 <h4>设施与通行</h4><p>左上角切换「破坏度图」。激战会损毁当地设施，停战后每周修复 2 点。蓝色水纹标出黄泛区，堤防堵复前破坏度最低为 12%。</p>
 <p>破坏度达到 60% 为重损。国军调防、增援、主动收缩或出击时，按起点和终点中受损较重的一处判定，有 15% 至 45% 的概率无法出发。城破后紧急撤离仍按退路判定。</p>
 <p>解放军有路可选时，破坏度越高，越少取道重损地区。赶赴战役目标时，只有路程相同、沿途国军据点不更多才会改道。重损不会使解放军机动失败，也不扣减其战斗力。</p>
 <p>点驻军档案中的「扫荡驻地」，或拟令「邱清泉扫荡徐州」。耗费 3 军需，破坏度增加 12 点。含本周在内四周，敌军潜入和潜伏袭扰概率降低两成。扫荡不会直接揭示潜伏部队。</p>
 ${G.northLost(s)?'<p>华北失守后，战略部署旁可勾选焦土政策。随军令签发后持续生效。前沿收缩或城破撤退时，每城首次执行增加 70 点破坏度，抢运至多 3 军需。缺员部队还可强征至多六千人。手令强征和地方抓丁均只扣高于 20 的士气，低于 20 不再扣，也不会自动恢复。</p>':''}
 ${s.pressLevel?'<h4>地方强征</h4><p>各县优先补充重损部队，驻地兵源不足时可向相邻友城征调。遭遇重创或溃散的当周最多补回原报损失的一半。未受训壮丁按三人抵一人计算，每周约有一半完成补训。城情可查已征人数，历周战报中的「地方强征簿」可查去向。地方保安部队平时留守驻地，城破时损失较重，覆没后不能重建。</p>':''}
 <p>放大地图后，黄色警示标记表示向该城进攻风险极高。前线将领自行作战或执行战区攻势时会避开这些目标。若亲自点名进攻，签发前仍可暂缓。</p>
 ${s.t>100||s.evac?'<h4>人员转运</h4><p>手书「转运赴台」可将人员从前线调出，交胡琏统一接收。守备部队正在重组，不能调遣，不计入前线兵力。可从国军名册或台北军旗查阅历批抵台人数和番号沿革。</p>':''}
 <h4>越级指挥</h4><p>点击地图下方的将领档案，或手书「邱清泉进攻临沂」。控制度达 80 可直接指挥。低于 80 时，名册标明拒令或投共的风险。阎锡山、马步芳等将领若拒令，部队仍属国军。士气低落会增加强令失败的风险。</p>
 <p>每四周至多一次越级指挥。拒令照常消耗本周决策与军需，部队不执行手令，仍会参加正常防御。</p>
 <h4>亲自督战</h4><p>从将领档案点「亲自督战」，或手书「亲自督战李弥」。耗时一周，不扣军需。下周点军情栏的「下令」，对该主官的微操控制度提高 10 个百分点，最高 100%。达到 80% 即可直接指挥。</p>
 <p>督战不占微操名额。距离下次微操还剩一周时即可出发。加成仅限下一周，不叠加，不影响战报可信度、军法令或自行易帜。</p>
 <h4>军法令</h4><p>将领档案中的军法令按钮会写明现任主官姓名，如「枪毙卢汉」。也可写「处决」加人名或番号。复核确认后占用一周，消耗 4 军需，与越级指挥共用四周间隔。控制度高时成功率较高，士气过低会降低成功率。</p>
 <p>成功后虚构副职接任，控制度改为 82，士气下降 50 点。未遂时士气下降 10 点、控制度下降 20 点。拒令型主官不会因此投共，其他主官未遂后有 40% 概率率部投共。军法结果仅影响本局。</p>
 <p>本作使用简化省区、虚构编制和模拟战局。肖像为艺术演绎。地形数据来自 Natural Earth。</p>`)
}
function clearDraft(){
 custom=choice=null
 $('.options [data-id="3"]')?.remove()
 showDecision()
 $('textarea').removeAttribute('aria-invalid')
 $('#feedback').textContent=''
}
function declineDraft(reason){
 $('textarea').setAttribute('aria-invalid','true')
 const refusal=address(Orders.refusal)
 $('#feedback').textContent=!reason||reason===refusal?refusal:address()+'，您辛苦了。'+reason
 panel.scrollTop=panel.scrollHeight
}
async function parse(){
 const text=writing,stamp=++revision
 const current=()=>stamp===revision&&tab===0&&!s.end
 clearDraft()
 if(text.length>160)return declineDraft('手令请写在 160 字以内。')
 const local=Orders.parse(s,text)
 const problem=local.error||G.validate(s,local.o)
 if(problem)return declineDraft(problem)
 await modeReady
 if(!current())return
 if(online===null)return declineDraft('参谋部暂未接通，请刷新后再试。')
 if(online){
   $('#feedback').textContent='参谋部正在研判…'
   let result
   try{
     // 副职姓名由本局产生，改用该部番号送审，服务端不需要整份存档。
     const order=s.units.reduce((str,u)=>u.face==null?str:str.replaceAll(u.leader,u.name),Orders.normalize(text))
     const r=await fetch('/api/intent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({node:'order',text:order}),signal:AbortSignal.timeout(11500)})
     if(r.ok)result=await r.json()
   }catch{}
   if(!current())return
   if(!result||result.source==='unavailable')return declineDraft('参谋部暂未收到有效回电，这次手令没有呈签。')
   if(result.source!=='online'||Object.keys(result).length!==2||typeof result.id!=='string'||Orders.parse(s,text,result.id).error)return declineDraft()
 }
 // 只允许本地构造的选项进入签发流程。在线响应不参与构造选项内容。
 custom=local.o;choice=3;brief()
 $('#feedback').textContent=(online?'在线':'本地')+'判定 · '+custom.z+'／'+custom.title+'，核对无误后签发。'
 panel.scrollTop=panel.scrollHeight
}
function chosen(){
 const b=G.briefing(s)
 const o=choice===3?custom:b.choices[choiceIndex(b)]
 return o&&scorchDraft!=null?{...o,scorchPolicy:scorchDraft}:o
}
function commit(){
 const o=chosen(),err=G.validate(s,o)
 if(err)return toast(err)
 const u=s.units[o.uid],dest=C[o.target],warn=dest&&G.fortress(dest)
 if(o.act==='execute'){
   // 只有密报上由自动判断预选的军法令可以一键签发。手动点选、输入及改选一律复核。
   const alert=G.warning(s)
   if(autoJudge&&choice==='auto'&&alert?.who===o.uid)return resolve(true)
   const refused=G.refusesOnFailure(u)
   openDialog('复核军法令',`<div class="sender">${portrait(u)}<div><b>${u.leader}</b> · ${u.name}<small>${C[u.loc].name}　控制度 ${u.ctrl}%　士气 ${u.mor}</small></div></div>
   <section class="courtOdds"><b>枪毙成功率 ${G.executionChance(u)}%</b>
    ${alert?.who===u.i?'<p>本周阻止易帜概率 '+alert.courtChance+'%，含未遂后仍留队的情况。</p>':''}
    <p>成功后由虚构副职接任，控制度改为 82%，<em>士气 ${u.mor} → ${Math.max(0,u.mor-50)}</em>。</p>
    <p>未遂时士气下降 10 点，控制度下降 20 点。${refused?u.leader+'将拒令，仍留在国军序列。':'另有 <em>40% 概率率部投共</em>。'}</p>
   </section><small>消耗 4 军需，推进一周。四周内不能再下军法令或越级指挥。</small>
   <div class="twins">${btn('close','暂缓') }${btn('force','确认'+o.title,'','condemn')}</div>`)
   return
 }
 if(o.act==='supervise'){
   openDialog('复核督战行程',`<div class="sender">${portrait(u)}<div><b>亲自督战 · ${u.leader}</b><small>${C[u.loc].name}　${u.name}</small></div></div>
   <p>本周亲赴前线，耗时一周，不耗军需。该部按原部署行动，督战本身不触发强令判定。</p>
   <div class="intel-note">下周微操控制度 +10 个百分点<small>按当前控制度预计 ${u.ctrl}% → ${Math.min(100,u.ctrl+10)}%。仅对${u.leader}生效，过期作废，不叠加。</small></div>
   <p>督战不占四周一次的微操名额。战报、军法令和自行易帜仍按原控制度判定。</p>
   <div class="twins">${btn('close','暂缓')}${btn('force','确认督战','','gold')}</div>`)
   return
 }
 const exposed=G.abandonsNortheast(s,o)
 if(G.micro(o)||warn||exposed){
 const forced=u&&G.microControl(u)<80
 const risk=u&&!warn&&['move','strike'].includes(o.act)?Infra.motionRisk(s,u.loc,o.target):0
 openDialog('复核手令',`<h3>${o.title}</h3>${u||!warn?'<p>'+o.desc+'</p>':''}${warn?'<p><em>参谋部警告，进攻'+dest.name+'风险极高。</em><br>'+G.barrier(dest)+'，请慎重决断。</p>':''}${exposed?'<div class="intel-note"><b>参谋部警告</b><p>东北共军战斗力强悍，装备精良。假如入关，将破坏关内的战略平衡。</p></div>':''}${risk?'<p><em>沿线设施重损，机动失败概率 '+risk+'%。</em>受阻仍消耗本周军令与军需。</p>':''}${forced?'<p>'+forceWarning(u)+'即便服从也会损失士气。</p>':''}<div class="twins">${btn('close','暂缓')}${btn('force',forced?'强行微操':warn?'仍令进攻':'确认签发','','gold')}</div>`);return
 }
 resolve(false)
}
function resolve(force){
 const mobile=autoJudge&&innerWidth<=790
 const atBottom=mobile&&window.scrollY+innerHeight>=document.documentElement.scrollHeight-3
 const a=G.step(s,chosen(),force)
 scorchDraft=null
 modal.close();store('auto');choice=defaultChoice();custom=null;writing='';revision++;tab=0
 if(s.end){city=null;map.focus(W.byName.台北,1.3)}
 else if(selected!=null&&G.visible(s,s.units[selected]))city=s.units[selected].loc
 else selected=undefined
 const showReport=!autoJudge&&(a.crossing||R.fallen(a).length||(!s.end&&(force||priorityReport(a))))
 map.select(city);render(!!showReport)
 if(mobile&&s.end)panel.scrollIntoView({block:'start'})
 else if(atBottom)window.scrollTo(0,document.documentElement.scrollHeight)
}
function respondToWarning(id,court){
 const b=G.briefing(s),alert=b.alert
 if(alert?.who!==id)return
 const index=court?alert.courtIndex:alert.softIndex
 const o=b.choices[index],err=G.validate(s,o)
 if(err)return toast(err)
 modal.close();tab=0;revision++;writing=''
 custom=index>=3?o:null
 choice=custom?3:index
 render()
 $('#feedback').textContent=court?'拟对'+alert.leader+'军法从事，签发前须复核。':'已拟令 · '+alert.z+'战区，签发后推进一周。'
 panel.scrollTop=panel.scrollHeight
 if(innerWidth<=790)$('footer').scrollIntoView({block:'end'})
}
function prepareAudit(zone,who){
 const o=G.auditOrder(s,zone,who)
 const error=G.validate(s,o)
 if(error){
 modal.close()
 return toast(error)
 }
 modal.close()
 writing='';custom=o;choice=3;tab=0;revision++
 render()
 $('#feedback').textContent='已拟令 · 核查本周及以往待核来电。签发后推进一周。'
 panel.scrollTop=panel.scrollHeight
 if(innerWidth<=790)$('footer').scrollIntoView({block:'end'})
}
const saveLabel=game=>(game.end?'终章':'第 '+(game.t+1)+' 周')+' · '+G.date(game.t)
function askRewind(t){
 if(!G.canRewind(s,t))return
 const backup=read('beforeRewind')
 openDialog('快速回档',`<div class="intel-note"><b>回到${weekLabel(t)} · ${G.date(t)}</b><small>回退 ${s.t-t} 周，从周初重新签发军令。</small></div>
 <p>所选周及以后的战报会从当前进度移除。当时尚未核实的来电将恢复为待核。</p>
 <p>当前进度（${saveLabel(s)}）会自动备份，之后可从系统菜单切回。三个手动存档保持不变。</p>
 ${backup?'<em>将替换上一份回档前备份（'+saveLabel(backup)+'）。</em>':''}
 <small id="rewindError" role="alert" hidden></small>
 <div class="twins">${btn('close','取消')}${btn('confirmRewind','确认回档',t,'gold')}</div>`)
}
function askBackup(){
 const backup=read('beforeRewind')
 if(!backup)return
 openDialog('切换回档前备份',`<h3>${saveLabel(backup)}</h3>
 <p>将与当前进度（${saveLabel(s)}）交换。可再从系统菜单切回。</p>
 <small id="rewindError" role="alert" hidden></small>
 <div class="twins">${btn('menu','取消')}${btn('confirmBackup','确认切换','','gold')}</div>`)
}
function switchProgress(t){
 const message=$('#rewindError')
 let next
 try{
   next=t==null?read('beforeRewind'):G.rewind(s,t)
   if(!next)throw Error()
 }catch{
   message.textContent='回档记录不完整，当前进度未变。';message.hidden=false
   return
 }
 // 先写入独立备份，再替换自动档。写入失败时保留原进度和原备份。
 try{
   const key=storage+'beforeRewind',old=localStorage.getItem(key)
   localStorage.setItem(key,JSON.stringify(s))
   try{localStorage.setItem(storage+'auto',JSON.stringify(next))}
   catch(err){
     if(old==null)localStorage.removeItem(key)
     else localStorage.setItem(key,old)
     throw err
   }
 }catch{
   message.textContent='无法写入备份或自动存档，当前进度未变。请检查浏览器存储权限和可用空间。';message.hidden=false
   return
 }
 loadGame(next,true)
 if(innerWidth<=790)panel.scrollIntoView({block:'start'})
 toast((t==null?'已切换至':'已回到')+saveLabel(next)+'，可从系统菜单切回。')
}
function loadGame(game,alreadySaved=false){
 closeReplay()
 scorchDraft=null
 s=game;choice=defaultChoice();custom=null;writing='';revision++;tab=0;modal.close();if(!alreadySaved)store('auto')
 selected=G.live(s)[0]?.i;city=s.units[selected]?.loc??null;map.home();map.select(city);render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b){if(!pop.contains(e.target))pop.hidden=true;return}
 $('#toast').hidden=true
 const {a,id}=b.dataset,k=Number(id)
 const shown=!pop.hidden;pop.hidden=true
 if(a==='region'||a==='layers'){
 if(shown&&pop.dataset.name===a)return
 pop.dataset.name=a;pop.hidden=false
 pop.innerHTML=a==='region'?['全国','主战场',...W.zones].map(z=>btn('focus',z,z)).join(''):['战局','兵力','破坏度','地形'].map(z=>btn('layer',z+'图',z)).join('')
 return
 }
 switch(a){
 case 'stepDown':case 'remain':
   if(G.decideRetirement(s,a==='stepDown')){
     modal.close();modal.replaceChildren()
     store('auto');render(k===1)
   }
   break
 case 'plus':map.zoom(1.3);break
 case 'minus':map.zoom(1/1.3);break
 case 'home':map.home();break
 case 'focus':if(id==='全国')map.all();else if(id==='主战场')map.home();else map.focus(W.byName[{东北:'长春',华北:'北平',华东:'南京',中原:'信阳',西北:'兰州',西南:'成都',华南:'广州',台湾:'台中'}[id]],id==='西北'?.76:1.55);break
 case 'layer':case 'mapLayer':layer=id;map.mode(id);top();syncModes();break
 case 'stepWeek':showWeek(view().t+k);break
 case 'latest':showWeek(s.t);break
 case 'viewWeek':openWeek(k);break
 case 'worksMap':openWeek(k);layer='破坏度';map.mode(layer);top();syncModes();break
 case 'mapReport':report(s.log[k]);break
 case 'rewind':case 'reportRewind':askRewind(k);break
 case 'confirmRewind':switchProgress(k);break
 case 'backup':askBackup();break
 case 'confirmBackup':switchProgress();break
 case 'appease':case 'discipline':respondToWarning(k,a==='discipline');break
 case 'visitOrders':case 'officerFile':
   pickUnit(k);unitDialog(s.units[k],C[city])
   if(a==='visitOrders')modal.querySelector('.orderHeading')?.scrollIntoView({block:'start'})
   break
 case 'sentence':{
 const order=G.executionOrder(s.units[k]),error=G.validate(s,order)
 if(error)return toast(error)
 custom=order;choice=3;tab=0;revision++;modal.close();render();commit();break
 }
 case 'corpsBook':corpsBook();break
 case 'fateBook':fateBook();break
 case 'guardBook':guardBook();break
 case 'islandBook':islandBook(id===''?undefined:k);break
 case 'islandArt':{
   const zoom=b.getAttribute('aria-expanded')!=='true'
   b.setAttribute('aria-expanded',String(zoom))
   b.title=zoom?'缩小胡琏立绘':'放大胡琏立绘'
   b.setAttribute('aria-label',b.title)
   b.scrollIntoView({block:'nearest'})
   break
 }
 case 'levyBook':levyBook();break
 case 'newsBook':newsBook();break
 case 'find':pickUnit(k);if(innerWidth<790)$('#board').scrollIntoView();break
 case 'inspect':pickUnit(k,false);unitDialog(s.units[k],C[city]);break
 case 'dismiss':city=null;selected=undefined;map.select(null);inspector();break
 case 'unitInfo':case 'cityInfo':unitDialog(s.units[selected],C[city]);break
 case 'city':modal.close();selectCity(C[k]);map.select(k,true);break
 case 'tab':tab=k;revision++;render();break
 case 'roster':roster(!!k);break
 case 'designations':designationBook(!!k);break
 case 'milestones':milestones();break
 case 'help':help();break
 case 'menu':showMenu();break
 case 'bundle':
   if(!offerBundle(k))break
   openDialog('导入随附推演',`<p>将第 ${bundledGames[k].t} 周末的推演写入第 ${k} 栏，替换该栏旧档。其他栏位、自动存档和回档前备份均保留。</p><div class="twins">${btn('menu','取消')}${btn('installBundle','替换第 '+k+' 栏',k,'gold')}</div>`)
   break
 case 'installBundle':
   if(!installBundle(k,true))toast('未能导入，请检查浏览器存储空间。')
   showMenu()
   break
 case 'close':modal.close();break
 case 'save':if(read(id))openDialog('覆盖存档','<p>确定覆盖第 '+id+' 个存档？</p>'+btn('overwrite','确认覆盖',id,'gold'));else if(store(id))showMenu();break
 case 'overwrite':if(store(id))showMenu();break
 case 'load':loadGame(read(id));break
 case 'restart':openDialog('重新推演','<p>将替换当前自动存档，手动存档保留。</p>'+btn('new','从 1946 年开始','','gold'));break
 case 'new':loadGame(G.start());break
 case 'report':report(s.log[k]);break
 case 'timeline':timeline();break
 case 'audit':prepareAudit(undefined,k);break
 case 'auditZone':prepareAudit(id);break
 case 'localOrder':{
 const [i,act]=id.split('-'),o=G.direct(s.units[i],act),err=G.validate(s,o)
 if(err)return toast(err)
 custom=o;choice=3;tab=0;revision++;modal.close();render();panel.scrollTop=panel.scrollHeight;commit();break
 }
 case 'micro':{
 const [i,target]=id.split('-').map(Number),u=s.units[i]
 custom=G.direct(u,u.loc===target?'guard':s.red[target]?'strike':'move',target)
 choice=3;tab=0;revision++;modal.close();render();panel.scrollTop=panel.scrollHeight;commit();break
 }
 case 'parse':parse();break
 case 'choose':{
 const b=G.briefing(s),o=k===3?custom:b.choices[k],err=G.validate(s,o)
 if(err)return toast(err)
 choice=k;revision++;showDecision(b)
 $('textarea').removeAttribute('aria-invalid')
 $('#feedback').textContent=k===3?o.z+' · '+o.title:''
 if(k===3&&$('textarea').value!==writing)writing=''
 break
 }
 case 'commit':commit();break
 case 'force':resolve(true);break
 }
})
modal.addEventListener('cancel',e=>{if(G.retirementDue(s))e.preventDefault()})
modal.addEventListener('click',e=>{if(e.target===modal&&!G.retirementDue(s))modal.close()})
render()

})()

