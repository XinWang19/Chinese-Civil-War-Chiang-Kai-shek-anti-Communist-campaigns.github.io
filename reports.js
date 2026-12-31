// 前线来电与参谋部复核。内部兵力、伤亡以千人计，兵力图和名册以万人显示。
// 战斗始终使用 u.n，只有呈给玩家的兵力才计入未报损失。
const Reports = ((W) => {
  const pending = r => r.checked == null
  const confidence = ctrl => ctrl >= 80 ? '较可信' : ctrl >= 50 ? '宜互证' : '须慎信'
  const sum = values => values.reduce((a,b) => a+b, 0)
  // 原班主官用档案号查名册。换将后另存发报人，旧电不会随现任改署。
  const signedBy = u => u?.face==null ? {} : {leader:u.leader,face:u.face}
  // 只读撤销番号的那一封电。旧档按当时的署名补显，不能从今天的名册倒查主官。
  function fallen(a) {
    const rows=[]
    for (const r of a?.dispatches||[]) {
      if ((!r.destroyed && r.kind!=='wiped') || r.who==null || W.pla(r.who)) continue
      const [name,leader]=W.roster[r.who]
      const deputy=a.ruling?.ok && a.ruling.who===r.who ? a.ruling : null
      const officer={who:r.who,name:r.sender||name,leader:r.leader||deputy?.next||leader,face:r.face??deputy?.nextFace,place:r.place}
      // 早期存档没有去向，上一版则把尚未区分的投降者一律记为逃跑。
      const fate=W.officerFate(officer)
      const legacy=!r.fate || (r.fate==='逃跑' && fate==='投降')
      rows.push({...officer,fate:legacy?fate:r.fate,legacy})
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

  // 发报随机数独立于战斗。每封电文只在结算时生成一次，随存档保存。
  function weekly(s) {
    const dispatches = []
    let seed = (s.seed ^ Math.imul(s.t+1, 0x9e3779b9)) >>> 0
    function roll() {
      seed = (seed + 0x6d2b79f5) >>> 0
      let a = Math.imul(seed ^ seed >>> 15, seed | 1)
      a ^= a + Math.imul(a ^ a >>> 7, a | 61)
      return ((a ^ a >>> 14) >>> 0) / 4294967296
    }
    function file(u, city, kind, own, enemy, disorder) {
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
      dispatches.push({
        who:u.i, sender:u.name, ...signedBy(u), z:city.zone, place:city.name, kind, ctrl, loss, hit,
        ...(disorder && !destroyed ? {disorder} : {}),
        ...(destroyed ? {destroyed:true,fate:W.officerFate(u)} : {}),
        actual:{loss:own, hit:enemy}
      })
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
        ctrl:u?.ctrl??null,enemy:enemyName,loss:0,hit:before,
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
  return {strength,mapStrength,strengthLabel,confidence,reinforce,weekly,hasPending,audit,totals,fallen,recordedFate}
})(typeof module!=='undefined'?require('./world'):World)
if (typeof module !== 'undefined') module.exports = Reports
