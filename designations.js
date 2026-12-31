// 一个棋子跟随原主官所部。日期换算到当日或此后的第一个游戏周界。
const Designations=((W)=>{
 const first=Date.UTC(1946,5,29)
 const week=day=>Math.ceil((Date.parse(day+'T00:00:00Z')-first)/604800000)
 // 撤台人员合记一部。大陆仍有第十二兵团时，胡琏部暂用编练机关的名称。
 const training=week('1949-01-01'),twelfth=week('1949-05-13'),kinmen=week('1949-12-01')
 function islandName(t,vacant){
   if(t>=kinmen)return '金门防卫司令部'
   if(t>=twelfth&&vacant)return '第十二兵团'
   return t>=training?'第二编练司令部':'台湾防卫司令部（筹）'
 }
 // 月份有据、具体日期不详时用游戏中的整编批次。主官改领兵团时保留棋子身份。
 const changes={
   王树声:[['1946-07-27','鄂西北军区']],
   陈毅:[['1947-01-21','华东野战军'],['1949-02-01','第三野战军']],
   粟裕:[['1947-01-21','华东野战军'],['1949-02-01','第三野战军']],
   刘伯承:[['1948-05-09','中原野战军'],['1949-02-01','第二野战军']],
   彭德怀:[['1947-03-16','西北野战兵团'],['1947-07-31','西北野战军'],['1949-02-01','第一野战军']],
   林彪:[['1948-01-01','东北人民解放军'],['1948-08-01','东北野战军'],['1949-03-11','第四野战军']],
   聂荣臻:[['1948-05-09','华北军区']],
   杨得志:[['1947-06-01','晋察冀野战军'],['1948-05-09','华北军区第二兵团'],['1949-01-15','第十九兵团']],
   萧劲光:[['1946-12-01','辽东军区'],['1948-08-01','东野第一兵团'],['1949-03-11','四野第十二兵团']],
   贺龙:[['1947-07-31','陕甘宁晋绥联防军'],['1949-02-01','西北军区']],
   胡宗南:[['1947-03-01','西安绥靖公署']],
   李弥:[['1948-05-15','第十三兵团']],
   黄百韬:[['1948-07-15','第七兵团']],
   黄维:[['1948-09-01','第十二兵团']],
   张灵甫:[['1948-09-01','第七十四军']],
   邱清泉:[['1948-10-01','第二兵团']]
 }
 const paths=W.roster.map(([name,leader])=>[{from:0,name},...(changes[leader]||[]).map(([day,name])=>({from:week(day),name}))])
 const at=(i,t)=>paths[i].findLast(e=>e.from<=t).name
 // 名称相同的两个棋子同属一个野战军，战报注明具体接战部队。
 const shared=u=>u.name==='华东野战军'||u.name==='第三野战军'
 const fieldName=u=>shared(u)||u.name==='第十九兵团'?u.name+u.leader+'部':u.name
 // 新电记录当周主官与番号。旧电仅在名称能唯一对应一部时补名，避免混淆陈毅、粟裕两部。
 function reportedEnemy(r,t=0){
   if(r.enemyLeader)return {name:r.enemyUnit||r.enemy,leader:r.enemyLeader}
   const matches=[]
   for(const [i,[,leader]] of W.roster.entries()){
     if(!W.pla(i))continue
     const unit={name:at(i,t),leader}
     if(fieldName(unit)===r.enemy)matches.push(unit)
   }
   return matches.length===1?matches[0]:null
 }
 function enemyLabel(r,t){
   const unit=reportedEnemy(r,t)
   return unit?unit.leader+'所部（'+unit.name+'）':r.enemy
 }
 function history(u){
   const path=paths[u.i],last=path.findIndex(e=>e.name===u.name)
   if(last<0)return [{from:0,name:u.name}]
   return path.slice(0,last+1).map(e=>u.reformation?.name===e.name?u.reformation:e)
 }
 function update(u,t){
   if(!u.n||(!W.pla(u.i)&&u.red))return
   const to=at(u.i,t),from=u.name
   if(to===from)return
   u.name=to
   return {from,to,leader:u.leader,red:u.red}
 }
 function sync(s,visible){
   const notices=[]
   if(!s||s.end)return notices
   for(const u of s.units){
     const change=update(u,s.t)
     if(change&&visible&&visible(s,u))notices.push(change)
   }
   return notices
 }
 // 旧存档的来电沿用当时写死的开局名称。新来电有独立的发报署名。
 const sender=r=>r.sender||W.roster[r.who]?.[0]
 function identify(text,t=Infinity,units=[]){
   const digits=['零','一','二','三','四','五','六','七','八','九']
   let rest=text.replace(/第(\d{1,2})(?=兵团|军|师)/g,(_,n)=>{
     const tens=Math.floor(n/10),ones=n%10
     return '第'+(tens?(tens===1?'':digits[tens])+'十':'')+(ones?digits[ones]:'')
   }).replace(/整编第七十四师/g,'整编七十四师')
   const ids=new Set()
   let premature=false,enemy=false
   for(const u of units)if(u.face!=null&&rest.includes(u.leader)){
     ids.add(u.i)
     rest=rest.replaceAll(u.leader,'')
   }
   for(const {i,from,name} of aliases){
     if(!rest.includes(name))continue
     rest=rest.replaceAll(name,'')
     if(W.pla(i)){enemy=true;continue}
     if(from>t)premature=true
     ids.add(i)
   }
   return {people:[...ids],rest,premature,enemy}
 }
 // 长名称优先，避免把“华北军区第二兵团”错配为邱清泉的第二兵团。
 const aliases=paths.flatMap((rows,i)=>[...rows,{name:W.roster[i][1],from:0}].map(r=>({...r,i})))
   // 双方都有第十九兵团。点名军令按国军番号匹配，敌军主官不参与指挥。
   .sort((a,b)=>b.name.length-a.name.length||Number(W.pla(a.i))-Number(W.pla(b.i)))
 return {at,islandName,fieldName,reportedEnemy,enemyLabel,shared,history,update,sync,sender,identify}
})(typeof module!='undefined'?require('./world'):World)
if(typeof module!='undefined')module.exports=Designations
