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
  return {strength,mapStrength,strengthLabel,confidence,reinforce,weekly,claim,reappearance,hasPending,audit,totals,fallen,recordedFate}
})(typeof module!=='undefined'?require('./world'):World)
if (typeof module !== 'undefined') module.exports = Reports
