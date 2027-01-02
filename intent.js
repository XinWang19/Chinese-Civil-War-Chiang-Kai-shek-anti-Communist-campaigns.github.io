const Orders=((W,G)=>{
const D=typeof module!='undefined'?require('./designations'):Designations
const refusal='委员长，您辛苦了。参谋部没看明白这道手令，请稍歇片刻再拟。'
// 额外代号只用于核对手令，实际军令仍由本地按部队和战区权限构造。
const intents=Object.freeze({...G.intents,move:'点名一支部队调往指定城市',execute:'游戏内明确对一位国军主官下达军法处决令',
 supervise:'委员长亲自到一支国军部队督战，增强下周的手令控制度',
 sweep:'命令一支驻军在本地扫荡',conscript:'命令一支驻军在当地强征壮丁',scorch:'命令一个战区实行焦土撤退'})
// “保存实力”等也会生成收缩选项，只有手令中明确的撤兵用语才代表主动撤军。
const withdrawal=/往回缩一缩|往回收|往回拉|撤下来|退下来|后撤|南撤|撤离|撤退|撤出|撤回|撤往|撤到|撤至|撤入|撤兵|回撤|撤下|撤走|撤军|撤防|退[守往回兵出却至入]|收缩|转进|后移|放弃|退到|往回撤|往后撤|后退|撤$|缩短战线|撤向/
// 行动必须有动词依据。仅提到兵力、台湾、情报或防线，不能代拟命令。
const rules={
 supervise:/(?:亲自|亲临|亲赴)?督战/,
 sweep:/扫荡/,
 conscript:/强征壮丁|强拉壮丁|抓壮丁/,
 scorch:/焦土(?:政策)?/,
 execute:/枪毙|枪决|处决/,
 rebuild:/重建|重组|恢复番号|重新组建/,
 levy:/改编保安团|保安团改编|民团改编|改编民团|征调保安团/,
 draft:/补充现有部队|紧急征补|征[召募集]新兵|补充兵员|拨发补充兵|动员新兵|调补训团/,
 audit:/核查|核对|查核|核实|复核|查证|稽核|稽查|查账|查验|盘点|督察|点验|清点|查清|彻查|查一查|查(?=战报|战果|军报|损失|伤亡|兵力|名册)/,
 ship:/增派运输机|撤台|赴台|运台|去台[湾北]|转运|登船|出海(?!口)|撤往台湾|撤到台湾|撤去台湾|运往台湾|组织海运|安排空运/,
 trust:/稳住各部|准许自行联络|笼络|安抚|犒赏|抚恤|拉拢|慰问|收买|嘉奖|升官|奖赏|提拔|鼓舞|抚慰|激励|稳住军心|稳定军心|保留建制|电慰/,
 scan:/重查联络网|查山路|摸摸底|刺探|搜山|打探消息|侦[察查]|侦搜|搜查|搜索|搜捕|搜剿|搜寻|搜集情报|查缉|清查|排查|探明|摸清|警戒|侦测|追查|追踪|查明|探查|打探|查探|打听|派出斥候|加强情报|侦知/,
 save:/集中军资|征集军粮|征集军需|筹点钱|筹点军费|筹[措集款粮钱办]|征[收集调]物资|征[粮税款]|节[约省]|攒钱|募捐|开源|加税|囤积|省钱|凑钱|筹(?=军费|军需|粮饷)|就地征集|紧缩开支|加征军粮/,
 pull:new RegExp(withdrawal.source+'|^集中兵力$|收兵保关中|抢运部队出关|撤向出海口|让出道路|保存实力|保全主力|避开锋芒|保存|避战|避其锋芒|回防|收拢|设法突围|保全|转向'),
 hold:/占住山口|筑垒|戒备要地|守住仓廪|守住防线|守住阵地|守好阵地|守卫要地|寸步不让|守住城池|保卫家园|就地防御|原地不动|稳固|加强防务|守住一线|构筑防线|固守|防守|防御|设防|布防|坚守|守住|保卫|死守|驻守|回守|据守|守城|堵住|按兵不动|稳住|守好|保住|守卫|原地待命|封控|扼守|构筑|修筑|巩固|加固|严防|守牢|守稳|守到底|原地防守|守$|守路保站|保护|稳守|寸土不让/,
 aid:/增[援兵]|支援|驰援|调兵|派兵|派援军|援助|增派|救援|援救|调集援军/,
 rest:/赶运冬装|留车队运冬装|休息一下|休养生息|休息几天|缓一缓|休养|补足|歇口气|休息一会儿|休整一番|整[训补编军顿休]|休[息整养]|补[充给兵齐]|换装|训练|扩军|调拨|修整|练兵|轮休|歇息|休养生息|休憩|喘口气|歇一歇|歇歇|养精蓄锐|拨发装备|增拨军需|慰劳部队|补足缺额|(?:送些|送去|多送些|送点|送一批|送一些|运送)(?:粮食|军粮|装备|武器|弹药|物资|军需)/,
 push:/集中兵力攻鲁|强令两翼靠拢|组织对进|打通徐蚌线|调兵入山|打通交通线|打回去|杀回去|发起冲锋|发动攻势|夺下|进攻|攻击|攻占|攻打|反攻|围攻|猛攻|总攻|强攻|主攻|攻取|攻克|攻下|进击|围[歼剿堵]|合围|歼灭|突击|剿灭|清剿|拿下|打[下击向进到过]|收复|夺回|夺取|进军|反击|出击|占领|北上|追击|推进|消灭|开打|封锁|堵截|^打|攻$|秋季攻势|发起攻势|以攻代守|争取主动/,
 keep:/沿用原案|保持部署|照原计划|维持原状|按原计划执行|按原计划行事|不作调整|维持|保持现有部署|保持原部署|自行|照旧|不变|按原计划|按原案|继续执行|继续观察|听凭|放权|静观|暂缓行动|不干预|照原报|按原报存档|交由前线处置/
}
const moving=/调往|开往|进驻|调至|转移|移师|调到|前往|调去|驻扎|调防/
// 人名、番号由档案识别。其余文字须能完整拆成游戏地名、军令用语和修饰语。
// 先检查原文，再处理否定句，不能把无关的半句剔除后继续拟令。
const places=[...W.cities.map(c=>c.name),...W.zones,...Object.values(W.atlas).flatMap(Object.keys),
 '朝鲜边境','中朝边境','朝鲜','鸭绿江','关外','辽沈','平津','北京','江南','淮海','鄂西北','豫南','皖中','皖北','平汉线南段','大别山','黄河渡口','淮河渡口','豫皖','陕南','陕北','关中','苏北','苏中','沂蒙山','鲁西南','石门','大连','旅顺','旅大']
const terms=[
 '关内 山海关 东三省 东北三省 大撤退 全员',
 // 兵力、力度和行军方式只修饰明确的行动，不单独生成调兵令或战斗加成。
 '重兵 重兵集团 大军 大部队 大兵团 优势兵力 绝对优势兵力 优势火力 全部兵力 兵力优势 主力部队 主力兵团 精锐 精兵 精兵强将 精锐之师 精锐部队 精锐兵力 生力军 火力',
 '抽调 调遣 集合 汇集 动用 使用 用 派出 出动 投入 尽遣 率 率领 亲率 发动 发起 倾力 倾全力 倾尽全力 举全军之力 倾全军之力 举全国之力 倾全国之力 倾巢出动 全军出动',
 '大举 大规模 猛烈 强力 强行 奋力 奋勇 拼死 誓死 竭力 全速 星夜 连夜 即刻 迅猛 全力地 迅速地 有序地 有计划地 有组织地 分批次 分阶段 分梯次 分头 逐次 依次 悉数 统统 安全 交替掩护',
 '驻地 当地 本城 本部 执行 实行 采取 推行 时 亲自 亲赴 亲临 强令',
 '缺额 我建议 建议 准予 同意 他们的 战区内 一下子 让他们 全力以赴 兵力不足 耗损 伤亡惨重 尽快 这里的 往回 立马 断然 彻底 以此为重 为主 眼下 马上 给咱们 再让 原计划 仓廪 守路 山路 运输机 联络网 保证 残兵 要塞 前哨 江防 城池 第一线 地带 地点 收缩一下 先行 全面展开 才能 转为 组织 由其 恢复 建立 车队',
 '将士们 战士们 战士 官兵们 北方 南方 部属 第二道 第一道 下一道 有序 本地 再次 赶快 加强防御 牢牢守住 各路大军 集中兵力 各战区 继续保持 现行 命 各级 我方 速令 调集 派遣 现命 就地 抓紧 驻扎在 现驻 不要再 原地不动',
 '麻烦 请求 请你 请派 请让 我想 打算 希望 有劳 给我 你们 你 他 他们 先让 那边 这里 这边 手下 所部 一部 好 赶忙 决心 就 得 也 都 务求 立刻 就近 死命 来 切勿 任何 休息几天 几天 一周 一阵子 暂停 坚决不 主动 逐步 全线 迅即 狠狠 集结 兵力 再行 疲惫 累了 休息休息 一会儿 再说 一口气 一口 粮秣 后勤 武器装备 粮食弹药 人员物资 架设',
 '拨发装备 增拨军需 慰劳部队 补足缺额 收容 调动 运送 送些 送去 多送些 送点 送一批 送一些 就地征集 紧缩开支 加征军粮 秋季攻势 发起攻势 守路保站 以攻代守 保护 稳守 寸土不让 保留建制 电慰 缩短战线 收拢 设法突围 撤向 保全 转向 攻势 反击 准备 争取主动 交给 开展 查明情况',
 '追兵 指定 跨区 邻区 分路 交由 处置 沿途 依托 待援 现有 护路 新占 展开 兵站 山口 江岸 港站 交通要道 道路 枢纽 外围 市区 两翼 据险 前沿 突出部 南线 北线 西线 东线 平汉线 津浦线 平绥线 徐蚌线 锦沈 鲁中 浙赣 陇海线 破袭 伤兵 抢运 分批 航次 先运 入山 余部 南 北 东 西 冬粮 冬装 弹药库 粮弹 一切 尽量 牢牢 原地 原定 退路 粮道 赶赴',
 '请命令 命令 下令 指示 通令 通知 传令 督促 让 给 派人 派员 派 遣 调 着 令 请 务必 必须 把 要 立即 迅速 火速 速 赶紧 尽早 全力 尽力 集中 全面 坚决 加紧 大力 加强 优先 暂时 暂且 先 再 只 重点 严加 严密 严格 适当 谨慎',
 '本周 这周 当前 目前 现在 继续 保持 转入 改为 改成 改 还是 而是 但是 但 只需 按照 依照 遵照 沿用 沿着 从 向 往 到 在 对 于 由 沿 至 以 将 的 其 该 这一 这份 那份 这次 上周 上次 此次 我 我军 全部 所有 各 各个 一下 一带 一线 一些 一批 一股 一支 一点 多些 更多 好好 休息一下 吧 了 和 与 并 及 以及 同时',
 '不得 不能 不许 不准 不要 不再 不必 别再 别 勿 停止 取消 禁止 免于 拒绝 避开 绕开 绕过 不碰 放弃 不 打 守 攻 撤',
 '各部 各军 各路 全军 主力 兵团 军队 部队 部 军 兵 士兵 弟兄们 弟兄 兄弟们 兄弟 官兵 将士 全体 兵马 人马 前线 前方 敌后 守军 驻军 友军 预备队 机动部队 援军 后方 战区 方向 周边 附近 地区 市 省 城 城市 要地 据点 阵地 战线 战场 防线 防务 防区 城防 防御工事 工事 堡垒 交通线 铁路 车站 渡口 沿线 门户 国军 敌军 敌人 敌方 共军 解放军 残部 敌 敌情 情报 敌踪 斥候 去向 动向 潜伏 渗透 特务 间谍 探子',
 '将领 主官 军官 司令 军长 兵团司令 指挥官 地方 实力派 军心 人心 士气 实力 有生力量 部署 方针 行动 计划 处理 决断 决定 安排 战略 大局 静观其变 按兵不动 待命 就位 陆续 完成 案',
 '军需 军费 军粮 公粮 粮草 粮饷 粮食 给养 物资 装备 武器 弹药 补给 钱粮 经费 款项 资金 兵员 人员 伤员 官员 眷属 海上 台海 部分 增加 军饷 补充兵 新兵 补训团 番号 重新 建制',
 '原报 战报 军报 报告 捷报 伤亡 损失 歼敌数 歼敌 全歼 战果 名册 数字 实数 虚报 瞒报 谎报 冒功 吃空饷 查 存档'
].join(' ').split(' ')
const words=[...new Set([...places,...terms])].sort((a,b)=>b.length-a.length)
const vocabulary=new RegExp([...Object.values(rules).map(r=>r.source),moving.source,...words].join('|'),'gu')
// 仅将这些固定短语视为强调语气。保留句中的「不要」「不得」等真正的否定词。
const emphasis=/不(?:惜|计)(?:一切|任何)?(?:代价|伤亡|损失)|不顾(?:一切|伤亡|损失)|不遗余力|不分昼夜/g
const normalize=text=>text.normalize('NFKC').replace(/\s/g,'').replace(/黑龙江省?/g,'黑龙江')
 .replace(/山海关以?内/g,'关内').replace(/撤退回/g,'撤回').replace(/撤守/g,'撤退')
 .replace(/调[回入](?=关内)/g,'撤回')
function identify(text,t,units){
 if(typeof text!=='string'||text.length>160)return {invalid:true,act:null}
 const raw=normalize(text).replace(emphasis,'全力')
 if(raw.length<2||raw.length>160||!/^[\p{Script=Han}0-9,。;、!]+$/u.test(raw)||/请问|是否|能否|能不能|如何|怎么|如果|假如|请教|为什么|什么|吗|呢|是不是|要不要|([\p{Script=Han}]{1,8})\1\1/u.test(raw))return {invalid:true,act:null}
 const content=D.identify(raw,t,units).rest
 const unknown=content.replace(vocabulary,'').replace(/[,。;、!]/g,'')
 const denied=[]
 const clean=raw.replace(/(?:避开|绕[开过]|不碰)[^,。;!但是改只先而]*/g,'')
   .replace(/不要再?|不能|不得|不准|不许|不必|禁止|(?<!大)别再?|不再|停止|取消|拒绝|勿|不(?!变|干预|动|让)/g,'#')
   .replace(/#([^,。;、!但是改只先而]*)/g,(_,part)=>{denied.push(part);return ''})
 const {people,rest,premature,enemy}=D.identify(clean,t,units)
 const cities=W.cities.filter(c=>rest.includes(c.name))
 let city=cities[0]
 if(!city&&/黑龙江/.test(clean))city=W.byName.哈尔滨
 if(!city&&/朝鲜|中朝|鸭绿江/.test(clean))city=W.byName.丹东
 // “从东北撤回华北”是一道撤退令。只在有明确撤退方向时容许起点、终点跨区。
 const inward=/(?:[往到至向]|[撤退][回守入]|回防|转进|撤退)(?:山海关|关内|华北|平津|北平|北京|天津|唐山|秦皇岛|承德)/.test(rest)
 const area=clean.replace(/东三省|关外|辽沈/g,'东北').replace(/鄂西北|豫南|皖[中北]|平汉线南段|大别山|黄河渡口|淮河渡口|豫皖/g,'中原').replace(/陕南|陕北|关中/g,'西北').replace(/苏北|苏中|沂蒙山|鲁西南/g,'华东').replace(/石门/g,'华北')
 const zones=W.regions.filter(z=>area.includes(z))
 const zone=zones[0]||city?.zone||W.regions.find(z=>Object.keys(W.atlas[z]).some(n=>clean.includes(n)))||(/关内|山海关/.test(clean)?'东北':/平津|北京/.test(clean)?'华北':/江南|淮海/.test(clean)?'华东':null)
 // 先合并单个军令中的复合用语，仍要检查同一句中是否另有第二项行动。
 const clause=rest.replace(/转移(?=[^,。;、!]*[到至回入向往]关内)/g,'撤退').replace(/[,。;、!]/g,'')
 const action=clause
   .replace(/拨发补充兵|补充兵员|补充现有部队/g,'紧急征补')
   .replace(/撤往台湾|撤到台湾|撤去台湾|增派运输机/g,'转运')
   .replace(/稳住军心|稳住各部|准许自行联络/g,'安抚')
   .replace(/以攻代守|调兵入山|打通交通线|打通徐蚌线/g,'进攻')
   .replace(/撤向出海口/g,'撤退')
   .replace(/焦土(?:政策)?(?:撤退|后撤|收缩)|(?:撤退|后撤|收缩)(?:时)?(?:执行|实行|采取)?焦土(?:政策)?/g,'焦土')
 const matches=Object.keys(rules).filter(a=>rules[a].test(action))
 if(city&&action.replace(/退守/g,'').includes('守'+city.name)&&!matches.includes('hold'))matches.push('hold')
 if(city&&action.includes('攻'+city.name)&&!matches.includes('push'))matches.push('push')
 if(people.length&&moving.test(action))matches.push('move')
 const retreat=['pull','scorch'].includes(matches[0])&&withdrawal.test(clause)
 const crossing=retreat&&inward&&zone==='东北'
 // 「不要进攻，重兵进攻延安」前后抵触。「不要进攻，转入防御」仍可按后一项执行。
 const conflict=denied.some(part=>clean.includes(part)&&rules[matches[0]]?.test(part))
 const ambiguous=conflict||matches.length>1||people.length>1||cities.length>1||
   zones.length>1&&!(crossing&&zones.length===2&&zones.includes('华北'))||
   !!(city&&zones.length&&city.zone!==zone&&!(crossing&&city.zone==='华北'))
 const invalid=!!unknown||!clean||ambiguous||matches.length!==1||enemy||
   (/关内|山海关/.test(rest)&&!retreat)||
   (retreat&&/(?:撤退|撤|退|转进)[往到回至向守入](?:东北|关外|东三省|辽沈)/.test(rest))||
   (!city&&!zone&&!people.length&&/^[攻打守撤]+$/.test(action))||
   (matches[0]!=='ship'&&/台湾|台海/.test(clean))
 return {act:invalid?null:matches[0],zone,city,uid:people[0],premature,invalid,ambiguous,retreat,inward}
}
function parse(s,text,online){
 const reject=()=>({error:G.address(s,refusal)})
 if(typeof text!=='string'||text.length>160)return reject()
 text=normalize(text)
 if(online!==undefined&&(typeof online!=='string'||!Object.hasOwn(intents,online)))return reject()
 // 即使在线判定把手令归为战区部署，也不能把守备部改派回大陆或按旧番号重建。
 if(s.evac){
   const island=/胡[琏璉]|台湾防卫司令部|第二编练司令部|金门防卫司令部/.test(text)
   const corps=/(?<!四野)第(?:十二|12)兵团/.test(text)&&!G.live(s).some(u=>u.name==='第十二兵团')&&
     G.islandGuard(s).changes.some(e=>e.name==='第十二兵团')
   if(island||corps)return {error:'胡琏所部正在重组，暂不可调遣。'}
 }
 if(/(?:不|别|禁止|取消|暂缓|免于|拒绝|停止|阻止|不要).{0,6}(?:枪毙|枪决|处决)/.test(text.replace(/\s/g,'')))return {error:'已暂缓军法令。如需改发其他命令，请单独拟写。'}
 const info=identify(text,s.t,s.units)
 if(!info.city&&/大连|旅顺|旅大/.test(text))return {error:'旅大为苏军驻地。辽西沿海可调动的据点有秦皇岛、葫芦岛和锦州。'}
 if(info.premature)return {error:'该番号尚未启用。请查阅部队名册，或用主官姓名拟令。'}
 if(info.invalid||info.ambiguous||!info.act)return reject()
 // 在线判定只能确认输入中确实存在的行动，不能覆盖玩家手令或创造指令。
 if(online!==undefined&&online!==info.act)return reject()
 const {city,uid}=info,u=s.units[uid]
 if(s.log.some(a=>a.ruling?.ok&&text.includes(a.ruling.leader)))return {error:'原主官已被处决，请按现任主官或部队番号拟令。'}
 // 旧姓名仍可查原战报，但不能借旧姓名把手令发给重建后的副职。
 if(u&&info.act!=='audit'&&text.includes(W.roster[uid][1])&&u.leader!==W.roster[uid][1]){
   return {error:'原主官已'+W.officerFate({leader:W.roster[uid][1]})+'，请按现任主官或部队番号拟令。'}
 }
 if(uid>=W.firstCorps&&u?.joined==null)return {error:(W.local(uid)?'该地方部队':'该兵团')+'尚未报到。请按本周部队名册拟令。'}
 if(info.act==='execute'){
   if(!u||!u.n||u.red)return {error:'军法令须点名一位现役国军主官或其番号。'}
   return {o:G.executionOrder(u)}
 }
 let act=info.act
 if(act==='sweep'||act==='conscript'||act==='supervise'){
   const stationed=city&&G.live(s).filter(v=>v.loc===city.id)
   const who=u||(uid==null&&stationed?.length===1?stationed[0]:null)
   if(!who||!who.n||who.red)return {error:'请点名一位现役国军主官，或写明只有一支驻军的城市。'}
   if(city&&city.id!==who.loc||info.zone&&G.region(who)!==info.zone)return {error:'只能在本部驻地执行。'}
   const o=G.direct(who,act),error=G.validate(s,o)
   return error?{error}:{o}
 }
 if(act==='scorch'){
   if(uid!=null||!W.regions.includes(info.zone))return {error:'焦土撤退须指定一个战区。'}
   const o={...G.strategy('pull',info.zone,'焦土撤退','战区收缩四周，仅本周撤出的驻地执行焦土政策'),scorch:true}
   if(info.zone==='东北'&&info.retreat)o.withdrawNE=true
   const error=G.validate(s,o)
   return error?{error}:{o}
 }
 if(['rebuild','levy','draft'].includes(act)){
 const wave=G.relief(s,uid)
 const o=wave?.choices.find(c=>c.act===act)
 if(!o)return {error:'本周无相应名额。部队缺员严重时，补训处会呈报征补或重建方案。'}
 if(act!=='draft')o.rebuildId=wave.dead.i
 return {o}
 }
 if(act==='audit'){
 const b=G.briefing(s)
 const pending=s.log.flatMap(a=>a.dispatches||[]).filter(r=>r.checked==null)
 const claim=/捷报|全歼/.test(text)&&pending.find(r=>r.kind==='annihilation')
 const z=info.zone||claim?.z||(b.choices.some(c=>c.act==='audit')?b.z:null)||pending[0]?.z||b.z
 return {o:G.auditOrder(s,z,uid)}
 }
 if(act==='trust'&&u&&(!u.n||u.red))return {error:'该部已不在国军现役序列。'}
 const z=(act==='ship'&&info.zone==='台湾'?null:info.zone)||(u?G.region(u):G.briefing(s).z)
 if(u&&!['trust'].includes(act)){
 if(!['push','move','pull','hold','rest'].includes(act))return {error:'请以战区名义部署，或从将领档案选择本部可执行的手令。'}
 if(info.retreat&&G.outsidePass(u)){
   if(!u.n||u.red)return {error:'该部已不在国军现役序列。'}
   if(info.zone&&info.zone!=='东北'&&info.zone!==G.region(u)&&!info.inward)return {error:'该部未驻扎在指定战区。'}
   const next=city&&!info.inward&&city.id!==u.loc?city.id:G.withdrawalStep(s,u)
   if(next==null)return {error:'该部通往关内的退路已断，请先打通交通线。'}
   const o=G.direct(u,'move',next)
   o.withdrawNE=true
   o.title=u.leader+' · 撤至'+W.cities[next].name
   return {o}
 }
 if(['push','move','pull'].includes(act)&&!city)return {error:'点名调动时，请写明相邻城市。'}
 if(['rest','hold'].includes(act)&&city&&u.loc!==city.id)act='move'
 return {o:G.direct(u,act==='push'?'strike':['move','pull'].includes(act)?'move':'guard',city?.id)}
 }
 if(!W.regions.includes(z))return {error:'该地不设陆战区。调动人员时可使用「转运赴台」。'}
 const o=G.strategy(act,z)
 if(info.retreat&&info.zone==='东北'){
   o.withdrawNE=true
   o.title='东北撤军'
   o.desc='沿己方交通线逐站撤向关内，改令即止'
 }
 if(act==='push'&&city){
 o.target=city.id;o.title='向'+city.name+'方向进攻'
 if(G.fortress(city))o.desc='进攻风险极高，签发前须复核'
 }
 return {o}
}
return {identify,parse,refusal,intents,normalize}
})(typeof module!='undefined'?require('./world'):World,typeof module!='undefined'?require('./campaign'):Game)
if(typeof module!='undefined')module.exports=Orders
