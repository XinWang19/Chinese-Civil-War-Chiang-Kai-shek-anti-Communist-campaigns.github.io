// 前线来电与参谋部复核。内部兵力、伤亡以千人计，兵力图和名册以万人显示。
// 战斗始终使用 u.n，只有呈给玩家的兵力才计入未报损失。
const Reports = ((W) => {
  const D=typeof module!=='undefined'?require('./designations'):Designations
  const pending = r => r.checked == null
  const confidence = ctrl => ctrl >= 80 ? '较可信' : ctrl >= 50 ? '宜互证' : '须慎信'
  const sum = values => values.reduce((a,b) => a+b, 0)
  // 原班主官用档案号查名册。换将后另存发报人，旧电不会随现任改署。
  const signedBy = u => u?.face==null ? {} : {leader:u.leader,face:u.face}
  // 只读撤销番号的那一封电。旧档按当时的署名补显，不能从今天的名册倒查主官。
  function fallen(a,frame) {
    const rows=[],usedExcuses=new Set()
    for (const r of a?.dispatches||[]) {
      if ((!r.destroyed && r.kind!=='wiped') || r.who==null || W.pla(r.who)) continue
      const [,leader]=W.roster[r.who]
      const deputy=a.ruling?.ok && a.ruling.who===r.who ? a.ruling : null
      const officer={who:r.who,name:r.sender||D.at(r.who,a.t??0),leader:r.leader||deputy?.next||leader,face:r.face??deputy?.nextFace,place:r.place}
      // 早期存档没有去向，上一版则把尚未区分的投降者一律记为逃跑。
      const fate=W.officerFate(officer)
      const legacy=!r.fate || (r.fate==='逃跑' && fate==='投降')
      // 旧档没有末电，限用该周末有记录的驻军，排除战后才报到的部队。空串表示当时未指责友军。
      const relief=r.relief??(a.board&&frame?.t===a.t+1&&!frame.estimated?
        reliefWire(frame,officer,W.byName[r.place],r.kind,a.undo?.seed?.[0],a):'')
      const excuse=lossExcuse(a,r,officer.name,usedExcuses)
      rows.push({...officer,fate:legacy?fate:r.fate,legacy,...(relief?{relief}:{}),...(excuse?{excuse}:{})})
    }
    return rows
  }
  // 重建和名册优先采用覆没周的结论。只有没有这封电文的早期旧档才按姓名判断。
  function recordedFate(s,u) {
    const report=s.log.find(a=>a.t===u.wiped)
    return fallen(report).find(d=>d.who===u.i && d.leader===u.leader)?.fate || W.officerFate(u)
  }
  function strength(u) {
    if (!u.n || u.red) return u.n
    return Math.min(u.base, u.n + sum(Object.values(u.gaps || {})))
  }
  // 旧图和实时地图共用同一档估数。1 仅表示“不足一万”，不记录敌军实数。
  function mapStrength(u) {
    const n = strength(u)
    if (!u.red || !n) return n
    return n < 10 ? 1 : Math.round(n/10)*10
  }
  function strengthLabel(u, compact=false) {
    const n = mapStrength(u)
    if (!u.red) return n/10+'万'
    // 已探明的敌军也只显示兵力量级，不能用前后两次精确读数反推战果。
    if (n < 10) return compact ? '<1万' : '不足1万'
    return '约'+n/10+'万'
  }
  function reinforce(u, n) {
    u.n = Math.min(u.base, u.n+n)
    // 补员使账面满编时，抵掉无法再列入名册的空额，防止下次受损又算回来。
    let excess = u.n + sum(Object.values(u.gaps || {})) - u.base
    for (const z in u.gaps) {
      if (excess <= 0) break
      const drop = Math.min(excess, u.gaps[z])
      u.gaps[z] -= drop
      excess -= drop
    }
  }

  function sample(seed){
    let a = Math.imul(seed ^ seed >>> 15, seed | 1)
    a ^= a + Math.imul(a ^ a >>> 7, a | 61)
    return ((a ^ a >>> 14) >>> 0) / 4294967296
  }
  // 用周初种子和来电次序单独抽取措辞，不影响战斗、虚报数字或其他来电。
  function heavyLosses(r,t,seed,index){
    const draw=sample(seed^Math.imul(t+1,0x85ebca6b)^Math.imul(index+1,0xc2b2ae35))
    return draw<.2+.4*(100-r.ctrl)/100
  }
  // 只认当周已具名的接战，不从今日名册、隐蔽部队或战后实数倒推。
  const attackLine=/^(.+?)(?:由[^，]+出击|在城内发动突袭)，(攻占|未能攻下)(.+)。$/
  // 未查明番号时的战区猜测，不能作为敌军主官重新现身的证据。
  const suspected={东北:'林彪',华北:'聂荣臻',西北:'彭德怀',中原:'刘伯承',华东:'粟裕',华南:'林彪',西南:'刘伯承'}
  function humanWave(a,r){
    const city=W.byName[r.place]
    let contact,cutoff
    for(const line of a.lines||[]){
      const m=line.match(attackLine)
      if(!m)continue
      const [,enemy,result,place]=m
      const direct=place===r.place
      const closed=r.kind==='wiped'&&result==='攻占'&&city?.links.includes(W.byName[place]?.id)
      if(!direct&&!closed)continue
      const leader=D.reportedEnemy({enemy},a.t)?.leader
      if(!leader)continue
      if(direct){
        if(result==='攻占'||r.kind==='defend')return '共军'+leader+'部发动人海战术，'
        contact=leader
      }else cutoff=leader
    }
    // 入关急电和追击记录有独立的部队档案号。只取同城的记录。
    const action=a.pursuits?.find(d=>d.place===r.place&&d.taken)||
      (a.crossing?.place===r.place?a.crossing:null)
    if(action&&W.pla(action.who))return '共军'+W.roster[action.who][1]+'部发动人海战术，'
    const leader=contact||cutoff||suspected[city?.zone||r.z]
    return leader?'据推测，系共军'+leader+'部发动的人海战术。':'共军使用人海战术，'
  }
  // 战区为覆没呈辩。以下都是电文里的说辞，不是战场判定或核查结论。
  const excuses={
    battle:[
      (a,r)=>humanWave(a,r)+'前队甫退，后队又至。我部弹药打尽，实非官兵作战不力。',
      '共军乘夜穿插，沿途割断电话线。突围命令送到时，最后一条出路已被封死。',
      '阵地上空浓雾不散，地面联络布板无法辨认。几次空投，粮弹多落敌手。',
      '共军冒用友军电台呼号，连发两道相反的调令。各部奉令转进，反遭分割。',
      '后方送到的子弹与前线枪械口径不合。守军空有整箱弹药，竟无一发可用。',
      '共军换穿我军制服，混入收容队伍。及至查明，指挥所已遭内外夹攻。'
    ],
    attack:[
      (a,r)=>humanWave(a,r)+'先佯退诱我深入，再从两翼反扑。原报敌情与实况相差悬殊。',
      '向导误认岔路，前卫已与共军接火，炮队尚在数十里外，未能协同。',
      '出发前侦察机报称敌已远遁，哪知共军主力隐伏沿途，专候我军通过。'
    ],
    wear:[
      '沿途收容站接连迁移，掉队官兵无处报到。各部名册虽空，实非临阵溃散。',
      '粮秣车队久候不至，官兵分头觅食。待到奉令集合，已找不到原定的收容地点。'
    ]
  }
  function lossExcuse(a,r,name,used){
    // 按当周番号或原定编制判断，不以后台实有人数泄露瞒报的损失。
    if(W.local(r.who)||(!/[兵军]团$/.test(name)&&W.roster[r.who][3]<50))return ''
    const pool=r.kind==='wear'?excuses.wear:
      ['barrier','capture','repelled'].includes(r.kind)?excuses.attack:excuses.battle
    // 只用原报中的周次、档案号和报损数。重看、核查和读取旧档时保持原话。
    const draw=sample(Math.imul((a.t??0)+1,0x85ebca6b)^Math.imul(r.who+1,0x27d4eb2d)^Math.imul((r.loss??0)+1,0xc2b2ae35))
    // 单封战报损失已达十万，优先归咎于人海战术。同周各部尽量不重复。
    const start=r.loss>=100?0:Math.floor(draw*pool.length)
    let line=pool[start]
    for(let i=1;i<pool.length&&used.has(line);i++)line=pool[(start+i)%pool.length]
    used.add(line)
    return typeof line==='function'?line(a,r):line
  }
  // 旧怨只影响守军末电的措辞。按在任主官双向匹配，副职接任后不继承。
  const rivalries=[
    ['黄百韬','邱清泉'],['杜聿明','孙立人'],['杜聿明','邱清泉'],['邱清泉','李弥'],
    ['阎锡山','傅作义'],['阎锡山','卫立煌'],['胡宗南','马步芳'],['白崇禧','程潜']
  ]
  const reliefChance=.4
  function reliefWire(s,u,city,kind,seed,archive){
    if(!city||!['wiped','rout','defend','sweep'].includes(kind))return ''
    if(u.loc!=null&&u.loc!==city.id)return ''
    if(!city.links.length||city.links.some(k=>!s.red[k]))return ''
    // 城破时本城可以已经易手。沿交通线越过封锁的邻城，只取恰好两程外的友军。
    const ring=new Set(city.links.flatMap(k=>W.cities[k].links))
    ring.delete(city.id)
    for(const k of city.links)ring.delete(k)
    const who=u.i??u.who
    const nearby=s.units.filter(v=>v.i!==who&&v.i!==archive?.arrival?.who&&!v.red&&v.n>0&&
      ring.has(v.loc)&&!s.red[v.loc]&&W.cities[v.loc].zone!=='台湾')
    if(!nearby.length)return ''
    const name=v=>archive?D.at(v.i,archive.t):v.name
    const rivals=nearby.filter(v=>u.face==null&&v.face==null&&
      rivalries.some(([a,b])=>(u.leader===a&&v.leader===b)||(u.leader===b&&v.leader===a)))
    if(rivals.length)return '守军末电指称，'+rivals.map(v=>name(v)+'主官'+v.leader+'见死不救').join('，')+'。'
    // 每支覆没部队只抽一次，不随友军数提高概率，也不消耗战斗或虚报的随机数。
    const draw=sample(seed^Math.imul((archive?.t??s.t)+1,0x9e3779b9)^Math.imul(who+1,0x27d4eb2d))
    if(draw>=reliefChance)return ''
    const v=nearby[Math.floor(draw/reliefChance*nearby.length)]
    return '守军末电称，'+v.leader+'的'+name(v)+'救援不力。'
  }
  function repulse(r,droveOff=false){
    return (r.kind==='defend'||r.kind==='sweep'||droveOff)&&!r.disorder&&!r.destroyed&&r.hit>0
  }
  // 只采信原电之后玩家能看到的名册和具名战况。按指挥员全名核对，不凭同姓、
  // 共享番号或后台残部数下结论。按本局现存的周报重查，回档自然撤去未来的批注。
  function reappearance(s,r,a,visible){
    if(r.kind!=='annihilation'||s.t<=a.t+1)return null
    const leader=D.reportedEnemy(r,a.t)?.leader
    if(!leader)return null
    for(let i=s.log.length-1;i>=0;i--){
      const b=s.log[i]
      if(b.t<=a.t)continue
      // 周初图就是上一周结算后的可见态势，不能把发报当周的接触当成反证。
      if(b.t>a.t+1&&b.board?.army?.some(([id,,red,,,,,,officer])=>
        red&&(officer||W.roster[id]?.[1])===leader))return b.t
      if(b.renames?.some(d=>d.red&&d.leader===leader)||
         (b.crossing&&W.roster[b.crossing.who]?.[1]===leader)||
         b.dispatches?.some(d=>d.kind==='annihilation'&&D.reportedEnemy(d,b.t)?.leader===leader))return b.t+1
      // 有些接战当周即告失联，没有留在下一张周初图。只认电文中能唯一辨认的番号。
      for(const line of b.lines||[]){
        const name=line.match(attackLine)?.[1]||line.match(/^(.+?)进驻.+，当地守备撤离。$/)?.[1]||
          line.match(/^.+?守军击退潜伏的(.+)。$/)?.[1]
        if(name&&D.reportedEnemy({enemy:name},b.t)?.leader===leader)return b.t+1
      }
    }
    return s.units.some(u=>u.red&&u.leader===leader&&visible(s,u))?s.t:null
  }
  // 旧档按周初记录补显原电口吻。核查伤亡与事后更正主官消息分别处理。
  function claim(r,a,index,again=null){
    if(r.kind==='annihilation'){
      const surname=D.reportedEnemy(r,a.t)?.leader[0]
      return surname?surname+'匪据称已被击毙'+(again?'（不实）':'')+'。':''
    }
    const heavy=r.heavyLosses??(repulse(r)&&heavyLosses(r,a.t,a.undo?.seed?.[0]??0,index))
    return heavy?'共军死伤惨重。':''
  }
  // 专报正文照录事实，战区另附一电。只随相应的战局事件出现，不能按日历预报城池得失。
  const victoryNotes={
    xuan:'职部先头部队到达宣化店时，友军尚在途中。此次进剿首功，请查各军报到时刻，自可明了。',
    zhang:'张家口车站钟楼上第一面国旗，系职部所插。报社所摄照片，旗旁三人姓名另电呈报。',
    advance:'各路捷电中，职部所克城镇有数处重列友军名下。事关官兵荣誉，恳请逐一厘正。',
    yanIn:'职部已派专人拓取宝塔山下各处题字，随同战利品送呈。此次犁庭扫穴，陕北大局谅可底定。',
    counter:'此次克复，职部前锋仍由上次撤出之城门入城。前案所议处分，似可准予以功抵过。'
  }
  const setbackNotes={
    reversal:'前此各路伸展过速，今将突出各点一律取齐。新图所示，正合开战之初预定部署。',
    yanOut:'前次进驻延安，旨在捣毁匪巢。此项任务早经完成，空城一座，原无久守之必要。',
    shimen:'石门一地，往昔须我分兵守护三路。今此项负担，已移交匪方。',
    jinan:'济垣守军牵制匪军多日，已收迟滞之效。最后一电所请增援，现可免议。',
    jiaodong:'胶东沿海守备任务至此告一段落。今后青、烟两港情形，拟请海军在海面代为观察。',
    jinzhou:'锦州既已停止接车，关内援军即可就近使用。兵力调度，反较从前为便。',
    liaoshen:'关外各军久牵匪之主力，已为关内争得布防时间。若专以所余城池计其成败，殊欠公允。',
    suxian:'徐、蚌两处今可分头作战，毋庸再受一线牵掣。至两军如何会合，容另案呈核。',
    xuzhou:'徐州原为各路会师之地。今各路既已分头行动，自无再守会师地点之必要。',
    pingjin:'平津两地防务均已结束。嗣后华北战况，拟由尚有电台之各部径报。',
    river:'芜湖一段改采机动防御。前呈江防图上连续之红线，请于该处暂改虚线。',
    nanjing:'呈请将公报原稿「南京失守」四字，改为「首都卫戍部队掩护各机关转移，任务完毕」。',
    taiyuan:'太原孤城久守，早逾原定期限。今日城防虽告结束，前此多守之日，似应一并叙功。',
    wuhan:'三镇防务向来苦于隔江指挥。现各部已脱离市区，江面船只不足一节，毋庸再催。',
    shanghai:'为保全全市工商，职部不忍使繁华之区久罹炮火。撤出市区一节，拟请据此发表。',
    northwest:'西安、兰州两处兵站业经归并。新站设于何处，俟查明两站人员下落再报。',
    guangzhou:'前电所称「各机关均已安全撤离」，系就关防印信而言。职员到达情形，尚在查催。',
    chongqing:'山城各机关现已化整为零，分途转进。前令各部到渝报到一节，拟请即予撤销。'
  }
  const fieldNotes={
    capture:[
      '职部入城在先，友军来电在先。叙功时请以入城时刻为准。',
      '城头第一面军旗系何部所插，当地父老均可作证。',
      '各路尚在会商进攻日期，职部已在城内点验仓库。',
      '沿途父老争相引路，足见此间人心早已归附。',
      '此番进军之速，连奉派随军采访之记者亦未及赶上。',
      '职部所请奖旗一面，拟在新克城内举行授旗典礼。'
    ],
    annihilation:[
      '此役匪军成建制就歼，实为开战以来所罕见。请准将合围经过通令各军观摩。',
      '各路报捷虽多，最后堵口实系职部。此次首功，似已无庸再议。',
      '俘供该部精锐尽集于此。经此一役，该匪纵能再起，亦须另招人马。',
      '叙功名册已由专差送呈。战俘及缴获清册，因数目浩繁，容后补报。',
      '职部请将该匪番号自敌情表内永予注销，以彰此次肃清之彻底。'
    ],
    defend:[
      '匪来时漫山遍野，退时三五成群。职部拟请嘉奖第一线官兵。',
      '据俘供，匪军闻调来此作战，沿途即有逃亡。',
      '匪军遗尸甚多，因天色已晚，尚未逐一清点。',
      '此次战果，前报仅就阵前所见而言。匪方抬走者，尚未计入。',
      '各营请奖电纷至，职部已严令每连暂报一人。',
      '据俘供，匪所恃之精锐尽折于此。三个月内，谅无力再犯。'
    ],
    repelled:[
      '此次出击原在试探虚实，匪既开火，我军目的已达。',
      '为免以有用之兵争一时之地，职部已相机停止攻击。',
      '攻势暂告一段落，俟匪军离开工事，再与之决战。',
      '职部有意留此一隙，诱匪出而就我。'
    ],
    rout:[
      '为免守军受一城之束缚，职部已改取外线作战。',
      '前报坚守原地，系指昨晚发电之时。今晨情形已有进步，部队已能自由转进。',
      '此次让出市区，意在诱匪深入。诱敌一节，现已办到。',
      '为求兵力集中，职部已主动缩短正面。原守各点，拟俟战机成熟一举恢复。',
      '各部转进甚速，沿途联络站未及赶设。确切位置容后补报。',
      '城防任务业经结束，职部现改负收容各部之责。',
      '匪虽得城，亦须分兵守城。此消彼长，于我未始无利。',
      '前方所报「退却」二字，系译电有误，应作「转进」。'
    ],
    scatter:[
      '阵地仍在我手。点名未到各员，拟暂列在外服勤。',
      '各部现采分散配置，故集合点名一时未能齐全。',
      '防线并未缩短，惟各哨间隔较前稍宽。',
      '官兵离队者多系外出觅食，拟俟开饭时再点一次名。'
    ]
  }
  // 周末发报日期依次为 1946 至 1949 年。每项的两个数分别用于普通来电和重大战报。
  const praise=[[28,72],[23,62],[12,38],[7,26]]
  const soften=[[6,21],[9,29],[17,53],[32,78]]
  function fieldTone(r,a){
    if(r.destroyed||r.kind==='wiped')return
    if(r.disorder==='失散')return r.loss?'scatter':undefined
    if(r.kind==='rout'||r.kind==='repelled')return r.kind
    if(r.disorder||a.notices?.includes('失守 · '+r.place))return
    if(r.kind==='capture'||r.kind==='annihilation')return r.kind
    if(r.hit>0&&['defend','sweep'].includes(r.kind))return 'defend'
  }
  // 历周电报按时间正序取词，不写回存档。同一周只选一件事，未抽中不再逐封重抽。
  // 只读原报与公开的城池得失，核查、战后解密和未来战况均不改变原话。
  function phrasing(log){
    const result=new Map(),lastUsed=new Map()
    for(let i=log.length-1;i>=0;i--){
      const a=log[i],t=a.t??0,year=t<26?0:t<78?1:t<130?2:3
      let best
      for(const d of a.bulletins||[]){
        const note=victoryNotes[d.id]||setbackNotes[d.id]
        if(!note||best&&(!d.urgent||best.item.urgent))continue
        best={item:d,note,win:!!victoryNotes[d.id],major:true}
      }
      if(!best){
        const gone=new Set((a.dispatches||[]).filter(r=>r.destroyed||r.kind==='wiped').map(r=>r.who))
        for(const r of a.dispatches||[]){
          if(gone.has(r.who))continue
          const tone=fieldTone(r,a)
          if(!tone)continue
          const win=['capture','annihilation','defend'].includes(tone)
          const weight=Math.max(r.loss||0,r.hit||0)
          const major=!!W.byName[r.place]?.major||tone==='annihilation'||weight>=10
          const score=(major?100:0)+Math.min(weight,99)
          if(!best||score>best.score)best={item:r,tone,win,major,score}
        }
      }
      if(!best)continue
      const {item,note,win,major,tone}=best
      const seed=(a.undo?.seed?.[0]??0)^Math.imul(t+1,0x27d4eb2d)
      const chance=(win?praise:soften)[year][+major]
      if(sample(seed^0x6935d4cb)*100>=chance)continue
      if(note){result.set(item,note);continue}
      const pool=fieldNotes[tone]
      // 近八周用过的说法暂不再用。若同类电报过密，宁可只报数字。
      const fresh=pool.filter(line=>!lastUsed.has(line)||t-lastUsed.get(line)>8)
      if(!fresh.length)continue
      const line=fresh[Math.floor(sample(seed^0x314ac09b)*fresh.length)]
      lastUsed.set(line,t)
      result.set(item,line)
    }
    return result
  }
  // 发报随机数独立于战斗。每封电文只在结算时生成一次，随存档保存。
  function weekly(s) {
    const dispatches = []
    const openingSeed=s.seed
    let seed = (openingSeed ^ Math.imul(s.t+1, 0x9e3779b9)) >>> 0
    function roll() {
      seed = (seed + 0x6d2b79f5) >>> 0
      return sample(seed)
    }
    function file(u, city, kind, own, enemy, disorder, droveOff=false) {
      const ctrl = u.ctrl
      const risk = (100-ctrl)/100
      let loss = own, hit = enemy
      // 控制度既影响失实概率，也影响夸报和瞒报的幅度。
      if (roll() < risk) {
        const mode = roll()
        if (own && (mode < .75 || kind === 'wear' || kind === 'wiped')) {
          loss -= Math.ceil(own * (.2 + .8*risk) * (.35 + roll()*.65))
        }
        if (!disorder && kind !== 'wear' && kind !== 'wiped' && (!own || mode >= .25)) {
          hit += Math.ceil((enemy+2) * risk * (.5+roll()*1.5))
        }
      }
      // 收容站能核对大致缺额。仍允许瞒报，不能把大批失散报成毫无损失。
      if (disorder) loss=Math.max(loss,Math.ceil(own/2))
      // 撤销番号时总部清点全周减员。城破无路、接战或行军耗尽兵力也会触发。
      // 只校正该部尚未归档的本周损失，不重掷战果，也不追改前几周的电报。
      const destroyed = !u.red && own > 0 && (kind === 'wiped' || u.n === 0)
      if (destroyed) {
        for (const r of dispatches) {
          if (r.who === u.i) r.loss = r.actual.loss
        }
        // 千人向下取整，最后一笔至多少报 3%，且不超过两千人。
        loss = Math.max(loss, own - Math.min(2, Math.floor(own * 3 / 100)))
      } else if (loss < own && u.n > 0) {
        u.gaps ??= {}
        u.gaps[city.zone] = (u.gaps[city.zone] || 0) + own-loss
      }
      const r={
        who:u.i, sender:u.name, ...signedBy(u), z:city.zone, place:city.name, kind, ctrl, loss, hit,
        ...(disorder && !destroyed ? {disorder} : {}),
        ...(destroyed ? {destroyed:true,fate:W.officerFate(u),relief:reliefWire(s,u,city,kind,openingSeed)} : {}),
        actual:{loss:own, hit:enemy}
      }
      if(repulse(r,droveOff)){
        r.heavyLosses=heavyLosses(r,s.t,openingSeed,dispatches.length)
      }
      dispatches.push(r)
    }
    function defense(defenders, before, city, kind, enemy, weights=before) {
      // 用接战前的有效参战人数，累计取整防止战果重复。溃兵不领同城友军的战果。
      const total = sum(weights)
      let men = 0, credited = 0
      defenders.forEach((v,i) => {
        men += weights[i]
        const share = total ? Math.round(enemy * men / total) : 0
        const disorder=weights[i]===0 ? (kind==='rout'?'溃退':'失散') : undefined
        file(v, city, kind, before[i]-v.n, share-credited,disorder)
        credited = share
      })
    }
    // 报称全歼的数字包括失踪者。核查前不公布残部的去向。
    function annihilation(u,city,target,before,outcome,enemyName=target.name) {
      dispatches.push({
        who:u?.i??null,sender:u?.name,...signedBy(u),z:city.zone,place:city.name,kind:'annihilation',
        ctrl:u?.ctrl??null,enemy:enemyName,enemyLeader:target.leader,
        ...(enemyName!==target.name?{enemyUnit:target.name}:{}),loss:0,hit:before,
        actual:{loss:0,hit:before-target.n,outcome}
      })
    }
    return {dispatches, file, defense, annihilation}
  }

  const matches = (r, o) => o.reviewId != null ? r.who === o.reviewId : r.z === o.z
  const hasPending = (s, o) => s.log.some(a => a.dispatches?.some(r => pending(r) && matches(r,o)))
  function audit(s, o, week) {
    const review = {count:0, discrepancies:0, missed:0, excess:0, weeks:[]}
    for (const a of s.log) {
      let found = false
      for (const r of a.dispatches || []) {
        if (!pending(r) || !matches(r,o)) continue
        r.checked = week
        review.count++
        found = true
        const missed = r.actual.loss - r.loss, excess = r.hit - r.actual.hit
        if (missed || excess) review.discrepancies++
        review.missed += missed
        review.excess += excess
        const u = s.units[r.who]
        if (u?.gaps) delete u.gaps[r.z]
      }
      if (found && a.t !== week) review.weeks.push(a.t)
    }
    return review
  }
  // 旧存档的历史战报不重新生成。原电不改写，只有核查后或终局才展示实数。
  function totals(a, end=false) {
    const result = {loss:0, hit:0, pending:0, discrepancies:0}
    if (!a.dispatches) return {...result, loss:a.loss || 0}
    for (const r of a.dispatches) {
      const known = end || !pending(r)
      const numbers = known ? r.actual : r
      result.loss += numbers.loss
      result.hit += numbers.hit
      if (!known) result.pending++
      else if (numbers.loss!==r.loss || numbers.hit!==r.hit) result.discrepancies++
    }
    return result
  }
  return {strength,mapStrength,strengthLabel,confidence,reinforce,weekly,claim,phrasing,reappearance,hasPending,audit,totals,fallen,recordedFate}
})(typeof module!=='undefined'?require('./world'):World)
if (typeof module !== 'undefined') module.exports = Reports
