// 战局专报只读总部当周已经收到的消息，不调用随机数，也不下达军令。
const Chronicle=((W,T)=>{
 const Infra=typeof module!=='undefined'?require('./facilities'):Facilities
 const river=()=>({id:'huayuankou',title:'花园口堤防堵复',office:'黄河水利委员会',urgent:true,
   body:'郑州电，花园口合龙，黄河复归故道。沿线各站请将旧图所标黄泛区撤去。水退之后，桥涵尚多残缺，田庐亦待重建。各地工务人员分段查勘，车马仍须按实有路况通行。'})
 const {cities:C,byName:N}=W
 const mainland=C.filter(c=>c.zone!=='台湾')
 const liu=W.roster.findIndex(r=>r[1]==='刘伯承')
 const seventyFourth=W.roster.findIndex(r=>r[0]==='整编七十四师')
 const foothills=new Set(['宣化店','六安','信阳','随州','孝感'])
 const hubs=['南京','北平','天津','徐州','沈阳','锦州','武汉','上海','广州','济南','太原','西安','石家庄','重庆']
 const yanan='延安已克，宝塔山下已见我军旗号。前方电称，朱毛已经逃跑。杨家岭、枣园各处均已派员查验，二人去向尚待侦明。新闻处催发收复延安的号外，歼敌数仍候复电。'
 // 旧档只在阅报时更新这封捷电的措辞，保留原来的收报日期和存档内容。
 const body=d=>d.id==='yanIn'&&d.body.includes('敌方首脑去向尚无确讯')?yanan:d.body
 function dispatch(a,red,seen){
   const result=[],changes=new Set(a.notices||[])
   const lost=name=>red[N[name].id]
   // 一周内反复争夺仍以周末的归属为准。旧档没有周初图时，沿用原报的易手记录。
   const changed=(name,side)=>lost(name)===side&&a.board?.flags?.[N[name].id]!==String(+side)&&
     changes.has((side?'失守':'收复')+' · '+name)
   const fell=name=>changed(name,true),won=name=>changed(name,false)
   const all=(...names)=>names.every(lost)
   function send(id,title,office,body,urgent=false){
     if(!seen.has(id))result.push({id,title,office,body,urgent})
   }
   if(a.t+1===Infra.riverWeek&&!seen.has('huayuankou'))result.push(river())
   if(a.withdrawNE&&a.act==='pull'&&!a.northeastVacated)send('withdrawNE','东北撤军令下达','国防部作战厅',
     '东北方面电，撤军手令已达。北宁路各站正调集车辆，沿途守备请派兵接应。撤退各部须逐站呈报位置，收容掉队官兵。',true)
   if(a.northeastVacated)send('passOpen','关外撤空，平津戒备','国防部作战厅',
     '最后一支关外机动部队已经撤入关内。各站守备仍须逐一查报，平津方面已令沿线加强警戒。',true)
   if(a.northeastSecured)send('northeastSecured','东北全境易手','北宁路沿线观察所',
     '东北各站相继失去联络，最后一处据点亦已易手。据前哨报，敌军正在收拢部队、补充军需。关内尚无接战确报。',true)
   if(won('宣化店'))send('xuan','宣化店接收记','中原前线指挥所',
     '先头部队已进驻宣化店。各哨送来的口供，有说大队向西，有说分股往南。参谋处暂将占领市镇与歼敌战果分列两项，俟各路会报再核。')
   if(won('张家口'))send('zhang','张家口捷电','平绥铁路局',
     '张家口车站已交我军接管。站长来电，站内各股道须逐段验明。'+(!lost('北平')&&!lost('大同')?'北平、大同两头都在催开对车，第一列究竟载兵还是载煤，尚候核示。':'平绥路沿线尚有站段在敌手，现只能分段行车。'))
   const held=mainland.filter(c=>!red[c.id]).length,net=held-T.start
   if(net>=10)send('advance','各路报捷，守备吃紧','国防部军务局',
     '各战区呈报的城镇逐一勾稽，较开战时净增 '+net+' 处。中央社已派人来取捷报。各地新到任的县长也纷纷来电，要求拨兵守城、护桥、押运公粮。')
   if(seen.has('advance')&&net<=0)send('reversal','战线回缩','国防部作战厅',
     '参谋把开战时的旧图覆在今日的战况图上。前方几经进退，我军现守大陆城镇 '+held+' 处，先前净增的数目已全数抵消。各区仍在请兵，预备队该往何处，意见不一。')
   if(won('延安'))send('yanIn','进驻延安','西安绥靖公署',yanan,true)
   if(fell('延安'))send('yanOut','延安得而复失','西北军需处',
     '延安兵站已停办。库中尚有多少粮秣，各队报数不一。先前印就的陕北运输里程表，今晨送回来一份，延安一栏已用红笔划去。')
   const broken=a.dispatches?.find(r=>r.who===seventyFourth&&r.destroyed)
   if(broken){
     const name=broken.sender||W.roster[seventyFourth][0]
     send('seventyFourth',name+'覆没','国防部军务局',
       '据'+broken.place+'方面最后来电，'+name+'已失去建制。军务局将战前花名册同各收容站的点名簿并排摊开，逐名查对。原定发往该部的补给车暂缓启程。',true)
   }
   // 只能依据已探明的周初驻地，不能读取隐蔽行军计划或真实到达时间。
   const sighting=a.board?.army?.find(([i,k,side])=>side&&i===liu&&foothills.has(C[k]?.name))
   if(sighting)send('dabie','大别山方向发现刘部','情报处',
     '本周初，前哨已在'+C[sighting[1]].name+'一带辨明刘伯承所部番号。大别山夹在平汉、津浦两路之间。沿线车站纷纷请兵看守桥梁，敌军后续各部尚待查明。')
   if(fell('石家庄'))send('shimen','石门枢纽失守','平汉铁路局',
     '石家庄总机中断，平汉、正太、石德三路不能在此接车。北来的列车须在前站摘挂，原拟直送南段的弹药，现要另觅卸车地点。')
   if(fell('济南'))send('jinan','济南失守','空军运输处',
     '济南西郊机场已不能起降我机。待运的弹药还堆在出发场，返航接运伤员的班次已一律勾销。'+(lost('徐州')?'徐州也已失守，鲁南各部催问新的联络站。':'徐州方面请将原运济南的物资改拨陇海沿线。'))
   if(all('潍坊','青岛','烟台')&&['潍坊','青岛','烟台'].some(fell)){
     const rest=C.filter(c=>c.prov==='山东'&&!red[c.id])
     send('jiaodong','胶东战局 · 两港尽失','海军运输处',
       '潍坊已失，青岛、烟台两港均已断讯。原定驶往两港的接运船只奉令折返。'+
       (rest.length?'山东尚有 '+rest.length+' 处据点可联络，已电询各部退路。':'山东各站均告失守，南下各部请速呈报收容情形。'),true)
   }
   const northeast=all('锦州','长春','沈阳')
   if(fell('锦州')&&!northeast)send('jinzhou','锦州失守，辽西路断','北宁铁路局',
     '锦州站已失。关内开来的军列无法循原线直达沈阳。'+(lost('葫芦岛')?'葫芦岛亦已失联，沿海转运须另觅港口。':'葫芦岛尚在我手，码头请先报明拟运伤员及车辆数目。'))
   if(northeast&&['锦州','长春','沈阳'].some(fell)){
     const left=C.filter(c=>c.zone==='东北'&&!red[c.id]).length
     send('liaoshen','辽沈战局 · 三城尽失','国防部作战厅',
       '锦州、长春、沈阳均已失守。'+(left?'关外尚有 '+left+' 处据点在我手，已令各地分报尚通的道路及收容情形。':'东北各站在图上已无一处仍属我军。')+'各部去向须逐一查证，不能按失城数注销番号。',true)
   }
   if(fell('宿县')&&!lost('徐州')&&!lost('蚌埠'))send('suxian','宿县失守，徐蚌线中断','津浦铁路局',
     '津浦路宿县段已断。徐州请车南运伤兵，蚌埠请车北送弹药。两封催车电报摆在同一张调度桌上，中间隔着一段已不能通车的铁道。')
   if(fell('徐州'))send('xuzhou','徐蚌战局 · 徐州失守','国防部作战厅',
     '陇海、津浦两路交会处已落入敌手。徐州站撤下来的调度员只带出一本列车时刻表。'+(lost('蚌埠')?'蚌埠亦失，原定在淮河两岸接应的计划须重拟。':'蚌埠尚在我手，淮河桥头已设收容站，逐一登记南来的部队。'),true)
   const pingjin=all('北平','天津')
   if(pingjin&&(fell('北平')||fell('天津'))){
     const peace=a.defection?.peace&&a.defection.handover&&a.defection.place==='北平'
     send('pingjin','平津战局 · 两城易手','华北联络处',
       (peace?'傅作义所部已在北平办理交接，城防随之移交。':'北平、天津现均不在我军手中。')+
       (seen.has('passOpen')?'平津间的电话已断。平汉、津浦两线同时催请援兵，各地都在争调最后几列军车。':'平津间的军用电话已撤线。往日每晚送到的两份城防日报，今后只剩各地收容站的零星来电。'),true)
   }
   if(!lost('南京')&&northeast&&lost('徐州')&&pingjin&&seen.has('pingjin'))send('peace','南京和议声起','侍从室',
     '各界请和电报连日送抵南京。有人主张即派代表北上，有人请先把江防部署妥当。两份呈文，一份谈停战地点，一份列沿江炮位，均候钧阅。')
   if(fell('芜湖')&&!lost('南京')&&lost('合肥'))send('river','江防急电 · 芜湖失守','长江航务处',
     '芜湖江面已不能通我军轮。上游驶来的船只奉令分泊，沿江各哨须按时互通灯号。南京西南方向的江防已有缺口。',true)
   if(fell('南京')){
     const relay=['广州','重庆','成都'].find(n=>!lost(n))
     send('nanjing','南京失守','侍从室机要科',
       '下关码头最后一班联络船已经离岸。南京总机停答，值班员将今晨尚未译完的密电装入公文袋。'+(relay?'各省致中央急电，暂交'+relay+'转递。':'各省来电暂由随行电台抄收。'),true)
   }
   if(fell('太原'))send('taiyuan','太原城防终止','山西联络处',
     '太原城内的联络台停答。兵工厂、仓库各有一套账册，外站只收到其中几页。今后晋中各部所需弹药，不能再照旧向城内请领。')
   if(fell('武汉'))send('wuhan','武汉三镇易手','交通部',
     '汉口江岸站与武昌方面均已失联。原经武汉转运的平汉、粤汉两路军需，现分段清点。码头退回的货票上，收货人一栏无人签押。')
   if(fell('上海'))send('shanghai','上海失守','海军联络处',
     '苏州河沿线各哨停止报告，黄浦江上我方船只陆续停用原有呼号。外滩各行送来的装船清单，有箱号，有封条号码，独缺了离港签证。')
   if(all('西安','兰州')&&(fell('西安')||fell('兰州')))send('northwest','西安、兰州相继失守','西北运输处',
     '陇东沿途车队尚在等候油料，西安和兰州两处总站却都停了回电。'+(lost('西宁')?'西宁也已失守，余车只得分处收容。':'西宁来电催问，原在兰州换车的军需今后由何处转递。'))
   const gained=hubs.find(won)
   if(gained)send('counter','我军重返'+gained,'国防部作战厅',
     gained+'重新升起我军旗号。军邮局找出了封存的日戳，车站却还在逐段试线。前方请暂缓撤去接应部队，待粮车确能开进再议。')
   if(all('北平','天津','沈阳','徐州','南京','武汉','上海')&&held*6<=mainland.length)
     send('beijing','北平广播 · 新政府成立','中央广播电台监听组',
       '午后抄收北方广播，毛泽东在天安门宣布中华人民共和国中央人民政府成立。播音员已改称北平为北京。值班员在抄报纸上并列写下新旧地名，呈请核阅。',true)
   if(fell('广州'))send('guangzhou','广州撤守','华南联络处',
     '珠江码头停止受理军运。各机关原拟随船运出的卷宗，有的还留在岸上。'+(lost('重庆')?'重庆方面也已失联，随行电台正逐一呼叫西南各站。':'重庆来电，请将已启程人员与尚待转运者分册开列。'))
   if(fell('重庆'))send('chongqing','山城失守','西南联络处',
     '朝天门码头已断联络。抗战时用过的疏散图又从柜中取出，图上几条出城公路旁添满了铅笔批注。'+(lost('成都')?'成都亦失，西南各站改用短波分头联络。':'成都方面正在核对由渝抵蓉的人员名册。'),true)
   if(a.levies){
     const {tier,rows}=a.levies
     const [title,body]=[
       ['各县限期交丁','各县接到限期交丁的电令。今日送到的一批人，脚上还沾着田里的泥。各部已照花名册收下，枪械和被服仍在催领。'],
       ['前线再催壮丁','上月征额尚未交齐，各乡又收到加派的单子。车站里几家人拿着旧收条找儿子，接兵的队伍昨夜已经开走了。'],
       ['撤军沿途抓丁','市镇的铺面纷纷落板，赶集的人也绕道走了。沿途抓来的壮丁刚点过名便随队出发，有的连自己编在哪一连也说不清楚。']
     ][tier-1]
     send('levies'+tier,title,'后方联络处',rows[0].place+'电。'+body)
   }
   return result
 }
 function record(s,a){
   const seen=new Set()
   for(const week of s.log)for(const d of week.bulletins||[])seen.add(d.id)
   a.bulletins=dispatch(a,s.red,seen)
 }
 // 旧存档的专报逐周重建，不拿最后一周的城池或兵力倒推往事。
 function restore(s){
   if(!s?.log?.length)return
   // 已有专报的早期版本也可补录定日工程电，不重发其余战况。
   if(s.log[0].bulletins){
     if(!s.damage&&s.t>=Infra.riverWeek){
       const a=s.log.find(a=>a.t===Infra.riverWeek-1)
       if(a&&!a.bulletins?.some(d=>d.id==='huayuankou'))(a.bulletins??=[]).unshift(river())
     }
     return
   }
   const seen=new Set()
   let red=C.map(c=>c.red)
   for(let i=s.log.length-1;i>=0;i--){
     const a=s.log[i]
     if(a.board?.flags?.length===C.length)red=Array.from(a.board.flags,x=>x==='1')
     T.applyNotices(red,a)
     a.bulletins??=dispatch(a,red,seen)
     for(const d of a.bulletins)seen.add(d.id)
   }
 }
 return {record,restore,body}
})(typeof module!=='undefined'?require('./world'):World,typeof module!=='undefined'?require('./timeline'):Timeline)
if(typeof module!=='undefined')module.exports=Chronicle
