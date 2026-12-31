// 各阶段改变将领自主行动、攻防和地方守备压力。日历不直接改变任何城市的归属。
const Fronts=((W)=>{
 const {cities:C,byName:N,dist}=W
 const afterCampaigns=136
 const phases=[
   // 起始周、阶段、国军/解放军自主行动率、双方进攻系数、地方守备压力、态势
   // 兵员与装备已按战场实际补充，避免再通过阶段系数重复抬升进攻战力。
   [0,'全面进攻',.134,.063,1.32,.58,.038,'各部沿铁路主动出击。新占据点要抽调军需守备。'],
   [35,'重点进攻',.054,.103,1.11,.57,.085,'陕北、山东优先得到补给，其他方向的攻势减弱。'],
   [52,'转入守势',.036,.157,.88,.46,.23,'中原与华北交通线受压，前沿守军容易被分割。'],
   [115,'三大战役',.022,.259,.72,.52,.59,'东北、徐蚌、平津相继告急。枢纽失守会动摇周边守军。'],
   [afterCampaigns,'江防对峙',.018,.203,.71,.53,.67,'长江仍能掩护南岸。利用这段时间整补、调防或转运。'],
   [146,'江防危局',.014,.31,.60,.74,1.16,'渡江攻势展开。南京、武汉一旦失守，后方将接连告急。'],
   [160,'南线争夺',.011,.36,.52,.90,1.69,'南方枢纽与通往西南的道路成为争夺重点。留意补给线和友邻部队的位置。']
 ].map(([from,name,blue,red,attack,counter,pressure,hint])=>({from,name,blue,red,attack,counter,pressure,hint}))
 const phase=t=>phases.findLast(p=>t>=p.from)
 // 首年编制完整，转入守势后逐周衰减，三大战役开始时不再提供额外防御。
 const earlyDefense=t=>t<=52?1:t>=115?0:1-((t-52)/(115-52))**2
 const garrisonBonus=t=>.65*earlyDefense(t)
 // 以周初日期为准，1946 年最后一周始于 12 月 28 日。
 const expel=t=>t<27
 const held=(s,name)=>!s.red[N[name].id]
 // 华北控制随城池易手变化。江南按地图节点划分，避免把苏北和皖北也算进去。
 const north=C.filter(c=>c.zone==='华北')
 const northSecured=s=>!held(s,'北平')&&!held(s,'天津')&&north.filter(c=>s.red[c.id]).length>=Math.ceil(north.length*2/3)
 const northern=c=>c.zone==='东北'||c.zone==='华北'
 // 每周重新比较在册实兵。首年驱逐战不变，三大战役阶段也允许两战区合计的局部优势。
 function northAdvantage(s){
   if(expel(s.t))return false
   let total=0,local=0
   for(const u of s.units){
     if(!u.n||u.scatterUntil>s.t||u.regroupUntil>s.t)continue
     const n=u.red?u.n:-u.n
     total+=n
     if(northern(C[u.loc]))local+=n
   }
   return total>0||s.t>=115&&local>0
 }
 // 这些方向只打本区实际接壤的据点。山东在华东战区，需要单独沿胶济线推进。
 const sectors=[
   {title:'东北战场',from:115,goals:C.filter(c=>c.zone==='东北')},
   {title:'平津外围',from:132,goals:north.filter(c=>c.prov==='河北'||['赤峰','通辽','海拉尔'].includes(c.name))},
   {title:'山西战场',from:145,goals:north.filter(c=>c.prov==='山西')},
   {title:'胶济线攻势',from:148,goals:C.filter(c=>c.prov==='山东')},
   {title:'绥远方向',from:152,goals:[N.归绥,N.包头]}
 ]
 function northernOperations(s,advantage){
   const active=[]
   for(const sector of sectors){
     if(s.t<sector.from)continue
     const left=sector.goals.filter(c=>!s.red[c.id])
     if(!left.length)continue
     const rate=s.t>=152?3:s.t>=146?2:advantage?1:.55
     active.push({...sector,goals:left,rate:Math.min(left.length,rate),siege:true})
   }
   return active
 }
 const southBank=new Set(['南京','上海','苏州','无锡','芜湖'])
 const jiangnan=c=>southBank.has(c.name)||['浙江','江西','湖南'].includes(c.prov)
 // 只调整发动进攻的意愿，接战后的兵力和胜率按原规则结算。
 const initiative=(s,c)=>jiangnan(c)&&!northSecured(s)?1/3:1
 // 附笺只使用总部已确认的城池变化。每类至多一次，至少相隔八周。
 function note(s){
   if(s.end||s.t<52||s.log.slice(1,8).some(a=>a.note))return
   const netLost=-s.log.slice(0,4).reduce((n,a)=>n+a.delta,0)
   const fell=name=>!held(s,name)
   const candidates=[
     ['wire',s.t>=150&&fell('南京')&&fell('广州'),'机要室','广州电台已停用。机要员把各地的备用呼号抄在一张薄纸上，折好，夹进了随身的证件簿。'],
     ['seal',s.t>=130&&fell('南京'),'侍从室','南京失守后，侍从室把印信和电码本分装了两只小箱。箱上的行李签，目的地一栏还空着。'],
     ['maps',s.t>=115&&fell('北平')&&fell('徐州'),'参谋处','北平、徐州两处的联络站都已撤销。测绘科连夜加印了几百份长江以南的交通图。'],
     ['rail',s.t>=90&&fell('锦州')&&fell('沈阳'),'运输处','锦州、沈阳相继失联。原定开往关外的军列停在站台上，车厢外的目的地牌已被摘了下来。'],
     ['dispatch',netLost>=3,'作战厅','近四周净失 '+netLost+' 城。作战厅刚印出的驻军表又得重排，参谋们改用铅笔填写驻地。']
   ]
   for(const [id,show,office,body] of candidates){
     if(show&&!s.log.some(a=>a.note?.id===id))return {id,office,body}
   }
 }
 // 11 月初先打通川黔通道，11 月 26 日当周主攻重庆，12 月 3 日当周才进逼成都。
 const screens={石家庄:70,长春:120,沈阳:121,锦州:119,济南:115,徐州:123,北平:133,天津:132,南京:146,太原:146,西安:149,武汉:148,上海:150,青岛:152,广州:170,重庆:178,成都:179}
 const basin=[N.重庆,N.成都],west=new Set([N.大理,N.保山,N.腾冲])
 const southwest={from:175,until:180,title:'西南方向',goals:[...basin,N.贵阳,N.昆明],rate:1.13}
 const roadsToChongqing=[N.贵阳,N.遵义,N.万县,N.宜宾,N.绵阳,N.铜仁,N.广元,N.宜昌,N.汉中]
 const roadsToChengdu=[N.绵阳,N.宜宾,N.广元,N.汉中,N.康定]
 const deferWest=(s,c)=>west.has(c)&&basin.some(city=>!s.red[city.id])
 const sichuanGoal=s=>s.t>=southwest.from?basin.find(c=>!s.red[c.id]):undefined
 // 兵力尚未向要塞集中时以外围作战为主，守方仍有可能被截断退路。
 function effort(s,c){
   if(c.prov==='海南'||c.prov==='西藏')return .04
   if(deferWest(s,c))return .06
   if(basin.includes(c)&&s.t<screens[c.name]){
     // 提前深入川北的孤军缺乏支援。十月起，川东、黔中通道均已打通才可提前试探。
     if(s.t<southwest.from&&(s.t<170||held(s,'万县')||held(s,'贵阳')))return 0
     return .025
   }
   if(s.t<screens[c.name])return c.name==='长春' ? .06 : .18
   if(c.name==='沈阳'&&s.t<123&&held(s,'锦州'))return .28
   return 1
 }
 function shield(s,c){
   // 终局早于成都战役。即使先头部队抵近，守军仍可依靠外围据点阻击。
   if(c===N.成都&&s.t>=screens.成都)return c.links.some(i=>!s.red[i])?4:2.5
   if(s.t<screens[c.name])return c.links.some(i=>!s.red[i])?7:2.5
   if(c.name==='沈阳'&&s.t<123&&held(s,'锦州'))return 3
   if(s.t<146&&(c.y<31.45||['浙江','江西','福建'].includes(c.prov)))return 2.8
   return 1
 }
 const links=[
   ['锦州','东北',['辽宁','吉林']],
   ['沈阳','平津',['河北']],
   ['徐州','江淮',['河南','安徽','山东','江苏']],
   ['北平','华北',['山西','内蒙古','河北']],
   ['南京','东南',['江苏','浙江','福建']],
   ['武汉','华中',['湖北','湖南','江西']],
   ['西安','西北',['陕西','甘肃','宁夏','青海']],
   ['广州','华南',['广东','广西','海南']],
   ['重庆','西南',['四川','贵州','云南']]
 ]
 const cut=(s,c)=>links.some(([hub,,provs])=>provs.includes(c.prov)&&!held(s,hub))
 function supply(s){
   const advanced=C.filter(c=>c.red&&!s.red[c.id]).length
   const upkeep=Math.floor(advanced/5)
   const broken=links.filter(([hub])=>!held(s,hub)).length
   return {advanced,upkeep,broken}
 }
 // 这是进攻方向和持续时间。必须由实际接壤的战线逐城推进，多个方向可以并行。
 const drives=[
   [52,64,'中原突破','菏泽 商丘 舞阳 信阳 宣化店',.35],
   [65,70,'冀中方向','邯郸 德州',.57],
   [70,74,'石家庄战役','石家庄',.96],
   [76,90,'东北冬季攻势','吉林 四平 鞍山 辽阳 抚顺',.20],
   [88,97,'西北反攻','绥德 延安',.34],
   [109,115,'济南外围','莱芜 兖州',.35],
   [115,119,'济南战役','济南',.99],
   [115,118,'辽沈战役','阜新 四平 营口',.69],
   [118,121,'辽沈战役','锦州 长春',1.28],
   [121,124,'辽沈战役','锦州 沈阳 长春 营口',1.38],
   [123,126,'淮海战役','枣庄 商丘 宿县 连云港',.89],
   [126,133,'淮海战役','徐州 淮北 蚌埠',.97],
   [127,131,'平津战役','张家口 唐山 保定',.85],
   [131,afterCampaigns,'平津战役','天津 北平 沧州',.99],
   [146,150,'太原战役','太原',.88],
   [146,153,'渡江战役','蚌埠 南京 上海 杭州',1.29],
   [148,156,'江汉方向','孝感 武汉 长沙 南昌',.77],
   [149,153,'关中方向','西安',.91],
   [156,167,'西北方向','西安 兰州 西宁 银川',.63],
   [168,175,'华南方向','衡阳 韶关 广州 南宁',.95]
 ].map(([from,until,title,names,rate])=>({from,until,title,goals:names.split(' ').map(n=>N[n]),rate}))
 drives.push(southwest)
 function operations(s){
   return drives.filter(d=>s.t>=d.from&&s.t<d.until)
 }
 // 从接壤城市中选通往当前目标的前沿。目标已丢失可顺势推进到下一处。
 function priority(s,d,front){
   if(d===southwest){
     const goal=sichuanGoal(s)
     if(goal){
       if(effort(s,goal)===1&&front.includes(goal))return goal
       // 进攻只能从相邻据点展开，主力尚未到齐时优先争夺进军通道。
       const roads=goal===N.重庆?roadsToChongqing:roadsToChengdu
       return roads.find(c=>front.includes(c))
     }
   }
   if(d.siege){
     // 优先切断守军最后一条补给线，再打驻军和已被多面包围的城镇。
     const posts=new Set(),gates=new Set()
     for(const u of s.units){
       if(!u.n||u.red||!d.goals.includes(C[u.loc]))continue
       posts.add(u.loc)
       const roads=C[u.loc].links.filter(k=>!s.red[k])
       if(roads.length===1)gates.add(roads[0])
     }
     let best,score=-Infinity
     for(const c of front){
       if(!d.goals.includes(c))continue
       const exposed=c.links.filter(k=>s.red[k]).length/c.links.length
       const value=(gates.has(c.id)?4:0)+(posts.has(c.id)?2:0)+exposed+(s.log[0]?.sieges?.[c.id]||0)-shield(s,c)
       if(value>score){best=c;score=value}
     }
     return best
   }
   for(const goal of d.goals){
     if(s.red[goal.id])continue
     let best,score=6
     for(const c of front){
       const value=dist(c,goal)*(c.zone===goal.zone?1:1.4)+(shield(s,c)-1)
       if(value<score){score=value;best=c}
     }
     if(best)return best
   }
 }
 const policies={
   push:'增配炮兵，进攻加强，装备额外损耗',
   hold:'构筑纵深工事，守备更稳',
   pull:'优先撤出主力，降低撤退损失',
   scan:'保护运输线，减少渗透与溃退',
   trust:'保留建制，缓和断粮引发的动摇',
   rest:'优先配发武器，加快整补',
   ship:'增开航次，另撤最多五千人'
 }
 const support=(s,z)=>s.support?.[z]?.until>s.t?s.support[z].act:null
 const specials={
   0:['中原突围','中原','委员长，宣化店一带枪声已起。前哨说山口有大队人马西去，东面的枪声却一夜未停。郑州请调炮兵合围，铁道局急着要兵守桥。第一批军列开往哪里？','push合围中原|hold固守平汉线|scan护路搜查'],
   3:['苏中行军令','华东','苏中各县已派人接收仓库，乡间却接连发现大队行军的足迹。先头部队要求继续分路前进，后队请求停下来等齐辎重。','scan搜查苏中|hold固守交通线|push分路出击'],
   14:['张家口方向','华北','绥远方面请调军列北上。若一味追击，平绥线两端就只能交给地方守军。北平来电催问是否放行。','push沿平绥线出击|hold筑垒守路|rest留车队运冬装'],
   35:['两翼用兵','华东','前方摊开两份要粮单，山东要炮弹，后方要守备队。全面铺开的攻势已难维持，哪一路能少用几列车？','push集中兵力攻鲁|hold扼守津浦线|scan清查沿线破袭'],
   37:['陕北攻势','西北','延安方向急需给养。西安行营提议集中车队北上，后勤处提醒，过了渭北，护路比运粮更费人手。','push北上延安|hold保住关中|scan先查山路'],
   45:['孟良崮险情','华东','沂蒙山中传来断断续续的呼救，前锋和两翼的行程已差了一昼夜。各军是在山口接应，还是继续压上？','pull撤回突出部|hold占住山口|push强令两翼靠拢'],
   52:['黄河渡口','中原','鲁西南渡口炮声彻夜未停，沿河部队报称对岸有大队人马向南运动。若回防铁路，北面的据点恐怕难保。','hold封控渡口|pull收拢至铁路|scan派员查明去向'],
   60:['大别山急电','中原','武汉方面催查淮河各渡口。北岸交来的路条和沿线哨卡的登记数对不上，山口是否已有大队人马通过，仍待核实。','scan搜查大别山|hold固守淮河渡口|push调兵入山'],
   69:['石门守备','华北','石家庄的粮车在保定以南停了两天。守军请示，是把兵力集中到城垣，还是沿平汉线分散护路？','hold固守石家庄|scan清查沿线|pull撤回外围部队'],
   94:['陕北粮道','西北','一批运粮车过了最后一处兵站，再没有回电。行营请求把散在山里的连队收回，先凑出一支能用的预备队。','pull收兵保关中|hold沿途筑垒|rest补充预备队'],
   114:['济南求援','华东','济南机场要求增派运输机。徐州担心北上援军半途受阻，主张先把沿线伤员接走。请示鲁中各部进退。','hold固守济南|pull收缩鲁中防线|push沿津浦线北上'],
   115:['辽沈战役','东北','关外的铁路和港口都在抢运力。守军要求把弹药送进城，撤退车队却等着同一批车皮。请决断先保城还是先保军。','hold加固锦沈沿线|pull抢运部队出关|rest就地整补'],
   119:['锦州走廊','东北','沈阳西出的部队在催要车皮，葫芦岛方向的援军却还没有越过塔山。请示是继续对进，还是留兵保住撤运港口？','push组织对进|hold守住港站|pull撤向后方'],
   123:['淮海战役','华东','徐州与蚌埠之间的军列被一再截停。救援兵团要北上，伤兵列车要南下，两边的调度令已经撞在一起。','pull主力向南收缩|push打通徐蚌线|hold固守车站'],
   127:['平津战役','华北','华北各部争论向西走还是沿海走。地方军将领要求保证原有建制，才肯把队伍交给长官部统一调度。','trust保证保留建制|pull撤向出海口|hold据守平津'],
   134:['平津去留','华北','城内粮价一日数变，各军联络员连夜请见。有人主张留城谈判，也有人坚持带走手上最后的兵。','trust准许自行联络|pull设法突围|hold继续坚守'],
   146:['渡江战役','华东','江面上突然响起密集炮声。沿江哨所的电话一个接一个断掉了。最后一批船是运预备队，还是运人出海？','hold固守南京外围|pull向浙赣收缩|ship抢运人员赴台'],
   166:['广州撤运','华南','码头堆满来不及装船的物资。警备司令部要求守住北面的山口，海运处却催着最后一批人登船。','ship优先转运|hold守住山口|pull主力转向西南'],
   173:['西南退路','西南','撤退车队把山路堵得水泄不通，各部争抢机场和油料。西南长官部急问，是否还要留重兵在川东？','pull让出道路|hold守住枢纽|ship增加赴台航次']
 }
 function event(s){
   const e=specials[s.t]
   if(!e)return null
   const [title,z,body,line]=e
   if(!C.some(c=>c.zone===z&&!s.red[c.id])){
     const rear=({东北:'华北',华北:'中原',中原:'华东',华东:'华南',华南:'西南',西北:'西南'})[z]
     const next=[rear,...W.regions].find(region=>region&&C.some(c=>c.zone===region&&!s.red[c.id]))
     if(!next)return null
     return [title,next,z+'据点已全部失守，原案作废。'+next+'来电请求拨给车辆，接收溃散官兵，整备下一道防线。','rest收容整编|hold巩固后方|scan清查沿线']
   }
   const pivot={14:'张家口',37:'延安',69:'石家庄',114:'济南',115:'锦州',119:'锦州',123:'徐州',127:'北平',134:'北平',146:'南京',166:'广州',173:'重庆'}[s.t]
   if(pivot&&s.t<52&&held(s,pivot)){
     return [title,z,pivot+'已在我军手中，周边乡道却仍有枪声。是乘势向外围追击，还是把补给留给守军？','push向外围推进|hold巩固新占据点|scan清查道路']
   }
   if(pivot&&s.t>=52&&!held(s,pivot)){
     return [title,z,pivot+'已经失守。后续部队接到相互矛盾的命令，原定依托城防的方案已无法执行。请确定余部去向。','pull保全余部|hold固守下一道防线|rest收容整编']
   }
   if(s.t===119&&(!held(s,'葫芦岛')||!held(s,'沈阳'))){
     const lost=['葫芦岛','沈阳'].filter(name=>!held(s,name)).join('、')
     return [title,z,lost+'已经失守，原定东西两路对进的方案难以执行。锦州仍在我手，守军请示如何处置。','push打通交通线|hold固守锦州|pull收拢余部']
   }
   return [title,z,body,line]
 }
 return {phases,phase,afterCampaigns,earlyDefense,garrisonBonus,expel,northSecured,northern,northAdvantage,northernOperations,jiangnan,initiative,effort,shield,deferWest,sichuanGoal,cut,links,supply,operations,priority,policies,support,event,note}
})(typeof module!=='undefined'?require('./world'):World)
if(typeof module!=='undefined')module.exports=Fronts
