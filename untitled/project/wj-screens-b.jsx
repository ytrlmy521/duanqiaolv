// wj-screens-b.jsx — Report · Detail · History · Reshoot

function Screen5Report() {
  const { C, F, M, gradeColor, StatusBar, NavBar, TabBar, ScoreBar, ConfBadge, TierBadge, MetaLabel, ChevronRight } = window;
  const score = 79;
  const dims = [
    { label: '拼角工艺', score: 72 },
    { label: '喷涂润泽', score: 85 },
    { label: '五金品质', score: 80 },
    { label: '型材诚意', score: 74 },
    { label: '密封胶条', score: 66 },
    { label: '排水设计', abstained: true },
  ];
  // tier scale marker position
  const markerPct = score; // 0-100 maps directly

  return (
    <div style={SCREEN('#FFFFFF')}>
      <StatusBar />
      <NavBar title="检测报告" sub="客厅推拉主窗 · 06-10"
        right={<svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{ cursor: 'pointer' }}><path d="M10 13V3M6.5 6L10 2.5 13.5 6" stroke={C.ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M4 11v5a1 1 0 001 1h10a1 1 0 001-1v-5" stroke={C.ink} strokeWidth="1.7" strokeLinecap="round"/></svg>} />

      {/* white hero — score is the hero */}
      <div style={{ padding: '12px 24px 20px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <div style={{ marginBottom: 6 }}><MetaLabel>综合评分</MetaLabel></div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
              <span style={M(64, 700, C.ink, { letterSpacing: '-3px', lineHeight: 0.9 })}>{score}</span>
              <span style={M(18, 500, C.text3, { letterSpacing: '-1px' })}>/100</span>
            </div>
          </div>
          <div style={{ textAlign: 'right', paddingBottom: 4 }}>
            <TierBadge tier="良好" size="lg" />
            <div style={{ marginTop: 8 }}><ConfBadge level="高" /></div>
          </div>
        </div>

        {/* precision grade scale */}
        <div style={{ marginTop: 22, position: 'relative' }}>
          <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: '50%', background: '#F0C9C9' }}/>
            <div style={{ width: '19%', background: '#F6E0B8' }}/>
            <div style={{ width: '15%', background: '#BFD6FB' }}/>
            <div style={{ width: '16%', background: '#C5CAD2' }}/>
          </div>
          {/* marker */}
          <div style={{ position: 'absolute', top: -3, left: `${markerPct}%`, transform: 'translateX(-50%)' }}>
            <div style={{ width: 3, height: 14, background: C.ink, borderRadius: 2 }}/>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            {[['较差','0'],['一般','50'],['良好','70'],['卓越','85']].map(([t,v],i) => (
              <span key={i} style={M(9.5, 600, C.text3, { letterSpacing: '0.04em' })}>{v} {t}</span>
            ))}
            <span style={M(9.5, 600, C.text3)}>100</span>
          </div>
        </div>

        {/* one-line conclusion + range aux */}
        <div style={{ marginTop: 18, background: C.bgPage, borderRadius: 12, padding: '13px 15px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ width: 4, alignSelf: 'stretch', background: C.accent, borderRadius: 2, flexShrink: 0 }}/>
          <div>
            <div style={F(13.5, 500, C.text1, { lineHeight: 1.6 })}>整体可靠，五金与喷涂表现突出；拼角胶线偏粗、密封胶条转角轻微塌陷，是后续值得关注的两处。</div>
            <div style={{ marginTop: 7 }}><span style={M(10.5, 600, C.text3)}>评分区间 75–83 · 6 图 · 5 项已测 · 1 项待补</span></div>
          </div>
        </div>
      </div>

      {/* dimensions */}
      <div style={{ flex: 1, padding: '0 16px', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <MetaLabel>分项明细</MetaLabel>
          <span style={M(10, 600, C.text3)}>绿 ≥80 · 黄 60–79 · 红 &lt;60</span>
        </div>
        <div style={{ background: C.bgCard, borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft }}>
          {dims.map((d, i) => {
            const last = i === dims.length - 1;
            const gc = d.abstained ? C.text3 : gradeColor(d.score);
            return (
              <div key={i} style={{ padding: '13px 15px', borderBottom: last ? 'none' : `1px solid ${C.divider}`, display: 'flex', alignItems: 'center', gap: 13, cursor: 'pointer' }}>
                <span style={F(13.5, 500, d.abstained ? C.text3 : C.text1, { width: 60, flexShrink: 0 })}>{d.label}</span>
                {d.abstained ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, height: 6, borderRadius: 3, border: `1px dashed ${C.borderStrong}` }}/>
                    <span style={M(10.5, 600, C.amber)}>待补拍</span>
                  </div>
                ) : (
                  <>
                    <ScoreBar score={d.score} color={gc} height={6} />
                    <span style={M(13, 700, gc, { width: 24, textAlign: 'right' })}>{d.score}</span>
                  </>
                )}
                <ChevronRight size={11} />
              </div>
            );
          })}
        </div>

        <div style={{ height: 14 }}/>
        <div style={{ background: C.ink, borderRadius: 14, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}>
          <span style={F(15, 600, '#fff')}>查看逐项证据</span>
          <ChevronRight color="#fff" size={13} />
        </div>
      </div>

      <TabBar active="scan" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
function Screen6ReportDetail() {
  const { C, F, M, gradeColor, StatusBar, NavBar, ScoreBar, TierBadge, ConfBadge, MetaLabel } = window;

  function ScoredCard({ d }) {
    const gc = gradeColor(d.score);
    return (
      <div style={{ background: C.bgCard, borderRadius: 16, marginBottom: 14, overflow: 'hidden', border: `1px solid ${C.border}`, boxShadow: C.shadowCard }}>
        {/* header */}
        <div style={{ padding: '15px 16px 13px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={M(10, 700, C.text3, { letterSpacing: '0.1em' })}>{d.code}</span>
              <span style={F(15.5, 700, C.ink)}>{d.label}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
              <span style={M(22, 700, gc, { letterSpacing: '-0.5px' })}>{d.score}</span>
              <span style={M(11, 500, C.text4)}>/100</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ScoreBar score={d.score} color={gc} height={6} />
            <ConfBadge level={d.conf} />
          </div>
        </div>

        {/* evidence image with highlight + magnifier */}
        <div style={{ position: 'relative', margin: '0 16px', height: 168, background: 'linear-gradient(135deg,#D6DAE1,#C2C8D2)', borderRadius: 12, overflow: 'hidden' }}>
          <svg width="100%" height="168" viewBox="0 0 311 168" preserveAspectRatio="xMidYMid slice">
            <rect x="40" y="18" width="231" height="132" rx="3" fill="#C8CDD6" stroke="#AEB5C2" strokeWidth="1.5"/>
            <line x1="155" y1="18" x2="155" y2="150" stroke="#AEB5C2" strokeWidth="1.5"/>
            <line x1="40" y1="84" x2="271" y2="84" stroke="#AEB5C2" strokeWidth="1.5"/>
            {/* measured corner highlight */}
            <rect x={d.box[0]} y={d.box[1]} width={d.box[2]} height={d.box[3]} fill="rgba(220,56,56,0.1)" stroke={C.red} strokeWidth="2" rx="2"/>
            {/* leader line to magnifier */}
            <line x1={d.box[0]+d.box[2]} y1={d.box[1]} x2="250" y2="40" stroke={C.red} strokeWidth="1.2" strokeDasharray="3 2"/>
          </svg>
          {/* magnifier detail */}
          <div style={{ position: 'absolute', top: 14, right: 14, width: 70, height: 70, borderRadius: 35, overflow: 'hidden', border: `2.5px solid #fff`, boxShadow: '0 4px 12px rgba(0,0,0,0.25)', background: '#BFC5CF' }}>
            <svg width="70" height="70" viewBox="0 0 70 70">
              <rect width="70" height="70" fill="#C2C8D2"/>
              <path d="M10 50 L50 10 L60 20" stroke="#9098A6" strokeWidth="7" fill="none"/>
              <path d="M14 48 L48 14" stroke={C.red} strokeWidth="3" strokeDasharray="4 3"/>
            </svg>
          </div>
          <div style={{ position: 'absolute', bottom: 10, left: 10, background: 'rgba(13,17,23,0.6)', padding: '3px 9px', borderRadius: 6 }}>
            <span style={M(9.5, 600, '#fff', { letterSpacing: '0.06em' })}>{d.imgLabel}</span>
          </div>
        </div>

        {/* measurement data row */}
        <div style={{ display: 'flex', margin: '13px 16px 0', gap: 8 }}>
          {d.metrics.map((m, i) => (
            <div key={i} style={{ flex: 1, background: C.bgPage, borderRadius: 10, padding: '9px 11px' }}>
              <div style={M(9.5, 600, C.text3, { marginBottom: 4, letterSpacing: '0.04em' })}>{m[0]}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                <span style={M(15, 700, m[2] || C.ink)}>{m[1]}</span>
                {m[3] && <span style={M(9.5, 500, C.text3)}>{m[3]}</span>}
              </div>
            </div>
          ))}
        </div>

        {/* one-line conclusion: 现状 + 影响 */}
        <div style={{ margin: '13px 16px 16px', display: 'flex', gap: 9, alignItems: 'flex-start' }}>
          <div style={{ width: 4, alignSelf: 'stretch', background: gc, borderRadius: 2, flexShrink: 0, opacity: 0.5 }}/>
          <span style={F(13, 500, C.text1, { lineHeight: 1.65 })}>{d.conclusion}</span>
        </div>
      </div>
    );
  }

  function AbstainCard({ d }) {
    return (
      <div style={{ borderRadius: 16, marginBottom: 14, border: `1.5px dashed ${C.borderStrong}`, background: C.bgCard, padding: '16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
          <span style={M(10, 700, C.text3, { letterSpacing: '0.1em' })}>{d.code}</span>
          <span style={F(15.5, 700, C.text2)}>{d.label}</span>
          <span style={{ ...M(10, 600, C.amber), background: C.amberLight, padding: '2px 8px', borderRadius: 6, marginLeft: 'auto' }}>待补拍</span>
        </div>
        <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start', marginBottom: 13 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: C.amberLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 2L1 17h18L10 2z" stroke={C.amber} strokeWidth="1.7" fill="none" strokeLinejoin="round"/><path d="M10 8v4" stroke={C.amber} strokeWidth="1.8" strokeLinecap="round"/><circle cx="10" cy="14.3" r="1" fill={C.amber}/></svg>
          </div>
          <span style={F(13, 500, C.text2, { lineHeight: 1.65 })}>{d.reason}</span>
        </div>
        <div style={{ height: 42, background: C.accent, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, cursor: 'pointer' }}>
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><path d="M4 6a1.5 1.5 0 011.5-1.5h1L7.5 3h3l1 1.5h1A1.5 1.5 0 0115 6v6.5a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 013 12.5V6z" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinejoin="round"/><circle cx="9" cy="9" r="2.2" stroke="#fff" strokeWidth="1.5"/></svg>
          <span style={F(13.5, 600, '#fff')}>补拍{d.label}解锁评分</span>
        </div>
      </div>
    );
  }

  const cards = [
    { code: 'D4', label: '拼角工艺', score: 72, conf: '高', box: [55, 26, 96, 92], imgLabel: 'CORNER · 拼角特写',
      metrics: [['胶线宽度','0.8','#0D1117','mm'], ['标准','≤0.5','#1F9D63','mm'], ['阶梯感','轻微','#C77700','']],
      conclusion: '胶线略粗于优秀标准，目测无阶梯错位。现状不影响使用，但长期密封均匀性略逊于一线工艺。' },
    { code: 'D3', label: '喷涂润泽', score: 85, conf: '中', box: [80, 30, 150, 90], imgLabel: 'OVERALL · 整窗正面',
      metrics: [['橘皮纹理','细腻','#1F9D63',''], ['表面均匀','优','#1F9D63',''], ['色差','无','#1F9D63','']],
      conclusion: '倒影清晰、橘皮纹细腻均匀，喷涂质感达到高端水准，长期耐候与观感俱佳。' },
  ];
  const abstain = { code: 'D9', label: '型材断面', reason: '未采集型材断面图位，无法测量壁厚与隔热条材质。补拍后可解锁壁厚、隔热条两项评分。' };

  return (
    <div style={{ ...SCREEN(), height: 940 }}>
      <StatusBar />
      <NavBar title="逐项证据" sub="9 维度 · 5 项已测 · 1 项待补" back />
      <div style={{ padding: '6px 20px 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <MetaLabel tick>每项给出测量值与证据位置</MetaLabel>
      </div>
      <div style={{ flex: 1, padding: '10px 16px 20px', overflow: 'hidden' }}>
        {cards.map((c, i) => <ScoredCard key={i} d={c} />)}
        <AbstainCard d={abstain} />
        <div style={{ textAlign: 'center', padding: '2px 0 6px' }}>
          <span style={F(13, 500, C.accent, { cursor: 'pointer' })}>展开其余 4 个维度</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
function Screen7History() {
  const { C, F, M, gradeColor, StatusBar, NavBar, TabBar, TierBadge, MetaLabel, ChevronRight } = window;
  const records = [
    { label: '客厅推拉主窗', tier: '良好', score: 79, date: '2026-06-10', imgs: 6 },
    { label: '主卧内开内倒', tier: '一般', score: 61, date: '2026-05-28', imgs: 4 },
    { label: '书房上悬窗',   tier: '卓越', score: 91, date: '2026-04-15', imgs: 6 },
  ];
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="检测记录" right={<svg width="19" height="19" viewBox="0 0 20 20" fill="none" style={{ cursor: 'pointer' }}><circle cx="9" cy="9" r="6.5" stroke={C.ink} strokeWidth="1.7"/><path d="M14 14l3.5 3.5" stroke={C.ink} strokeWidth="1.9" strokeLinecap="round"/></svg>} />

      {/* aggregate strip */}
      <div style={{ margin: '6px 16px 16px', background: C.bgCard, borderRadius: 14, padding: '14px 18px', display: 'flex', alignItems: 'center', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, flexShrink: 0 }}>
        {[['3','已检测窗户','次'],['77','平均评分','分'],['1','待补拍','项']].map(([n,l,u],i) => (
          <React.Fragment key={i}>
            {i>0 && <div style={{ width: 1, height: 30, background: C.border, margin: '0 14px' }}/>}
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                <span style={M(20, 700, C.ink, { letterSpacing: '-0.5px' })}>{n}</span>
                <span style={M(10, 500, C.text3)}>{u}</span>
              </div>
              <div style={F(11, 500, C.text2, { marginTop: 2 })}>{l}</div>
            </div>
          </React.Fragment>
        ))}
      </div>

      {/* filter chips */}
      <div style={{ padding: '0 16px 14px', display: 'flex', gap: 8, flexShrink: 0 }}>
        {['全部','卓越','良好','一般','较差'].map((t,i) => (
          <span key={t} style={{ ...F(12.5, i===0?600:500, i===0?'#fff':C.text2), background: i===0?C.ink:C.bgCard, border: `1px solid ${i===0?C.ink:C.border}`, padding: '6px 13px', borderRadius: 9, cursor: 'pointer' }}>{t}</span>
        ))}
      </div>

      <div style={{ flex: 1, padding: '0 16px', overflow: 'hidden' }}>
        <div style={{ marginBottom: 11 }}><MetaLabel>共 3 条记录</MetaLabel></div>
        {records.map((r, i) => {
          const t = C.tiers[r.tier]; const gc = gradeColor(r.score);
          return (
            <div key={i} style={{ background: C.bgCard, borderRadius: 15, padding: 14, marginBottom: 11, display: 'flex', gap: 14, alignItems: 'center', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, cursor: 'pointer' }}>
              <div style={{ width: 56, height: 56, borderRadius: 13, background: t.bg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <span style={M(21, 700, t.text, { letterSpacing: '-1px', lineHeight: 1 })}>{r.score}</span>
                <span style={F(9, 600, t.sub, { marginTop: 3 })}>{r.tier}</span>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={F(15, 600, C.text1, { marginBottom: 5 })}>{r.label}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={M(11, 600, C.text3)}>{r.date}</span>
                  <span style={{ width: 3, height: 3, borderRadius: 2, background: C.text4 }}/>
                  <span style={M(11, 500, C.text3)}>{r.imgs} 图</span>
                </div>
              </div>
              <ChevronRight />
            </div>
          );
        })}
      </div>
      <TabBar active="history" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
function Screen8Reshoot() {
  const { C, F, M, StatusBar, NavBar, TabBar } = window;
  const missing = [
    { slot: 'SECTION',  label: '型材断面', tip: '对准窗框侧面截面，距离约 30cm', unlocks: ['型材壁厚','隔热条材质'] },
    { slot: 'DRAINAGE', label: '排水区域', tip: '拍摄窗框底部排水孔，确保完整入镜', unlocks: ['排水设计'] },
  ];
  const totalUnlocks = missing.reduce((a, m) => a + m.unlocks.length, 0);

  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="补全检测" back />

      {/* positive incentive header */}
      <div style={{ margin: '6px 16px 16px', background: C.ink, borderRadius: 16, padding: '18px 18px', position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
        <svg style={{ position: 'absolute', right: -6, bottom: -10, opacity: 0.5 }} width="120" height="120" viewBox="0 0 120 120" fill="none">
          {[...Array(6)].map((_,i)=><line key={i} x1="0" y1={i*22+8} x2="120" y2={i*22+8} stroke="rgba(255,255,255,0.05)" strokeWidth="1"/>)}
        </svg>
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M13 7H5V14h8V7z" stroke={C.accent} strokeWidth="1.6" strokeLinejoin="round"/><path d="M6.5 7V5a2.5 2.5 0 015 0v2" stroke={C.accent} strokeWidth="1.6" strokeLinecap="round"/></svg>
            <span style={M(11, 700, C.accent, { letterSpacing: '0.08em' })}>可解锁 {totalUnlocks} 项评分</span>
          </div>
          <div style={F(19, 700, '#fff', { letterSpacing: '-0.3px', lineHeight: 1.35 })}>再补 2 个角度<br/>让报告更完整</div>
          <div style={F(12.5, 400, 'rgba(255,255,255,0.55)', { marginTop: 7, lineHeight: 1.6 })}>当前为可选维度，补齐后将给出壁厚、隔热、排水的完整评分</div>
        </div>
      </div>

      <div style={{ flex: 1, padding: '0 16px', overflow: 'hidden' }}>
        {missing.map((m, i) => (
          <div key={i} style={{ background: C.bgCard, borderRadius: 15, marginBottom: 12, border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, padding: '15px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: C.bgSunk, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <WinGlyph s={24} color={C.text2} sw={1.6} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={F(15, 700, C.ink)}>{m.label}</span>
                  <span style={M(9.5, 700, C.text3, { letterSpacing: '0.08em' })}>{m.slot}</span>
                </div>
                <div style={F(12, 400, C.text2, { marginTop: 3 })}>{m.tip}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 12 }}>
              {m.unlocks.map(u => (
                <span key={u} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: C.accentLight, padding: '5px 11px', borderRadius: 8 }}>
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2.5 6l2.5 2.5 4.5-5" stroke={C.accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  <span style={M(11, 600, C.accent)}>{u}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* one-tap reshoot all + skip as link */}
      <div style={{ padding: '10px 16px 14px', flexShrink: 0 }}>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: '0 6px 16px rgba(31,111,235,0.28)' }}>
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none"><path d="M4 7a2 2 0 012-2h1l1-1.5h4L16 5h1a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinejoin="round"/><circle cx="11.5" cy="10.5" r="2.6" stroke="#fff" strokeWidth="1.6"/></svg>
          <span style={F(15.5, 600, '#fff')}>一键补拍全部</span>
        </div>
        <div style={{ textAlign: 'center', marginTop: 14 }}>
          <span style={F(13, 500, C.text3, { cursor: 'pointer' })}>暂不补拍，查看当前报告</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Screen 2b — 随手上传（局部评测入口）
// 用户只有 1-N 张图，无需凑齐三必拍，系统自动识别角度
function Screen2bUpload() {
  const { C, F, M, StatusBar, NavBar, MetaLabel, ChevronRight } = window;

  // Simulated uploaded images with auto-detected angle
  const uploads = [
    { detected: 'SECTION · 型材断面', dims: ['型材壁厚', '隔热条材质'], ok: true },
    { detected: 'CORNER · 拼角特写',  dims: ['拼角工艺'],              ok: true },
    { detected: '识别中…',             dims: [],                        ok: false },
  ];

  // dims unlockable from current uploads
  const unlocked = ['型材壁厚', '隔热条材质', '拼角工艺'];
  const locked   = ['喷涂润泽', '五金品质', '密封胶条', '排水设计', '整体比例'];

  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="随手上传" sub="系统自动识别角度" back
        right={<span style={F(12.5, 500, C.accent, { cursor: 'pointer' })}>切换全面检测</span>} />

      {/* explainer banner */}
      <div style={{ margin: '6px 16px 14px', background: C.accentLight, border: `1px solid ${C.accent}22`, borderRadius: 14, padding: '13px 15px', display: 'flex', gap: 12, alignItems: 'flex-start', flexShrink: 0 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: C.accent + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="8" stroke={C.accent} strokeWidth="1.7"/>
            <path d="M10 6v4" stroke={C.accent} strokeWidth="2" strokeLinecap="round"/>
            <circle cx="10" cy="13.5" r="1" fill={C.accent}/>
          </svg>
        </div>
        <div>
          <div style={F(13.5, 600, C.accentDark, { marginBottom: 3 })}>有几张传几张，仅评测看得到的</div>
          <div style={F(12, 400, C.accent + 'CC', { lineHeight: 1.6 })}>系统自动识别每张图的角度，只对有证据的维度出分，其余诚实弃权</div>
        </div>
      </div>

      {/* upload zone */}
      <div style={{ margin: '0 16px 14px', border: `1.5px dashed ${C.borderStrong}`, borderRadius: 16, minHeight: 88, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: 'pointer', padding: '18px 20px', flexShrink: 0 }}>
        <div style={{ width: 42, height: 42, borderRadius: 11, background: C.bgSunk, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
            <path d="M11 14V4M7 7l4-4 4 4" stroke={C.text2} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M4 16v1a2 2 0 002 2h10a2 2 0 002-2v-1" stroke={C.text2} strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
        </div>
        <div>
          <div style={F(14, 600, C.text1)}>点击选择 / 拖入图片</div>
          <div style={F(12, 400, C.text3, { marginTop: 2 })}>支持一次上传多张，JPG · PNG · HEIC</div>
        </div>
      </div>

      {/* uploaded images with auto-detected labels */}
      <div style={{ padding: '0 16px', flex: 1, overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 11 }}>
          <MetaLabel>已上传 {uploads.length} 张</MetaLabel>
          <span style={F(12, 500, C.accent, { cursor: 'pointer' })}>＋ 继续添加</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {uploads.map((u, i) => (
            <div key={i} style={{ background: C.bgCard, borderRadius: 13, padding: '12px 14px', display: 'flex', gap: 12, alignItems: 'center', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft }}>
              {/* thumbnail placeholder */}
              <div style={{ width: 56, height: 56, borderRadius: 10, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', flexShrink: 0, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <WinGlyph s={26} color="rgba(13,17,23,0.2)" sw={1.4} />
                <span style={{ ...M(9, 700, '#fff'), position: 'absolute', bottom: 4, left: 4, background: 'rgba(13,17,23,0.5)', padding: '1px 5px', borderRadius: 4 }}>{i + 1}</span>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                {/* detected angle badge */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: u.ok ? C.accentLight : C.bgSunk, padding: '3px 9px', borderRadius: 7, marginBottom: 6 }}>
                  {u.ok
                    ? <svg width="9" height="9" viewBox="0 0 10 10" fill="none"><circle cx="5" cy="5" r="4" fill={C.accent}/><path d="M2.5 5l2 2 3-3" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    : <span style={{ width: 7, height: 7, borderRadius: 4, background: C.text3, display: 'inline-block', animation: 'pulse 1.2s infinite' }}/>
                  }
                  <span style={M(10.5, 700, u.ok ? C.accent : C.text3, { letterSpacing: '0.04em' })}>{u.detected}</span>
                </div>
                {u.dims.length > 0 && (
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {u.dims.map(d => (
                      <span key={d} style={{ ...M(10, 600, C.green), background: C.greenLight, padding: '2px 7px', borderRadius: 5 }}>✓ {d}</span>
                    ))}
                  </div>
                )}
              </div>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ cursor: 'pointer', flexShrink: 0 }}>
                <path d="M12 4L4 12M4 4l8 8" stroke={C.text3} strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
          ))}
        </div>

        {/* what will / won't be evaluated */}
        <div style={{ background: C.bgCard, borderRadius: 13, padding: '13px 15px', marginTop: 12, border: `1px solid ${C.border}` }}>
          <div style={{ marginBottom: 10 }}><MetaLabel>本次可评测维度</MetaLabel></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {unlocked.map(d => (
              <span key={d} style={{ ...M(10.5, 600, C.green), background: C.greenLight, padding: '4px 10px', borderRadius: 6 }}>{d}</span>
            ))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {locked.map(d => (
              <span key={d} style={{ ...M(10.5, 600, C.text3), background: C.bgSunk, padding: '4px 10px', borderRadius: 6 }}>
                🔒 {d}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* CTA */}
      <div style={{ padding: '12px 16px 28px', flexShrink: 0 }}>
        <div style={{ height: 52, background: C.ink, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, cursor: 'pointer', boxShadow: C.shadowLift }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <path d="M3 9.5L7 13.5 17 5.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span style={F(15.5, 600, '#fff')}>开始局部评测</span>
        </div>
        <div style={{ textAlign: 'center', marginTop: 13 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
            <span style={F(12.5, 500, C.text2)}>切换为全面检测</span>
            <span style={F(12, 400, C.text3)}>（3 角度解锁综合总分）</span>
            <ChevronRight size={11} color={C.text3} />
          </span>
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.25} }`}</style>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Screen 5b — 局部评测报告（无总分 · 锁定态）
function Screen5bPartialReport() {
  const { C, F, M, gradeColor, StatusBar, NavBar, TabBar, ScoreBar, MetaLabel, ChevronRight } = window;

  const dims = [
    { label: '型材壁厚',   score: 78, conf: '高' },
    { label: '隔热条材质', score: 82, conf: '中' },
    { label: '拼角工艺',   score: 71, conf: '高' },
  ];
  const locked = ['喷涂润泽','五金品质','密封胶条','排水设计','整体比例','诚意指数'];
  const source = ['SECTION · 型材断面', 'CORNER · 拼角特写'];

  return (
    <div style={SCREEN('#FFFFFF')}>
      <StatusBar />
      <NavBar title="局部评测报告" sub="型材断面 + 拼角特写 · 2 张图"
        right={<svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{ cursor: 'pointer' }}><path d="M10 13V3M6.5 6L10 2.5 13.5 6" stroke={C.ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M4 11v5a1 1 0 001 1h10a1 1 0 001-1v-5" stroke={C.ink} strokeWidth="1.7" strokeLinecap="round"/></svg>} />

      {/* locked total score hero */}
      <div style={{ padding: '14px 22px 18px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div>
            <div style={{ marginBottom: 7 }}><MetaLabel>综合评分</MetaLabel></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* big lock */}
              <div style={{ width: 72, height: 72, borderRadius: 16, background: C.bgSunk, border: `1.5px dashed ${C.borderStrong}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <rect x="5" y="11" width="14" height="10" rx="2" stroke={C.text3} strokeWidth="1.8"/>
                  <path d="M8 11V7a4 4 0 018 0v4" stroke={C.text3} strokeWidth="1.8" strokeLinecap="round"/>
                </svg>
                <span style={M(9.5, 700, C.text3, { letterSpacing: '0.06em' })}>待解锁</span>
              </div>
              <div>
                <div style={F(13, 500, C.text2, { lineHeight: 1.6 })}>综合评分需要</div>
                <div style={F(13, 500, C.text2, { lineHeight: 1.6 })}>整窗 + 拼角 + 五金</div>
                <div style={F(13, 500, C.text2, { lineHeight: 1.6 })}>三个角度才能解锁</div>
              </div>
            </div>
          </div>
        </div>

        {/* source images used */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ marginBottom: 8 }}><MetaLabel tick>证据来源</MetaLabel></div>
          <div style={{ display: 'flex', gap: 8 }}>
            {source.map((s, i) => (
              <div key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: C.bgPage, border: `1px solid ${C.border}`, padding: '5px 10px', borderRadius: 8 }}>
                <div style={{ width: 26, height: 26, borderRadius: 6, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <WinGlyph s={14} color="rgba(13,17,23,0.3)" sw={1.2} />
                </div>
                <span style={M(10, 600, C.text2, { letterSpacing: '0.02em' })}>{s}</span>
              </div>
            ))}
          </div>
        </div>

        {/* unlock CTA inline */}
        <div style={{ background: C.ink, borderRadius: 12, padding: '13px 15px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
          <div>
            <div style={F(13.5, 600, '#fff', { marginBottom: 2 })}>补拍 3 张解锁综合评分</div>
            <div style={F(11.5, 400, 'rgba(255,255,255,0.5)')}>整窗正面 · 拼角特写 · 执手五金</div>
          </div>
          <div style={{ width: 34, height: 34, borderRadius: 9, background: C.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ChevronRight color="#fff" size={14} />
          </div>
        </div>
      </div>

      {/* evaluated dims */}
      <div style={{ flex: 1, padding: '0 16px', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <MetaLabel>已评测 {dims.length} 项</MetaLabel>
          <span style={M(10, 600, C.text3)}>绿 ≥80 · 黄 60–79 · 红 &lt;60</span>
        </div>

        <div style={{ background: C.bgCard, borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, marginBottom: 12 }}>
          {dims.map((d, i) => {
            const last = i === dims.length - 1;
            const gc = gradeColor(d.score);
            return (
              <div key={i} style={{ padding: '13px 15px', borderBottom: last ? 'none' : `1px solid ${C.divider}`, display: 'flex', alignItems: 'center', gap: 13, cursor: 'pointer' }}>
                <span style={F(13.5, 500, C.text1, { width: 68, flexShrink: 0 })}>{d.label}</span>
                <ScoreBar score={d.score} color={gc} height={6} />
                <span style={M(13, 700, gc, { width: 24, textAlign: 'right' })}>{d.score}</span>
                <ChevronRight size={11} />
              </div>
            );
          })}
        </div>

        {/* locked dims */}
        <div style={{ marginBottom: 8 }}><MetaLabel>待补拍维度（{locked.length} 项）</MetaLabel></div>
        <div style={{ background: C.bgCard, borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft }}>
          {locked.map((d, i) => (
            <div key={i} style={{ padding: '12px 15px', borderBottom: i < locked.length - 1 ? `1px solid ${C.divider}` : 'none', display: 'flex', alignItems: 'center', gap: 13 }}>
              <span style={F(13.5, 400, C.text3, { width: 68, flexShrink: 0 })}>{d}</span>
              <div style={{ flex: 1, height: 6, borderRadius: 3, border: `1px dashed ${C.border}` }}/>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: C.bgPage, padding: '3px 9px', borderRadius: 6 }}>
                <svg width="10" height="11" viewBox="0 0 12 14" fill="none">
                  <rect x="2" y="6" width="8" height="7" rx="1.5" stroke={C.text4} strokeWidth="1.4"/>
                  <path d="M4 6V4a2 2 0 114 0v2" stroke={C.text4} strokeWidth="1.4" strokeLinecap="round"/>
                </svg>
                <span style={M(10, 600, C.text3)}>待解锁</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <TabBar active="scan" />
    </div>
  );
}

Object.assign(window, { Screen5Report, Screen6ReportDetail, Screen7History, Screen8Reshoot, Screen2bUpload, Screen5bPartialReport });
