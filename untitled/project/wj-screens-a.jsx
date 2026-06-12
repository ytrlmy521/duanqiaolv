// wj-screens-a.jsx — Home · Collect(upload grid) · Capture · Measuring

const SCREEN = (bg = '#F2F3F5') => ({ width: 375, height: 812, background: bg, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' });

// window glyph used across screens
function WinGlyph({ s = 26, color = '#9AA0AD', sw = 1.5 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 28 28" fill="none">
      <rect x="3" y="3" width="22" height="22" rx="2" stroke={color} strokeWidth={sw}/>
      <line x1="14" y1="3" x2="14" y2="25" stroke={color} strokeWidth={sw}/>
      <line x1="3" y1="14" x2="25" y2="14" stroke={color} strokeWidth={sw}/>
    </svg>
  );
}

function Screen1Home() {
  const { C, F, M, gradeColor, StatusBar, TabBar, TierBadge, MetaLabel, ChevronRight, TickRule } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      {/* Brand header */}
      <div style={{ padding: '8px 20px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexShrink: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={F(26, 800, C.ink, { letterSpacing: '-0.8px' })}>窗鉴</span>
            <span style={M(10, 600, C.text3, { letterSpacing: '0.16em' })}>FENESTRA</span>
          </div>
          <div style={F(12, 500, C.text2, { marginTop: 3 })}>系统窗品质 · 精密量化检测</div>
        </div>
        <div style={{ width: 38, height: 38, background: C.bgCard, borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: C.shadowSoft, border: `1px solid ${C.border}` }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="3" stroke={C.ink} strokeWidth="1.6"/>
            <path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6L16 16M16 4l-1.4 1.4M5.4 14.6L4 16" stroke={C.ink} strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </div>
      </div>

      {/* Compact hero — graphite precision card */}
      <div style={{ margin: '0 16px 14px', background: C.ink, borderRadius: 18, padding: '20px 20px 18px', position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
        {/* tick grid motif */}
        <svg style={{ position: 'absolute', right: 0, top: 0, opacity: 0.5 }} width="150" height="150" viewBox="0 0 150 150" fill="none">
          {[...Array(8)].map((_, i) => <line key={'h'+i} x1="0" y1={i*20+10} x2="150" y2={i*20+10} stroke="rgba(255,255,255,0.05)" strokeWidth="1"/>)}
          {[...Array(8)].map((_, i) => <line key={'v'+i} x1={i*20+10} y1="0" x2={i*20+10} y2="150" stroke="rgba(255,255,255,0.05)" strokeWidth="1"/>)}
          <rect x="92" y="44" width="44" height="58" rx="2" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5"/>
          <line x1="114" y1="44" x2="114" y2="102" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5"/>
          <line x1="92" y1="73" x2="136" y2="73" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5"/>
        </svg>
        <div style={{ position: 'relative' }}>
          <div style={{ marginBottom: 10 }}><MetaLabel color="rgba(255,255,255,0.45)" tick>9 维度 · 毫米级测量</MetaLabel></div>
          <div style={F(20, 700, '#fff', { letterSpacing: '-0.4px', lineHeight: 1.3 })}>一拍辨好窗，工艺逐项量化</div>
          <div style={F(12.5, 400, 'rgba(255,255,255,0.55)', { marginTop: 6, lineHeight: 1.6 })}>拍摄或上传门窗照片，从拼角到密封逐项给出可追溯的客观评分</div>
        </div>
      </div>

      {/* Dual entry: shoot + upload */}
      <div style={{ padding: '0 16px 18px', display: 'flex', gap: 10, flexShrink: 0 }}>
        <div style={{ flex: 1.4, height: 52, background: C.accent, borderRadius: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: '0 6px 16px rgba(31,111,235,0.28)' }}>
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none"><path d="M4 7a2 2 0 012-2h1l1-1.5h4L16 5h1a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinejoin="round"/><circle cx="11.5" cy="10.5" r="2.6" stroke="#fff" strokeWidth="1.6"/></svg>
          <span style={F(15, 600, '#fff')}>拍照检测</span>
        </div>
        <div style={{ flex: 1, height: 52, background: C.bgCard, borderRadius: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, cursor: 'pointer', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="2.5" y="2.5" width="15" height="15" rx="2.5" stroke={C.ink} strokeWidth="1.6"/><circle cx="7" cy="7" r="1.6" fill={C.ink}/><path d="M3 14l4-3.5 3.5 3 3-2.5L17.5 14" stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" fill="none"/></svg>
          <span style={F(15, 600, C.ink)}>相册上传</span>
        </div>
      </div>

      {/* Recent checks — moved up, primary focus */}
      <div style={{ flex: 1, padding: '0 16px', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <MetaLabel>最近检测</MetaLabel>
          <span style={{ ...F(12.5, 500, C.accent), cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}>全部记录<ChevronRight color={C.accent} size={11}/></span>
        </div>
        {[
          { label: '客厅推拉主窗', tier: '良好', score: 79, date: '06-10', imgs: 6 },
          { label: '主卧内开内倒', tier: '一般', score: 61, date: '05-28', imgs: 4 },
        ].map((item, i) => {
          const gc = gradeColor(item.score);
          return (
            <div key={i} style={{ background: C.bgCard, borderRadius: 14, padding: 14, display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10, boxShadow: C.shadowSoft, border: `1px solid ${C.border}`, cursor: 'pointer' }}>
              <div style={{ width: 54, height: 54, background: C.bgSunk, borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <WinGlyph s={28} color={C.text3} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <span style={F(15, 600, C.text1)}>{item.label}</span>
                  <TierBadge tier={item.tier} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={M(12, 600, gc)}>{item.score}<span style={{ color: C.text3, fontWeight: 400 }}> 分</span></span>
                  <span style={{ width: 3, height: 3, borderRadius: 2, background: C.text4 }}/>
                  <span style={M(11, 500, C.text3)}>{item.imgs} 图 · {item.date}</span>
                </div>
              </div>
              <ChevronRight />
            </div>
          );
        })}
        {/* dimension credibility strip (replaces platform vanity stats) */}
        <div style={{ background: C.bgCard, borderRadius: 14, padding: '13px 16px', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, marginTop: 2 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={F(12.5, 600, C.text1)}>检测覆盖 9 项工艺维度</span>
            <TickRule width={54} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['型材','拼角','喷涂','五金','密封','排水','壁厚','隔热','比例'].map(t => (
              <span key={t} style={{ ...M(11, 600, C.text2), background: C.bgSunk, padding: '4px 9px', borderRadius: 6 }}>{t}</span>
            ))}
          </div>
        </div>
      </div>

      <TabBar active="home" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Screen 2 — 证据采集 grid: manual multi-angle / multi-photo upload
function Screen2Collect() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  const slots = [
    { code: 'OVERALL',  label: '整窗正面', req: true,  count: 2 },
    { code: 'CORNER',   label: '拼角特写', req: true,  count: 1 },
    { code: 'HARDWARE', label: '执手五金', req: true,  count: 1 },
    { code: 'SECTION',  label: '型材断面', req: false, count: 0 },
    { code: 'DRAINAGE', label: '排水区域', req: false, count: 0 },
    { code: 'SEAL',     label: '胶条转角', req: false, count: 0 },
  ];
  const reqDone = slots.filter(s => s.req && s.count > 0).length;
  const reqTotal = slots.filter(s => s.req).length;

  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="证据采集" sub={`6 个角度 · 已采集 ${slots.filter(s=>s.count>0).length}`} back
        right={<span style={F(13, 500, C.accent, { cursor: 'pointer' })}>说明</span>} />

      {/* progress summary */}
      <div style={{ margin: '6px 16px 16px', background: C.ink, borderRadius: 14, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
        <div style={{ position: 'relative', width: 44, height: 44, flexShrink: 0 }}>
          <svg width="44" height="44" viewBox="0 0 44 44" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="4"/>
            <circle cx="22" cy="22" r="18" fill="none" stroke={C.accent} strokeWidth="4" strokeLinecap="round" strokeDasharray={2*Math.PI*18} strokeDashoffset={2*Math.PI*18*(1-reqDone/reqTotal)}/>
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={M(12, 700, '#fff')}>{reqDone}/{reqTotal}</span>
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={F(14, 600, '#fff')}>必拍角度还差 {reqTotal - reqDone} 项</div>
          <div style={F(12, 400, 'rgba(255,255,255,0.55)', { marginTop: 2 })}>每个角度可拍摄或上传多张，取最清晰的一张参与测量</div>
        </div>
      </div>

      {/* angle grid */}
      <div style={{ flex: 1, padding: '0 16px', overflow: 'hidden' }}>
        <div style={{ marginBottom: 12 }}><MetaLabel>采集清单</MetaLabel></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {slots.map((s, i) => {
            const filled = s.count > 0;
            return (
              <div key={i} style={{
                height: 138, borderRadius: 14, position: 'relative', overflow: 'hidden', cursor: 'pointer',
                background: filled ? C.bgCard : C.bgCard,
                border: filled ? `1px solid ${C.border}` : `1.5px dashed ${C.borderStrong}`,
                boxShadow: filled ? C.shadowSoft : 'none',
                display: 'flex', flexDirection: 'column',
              }}>
                {filled ? (
                  <>
                    {/* thumbnail */}
                    <div style={{ flex: 1, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <WinGlyph s={34} color="rgba(13,17,23,0.22)" sw={1.6} />
                      {/* check */}
                      <div style={{ position: 'absolute', top: 8, right: 8, width: 20, height: 20, borderRadius: 10, background: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="11" height="8" viewBox="0 0 12 9" fill="none"><path d="M1 4.5l3 3 7-7" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                      {s.count > 1 && (
                        <div style={{ position: 'absolute', bottom: 8, left: 8, background: 'rgba(13,17,23,0.7)', borderRadius: 6, padding: '2px 7px' }}>
                          <span style={M(10, 600, '#fff')}>×{s.count}</span>
                        </div>
                      )}
                    </div>
                    <div style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={F(13, 600, C.text1)}>{s.label}</span>
                      <span style={{ ...M(10, 600, C.accent) }}>＋ 添加</span>
                    </div>
                  </>
                ) : (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 10 }}>
                    <div style={{ width: 38, height: 38, borderRadius: 19, background: C.bgSunk, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 3.5v11M3.5 9h11" stroke={C.text2} strokeWidth="1.8" strokeLinecap="round"/></svg>
                    </div>
                    <span style={F(13, 600, C.text1, { marginBottom: 3 })}>{s.label}</span>
                    <span style={M(9.5, 600, s.req ? C.amber : C.text3, { letterSpacing: '0.06em' })}>{s.req ? '必拍' : '可选'}</span>
                    <div style={{ display: 'flex', gap: 5, marginTop: 9 }}>
                      <span style={{ ...M(10, 600, C.text2), background: C.bgSunk, padding: '3px 8px', borderRadius: 5 }}>拍摄</span>
                      <span style={{ ...M(10, 600, C.text2), background: C.bgSunk, padding: '3px 8px', borderRadius: 5 }}>上传</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* sticky action */}
      <div style={{ padding: '12px 16px 26px', background: 'rgba(242,243,245,0.9)', backdropFilter: 'blur(10px)', borderTop: `1px solid ${C.border}`, flexShrink: 0 }}>
        <div style={{ height: 52, background: reqDone === reqTotal ? C.accent : C.borderStrong, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: reqDone === reqTotal ? '0 6px 16px rgba(31,111,235,0.28)' : 'none' }}>
          <span style={F(15, 600, reqDone === reqTotal ? '#fff' : C.text3)}>{reqDone === reqTotal ? '开始测量分析' : `还需补齐 ${reqTotal - reqDone} 个必拍角度`}</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Screen 3 — Capture with non-blocking quality feedback
function Screen3Capture() {
  const { C, F, M, StatusBar } = window;
  return (
    <div style={{ ...SCREEN('#15171C') }}>
      <StatusBar light />
      {/* top bar */}
      <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 18px', flexShrink: 0 }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M19 5L5 19M5 5l14 14" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg>
        <div style={{ textAlign: 'center' }}>
          <div style={F(15, 600, '#fff')}>拼角特写</div>
          <div style={M(10, 600, 'rgba(255,255,255,0.5)', { letterSpacing: '0.1em', marginTop: 1 })}>CORNER · 2 / 6</div>
        </div>
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 2a5 5 0 00-5 5v3l-2 3h14l-2-3V7a5 5 0 00-5-5z" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinejoin="round"/><path d="M9.5 16.5a1.5 1.5 0 003 0" stroke="#fff" strokeWidth="1.6"/><line x1="14" y1="4" x2="14" y2="10" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.5"/></svg>
      </div>

      {/* non-blocking top toast */}
      <div style={{ position: 'absolute', top: 100, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 5 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(199,119,0,0.92)', backdropFilter: 'blur(8px)', padding: '8px 14px', borderRadius: 10, boxShadow: '0 6px 20px rgba(0,0,0,0.3)' }}>
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="M8 2L1 14h14L8 2z" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinejoin="round"/><path d="M8 6.5v3.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/><circle cx="8" cy="12" r="0.8" fill="#fff"/></svg>
          <span style={F(12.5, 600, '#fff')}>光线偏暗，靠近窗户可提升清晰度</span>
        </div>
      </div>

      {/* viewfinder */}
      <div style={{ flex: 1, position: 'relative', margin: '0 0 0', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 42%, #2C2F36 0%, #1A1C21 70%)' }}>
          {/* faint window in frame */}
          <svg style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', opacity: 0.5 }} width="200" height="200" viewBox="0 0 200 200" fill="none">
            <path d="M40 40 L160 40 L160 160" stroke="rgba(255,255,255,0.14)" strokeWidth="10"/>
            <path d="M55 55 L145 55 L145 145" stroke="rgba(255,255,255,0.07)" strokeWidth="3"/>
          </svg>
        </div>
        {/* alignment frame with azure ticks */}
        <div style={{ position: 'absolute', inset: '14% 12%', borderRadius: 8 }}>
          {[0,1,2,3].map(i => (
            <div key={i} style={{ position: 'absolute', width: 30, height: 30, top: i<2?-2:'auto', bottom: i>=2?-2:'auto', left: i%2===0?-2:'auto', right: i%2===1?-2:'auto' }}>
              <svg width="30" height="30" viewBox="0 0 30 30" fill="none"><path d={['M14 2H2V14','M16 2H28V14','M14 28H2V16','M16 28H28V16'][i]} stroke={C.accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
          ))}
          {/* center guidance */}
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(13,17,23,0.55)', padding: '6px 12px', borderRadius: 8 }}>
              <span style={{ width: 6, height: 6, borderRadius: 3, background: C.accent }}/>
              <span style={F(12, 500, '#fff')}>将 45° 拼角对准取景框</span>
            </div>
          </div>
        </div>
      </div>

      {/* captured strip */}
      <div style={{ padding: '14px 18px 6px', display: 'flex', gap: 8, flexShrink: 0 }}>
        {[1,2].map(i => (
          <div key={i} style={{ width: 44, height: 44, borderRadius: 9, background: 'linear-gradient(135deg,#3A3D45,#26282E)', border: '1.5px solid rgba(255,255,255,0.18)', position: 'relative' }}>
            <div style={{ position: 'absolute', top: -5, right: -5, width: 16, height: 16, borderRadius: 8, background: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #15171C' }}>
              <svg width="8" height="6" viewBox="0 0 12 9" fill="none"><path d="M1 4.5l3 3 7-7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
          </div>
        ))}
        <div style={{ width: 44, height: 44, borderRadius: 9, border: '1.5px dashed rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={M(9, 600, 'rgba(255,255,255,0.5)')}>+4</span>
        </div>
      </div>

      {/* controls: album(upload) · shutter · flip */}
      <div style={{ padding: '8px 30px 30px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div style={{ width: 46, height: 46, borderRadius: 12, background: 'rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', gap: 2 }}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="2.5" y="2.5" width="15" height="15" rx="2.5" stroke="#fff" strokeWidth="1.5"/><circle cx="7" cy="7" r="1.5" fill="#fff"/><path d="M3 14l4-3.5 3.5 3 3-2.5L17.5 14" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" fill="none"/></svg>
        </div>
        <div style={{ width: 74, height: 74, borderRadius: 37, border: '4px solid rgba(255,255,255,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <div style={{ width: 58, height: 58, borderRadius: 29, background: '#fff' }}/>
        </div>
        <div style={{ width: 46, height: 46, borderRadius: 12, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M3 9a8 8 0 0114-4M19 13a8 8 0 01-14 4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/><path d="M17 2v3.5h-3.5M5 20v-3.5h3.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
      </div>
      <div style={{ position: 'absolute', bottom: 8, left: 0, right: 0, textAlign: 'center' }}>
        <span style={M(9.5, 600, 'rgba(255,255,255,0.35)', { letterSpacing: '0.1em' })}>左下角可从相册批量上传</span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Screen 4 — Measuring (precision instrument framing)
function Screen4Loading() {
  const { C, F, M, StatusBar, NavBar, MetaLabel, TickRule } = window;
  const dims = [
    { label: '型材诚意', done: true },
    { label: '拼角工艺', done: true },
    { label: '喷涂润泽', active: true },
    { label: '五金品质', done: false },
    { label: '密封排水', done: false },
  ];
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="测量分析中" />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 36px' }}>
        {/* window with scan line */}
        <div style={{ position: 'relative', width: 150, height: 150, marginBottom: 30 }}>
          <svg width="150" height="150" viewBox="0 0 150 150" fill="none">
            <rect x="28" y="20" width="94" height="110" rx="4" stroke={C.borderStrong} strokeWidth="2"/>
            <line x1="75" y1="20" x2="75" y2="130" stroke={C.borderStrong} strokeWidth="2"/>
            <line x1="28" y1="75" x2="122" y2="75" stroke={C.borderStrong} strokeWidth="2"/>
            <circle cx="46" cy="68" r="5" stroke={C.text3} strokeWidth="1.6"/>
            {/* corner highlight (measuring point) */}
            <rect x="103" y="20" width="19" height="22" fill={C.accent} opacity="0.12"/>
            <path d="M122 20 L122 42 L103 42" stroke={C.accent} strokeWidth="2.5" fill="none"/>
          </svg>
          {/* scan line */}
          <div style={{ position: 'absolute', left: 20, right: 20, top: 20, height: 2, background: `linear-gradient(90deg, transparent, ${C.accent}, transparent)`, boxShadow: `0 0 12px ${C.accent}`, animation: 'scan 2s ease-in-out infinite' }}/>
        </div>

        <div style={{ marginBottom: 12 }}><MetaLabel color={C.accent} tick>正在测量</MetaLabel></div>
        <div style={F(20, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 8, textAlign: 'center' })}>逐项核验拼角与喷涂工艺</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 30 }}>
          <span style={M(12, 500, C.text2)}>预计剩余</span>
          <span style={M(13, 700, C.ink)}>00:12</span>
        </div>

        {/* determinate progress */}
        <div style={{ width: '100%', marginBottom: 26 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={M(11, 600, C.text2)}>多维交叉测量</span>
            <span style={M(13, 700, C.accent)}>62%</span>
          </div>
          <div style={{ height: 6, background: C.bgSunk, borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ width: '62%', height: '100%', background: C.accent, borderRadius: 3 }}/>
          </div>
        </div>

        {/* dimension chips lighting up — not a technical step list */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {dims.map((d, i) => (
            <span key={i} style={{
              ...M(11.5, 600, d.active ? C.accent : d.done ? C.text1 : C.text4),
              background: d.active ? C.accentLight : d.done ? C.bgCard : C.bgSunk,
              border: `1px solid ${d.active ? C.accent + '44' : C.border}`,
              padding: '6px 11px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 5,
            }}>
              {d.done && <svg width="9" height="7" viewBox="0 0 12 9" fill="none"><path d="M1 4.5l3 3 7-7" stroke={C.green} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
              {d.active && <span style={{ width: 5, height: 5, borderRadius: 3, background: C.accent, animation: 'pulse 1.1s infinite' }}/>}
              {d.label}
            </span>
          ))}
        </div>
      </div>
      <style>{`@keyframes scan { 0%{top:20px} 50%{top:128px} 100%{top:20px} } @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.25} }`}</style>
    </div>
  );
}

Object.assign(window, { Screen1Home, Screen2Collect, Screen3Capture, Screen4Loading, WinGlyph });
