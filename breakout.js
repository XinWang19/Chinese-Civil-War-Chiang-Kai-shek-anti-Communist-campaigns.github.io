// 1946 年开局。城市标记兼指附近山地，突围小路不作为常规部队的交通线。
const Breakout=((W)=>{
 const {byName:N,cities:C,roster}=W
 const index=leader=>roster.findIndex(r=>r[1]===leader)
 const north=index('李先念'),south=index('王树声'),east=index('皮定均'),su=index('粟裕')
 const paths=[
   [north,['信阳','驻马店','南阳','汉中']],
   [south,['孝感','随州','襄阳','襄阳']],
   [east,['六安','合肥','蚌埠','淮阴']]
 ]
 const plain=['宣化店','舞阳','淮北'],coast=['盐城','淮阴']
 const involved=[...plain,...coast]
 const allClear=s=>involved.every(name=>!s.red[N[name].id])
 // 只有正常开局发动一次。过了第一周的旧档不会凭空增加部队、改变城色。
 function begin(s,unit){
   if(s.t!==0||s.breakout)return
   const main=s.units[north],field=s.units[su]
   if(!main?.red||main.n<10||main.loc!==N.宣化店.id||!s.red[main.loc])return
   for(const i of [south,east])s.units[i]??=unit(roster[i],i)
   const withdraw=field?.red&&field.n>0&&field.loc===N.盐城.id&&s.red[field.loc]
   s.breakout={withdraw}
   // 先脱离城防，再结算国军作战。避免同一部既遭普通合围又在专门事件中损兵。
   main.scatterUntil=4
   if(withdraw)field.scatterUntil=4
 }
 function split(s,o,random,intel,log){
   const main=s.units[north],before=main.n,base=main.base
   const tactic=o.z==='中原'?o.act:''
   const encircle=tactic==='push'||(o.act==='strike'&&o.target===N.宣化店.id)
   const fraction=encircle ? .28 : tactic==='hold' ? .36 : .44
   const left=Math.max(3,Math.floor(before*(fraction+random(s)*.08)))
   const detachment=Math.max(1,Math.round(left*.12)),flank=Math.round(left*.37)
   const men=[left-flank-detachment,flank,detachment]
   const sizes=[base-Math.round(base*.36)-Math.round(base*.1),Math.round(base*.36),Math.round(base*.1)]
   const mor=Math.max(0,main.mor-14),eq=Math.max(0,main.eq-16)
   paths.forEach(([i],j)=>{
     Object.assign(s.units[i],{n:men[j],base:sizes[j],mor,eq,hide:95,seen:0,scatterUntil:4,regroupUntil:24})
   })
   const city=N.宣化店
   const sender=s.units.filter(u=>!u.red&&u.n&&C[u.loc].zone===city.zone)
     .sort((a,b)=>W.dist(C[a.loc],city)-W.dist(C[b.loc],city))[0]
   // 这封电文报的是三个方向的合计，不能把分出的部队也列入歼敌数。
   intel.annihilation(sender,city,{name:main.name,leader:main.leader,n:left},before,'主力分两路西出，另有一部向皖中转移')
   log('宣化店方面报称全歼中原军区，正清点缴获。')
 }
 function advance(s,o,{take,random,intel,log,order}){
   const b=s.breakout
   if(!b)return
   const field=s.units[su]
   if(!s.t){
     split(s,o,random,intel,log)
     if(b.withdraw)Object.assign(field,{loc:N.淮阴.id,hide:95,seen:0,regroupUntil:12})
   }
   for(const [i,path] of paths)s.units[i].loc=N[path[s.t]].id
   // 只接收撤防后的据点，一地只检查一次。不覆盖其他守军或后来反攻的结果。
   const posts=s.t===0?[...plain,...(b.withdraw?['盐城']:[])]:s.t===1&&b.withdraw?['淮阴']:[]
   const occupied=[]
   for(const name of posts){
     const c=N[name]
     if(!s.red[c.id]||!c.links.some(k=>!s.red[k]))continue
     if(s.units.some(u=>u.n&&u.red&&u.loc===c.id&&!(u.scatterUntil>s.t)))continue
     if(take(c.id,false))occupied.push(name)
   }
   if(occupied.length)log('地方部队进驻'+occupied.join('、')+'，接管电台和粮仓。')
   if(s.t===1&&allClear(s))log('豫南、皖北及苏北各站陆续复电，沿线未见大股敌军。')
   if(s.t<3){
     if(order(s,'中原')==='scan'&&!b.traces){
       log('平汉路巡查队在涵洞旁发现成排草鞋印。沿线各站尚未查明来路。')
       b.traces=true
     }
     return
   }
   // 东路与华中野战军会合，直接转入其编制，人数只计一次。
   const brigade=s.units[east]
   if(b.withdraw&&field.n&&field.red&&field.loc===brigade.loc){
     field.n+=brigade.n
     field.base+=brigade.base
     brigade.n=0
     brigade.base=0
   }
   for(const i of [north,south,east,...(b.withdraw?[su]:[])]){
     const u=s.units[i],c=C[u.loc]
     if(!u.n||order(s,c.zone)!=='scan')continue
     u.seen=s.t+3
     log(c.name+'附近搜到新设电台，初步判为'+u.leader+'所部。')
   }
   delete s.breakout
 }
 // 负责接应的部队暂缓向正在撤防的据点发动新攻势。
 const withdrawing=(s,c)=>!!s.breakout&&(plain.includes(c.name)||(s.breakout.withdraw&&coast.includes(c.name)))
 function followup(s){
   if(s.t!==2||!s.breakout||!allClear(s))return
   const wire=s.log.find(a=>a.t===0)?.dispatches?.find(r=>r.place==='宣化店'&&r.kind==='annihilation')
   if(!wire)return
   if(wire.checked!=null)return ['追查去向','中原','宣化店来电已核。各站重又通车，追兵却在岔路口失去踪迹。沿线驻军请示，是继续搜山，还是撤回车站？','scan沿线追查|hold回守车站|rest整补追兵']
   const enemy=(wire.enemyLeader||roster[north][1])+'所部（'+wire.enemy+'）'
   return ['宣化店捷报','中原','豫南、皖北和苏北各站均已复电。宣化店报称全歼'+enemy+'，送到南京的缴获清册却只列了几箱旧枪。战果公报等您签发。','audit核对歼敌数|scan沿线追查|keep照原报存档']
 }
 return {begin,advance,withdrawing,followup,posts:involved}
})(typeof module!='undefined'?require('./world'):World)
if(typeof module!='undefined')module.exports=Breakout
