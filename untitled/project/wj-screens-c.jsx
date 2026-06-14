// wj-screens-c.jsx — Edge states: login · quota · quality-reject · authenticity · fail-retry · share · delete

// ─── shared overlay container ────────────────────────────────
function SheetHost({ children, bgNodes = null, scrumAlpha = 0.55 }) {
  const { C } = window;
  return (
    <div style={{ width: 375, height: 812, position: 'relative', overflow: 'hidden', background: C.bgPage, display: 'flex', flexDirection: 'column' }}>
      {/* simulated background */}
      {bgNodes && <div style={{ position: 'absolute', inset: 0 }}>{bgNodes}</div>}
      {/* scrim */}
      <div style={{ position: 'absolute', inset: 0, background: `rgba(13,17,23,${scrumAlpha})` }}/>
      {/* sheet */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: '#fff', borderRadius: '22px 22px 0 0' }}>
        <div style={{ width: 38, height: 4, borderRadius: 2, background: '#E0E1E6', margin: '12px auto 0' }}/>
        {children}
      </div>
    </div>
  );
}

// generic icon badge
function IconBadge({ icon, color, size = 52 }) {
  const { C } = window;
  const bg = color + '18';
  return (
    <div style={{ width: size, height: size, borderRadius: size * 0.26, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {icon}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 1. 登录弹层 — 首次进入 / 未登录时触发
function Screen_LoginSheet() {
  const { C, F, M, MetaLabel } = window;

  const BG = () => (
    <div style={{ width: '100%', height: '100%', background: '#F2F3F5', padding: '44px 16px 0' }}>
      {/* blurred home hero stub */}
      <div style={{ background: C.ink, borderRadius: 18, padding: 22, filter: 'blur(2px)', opacity: 0.6 }}>
        <div style={{ width: 80, height: 12, background: 'rgba(255,255,255,0.3)', borderRadius: 6, marginBottom: 12 }}/>
        <div style={{ width: 160, height: 20, background: 'rgba(255,255,255,0.2)', borderRadius: 6, marginBottom: 8 }}/>
        <div style={{ width: 120, height: 14, background: 'rgba(255,255,255,0.15)', borderRadius: 6 }}/>
      </div>
    </div>
  );

  return (
    <SheetHost bgNodes={<BG />}>
      <div style={{ padding: '24px 24px 36px' }}>
        {/* logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
          <div style={{ width: 44, height: 44, borderRadius: 13, background: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <WinGlyph s={24} color="rgba(255,255,255,0.85)" sw={1.8} />
          </div>
          <div>
            <div style={F(17, 700, C.ink, { letterSpacing: '-0.3px' })}>窗鉴</div>
            <div style={M(10, 600, C.text3, { letterSpacing: '0.14em' })}>FENESTRA</div>
          </div>
        </div>

        <div style={F(20, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 6 })}>登录后开始检测</div>
        <div style={F(13, 400, C.text2, { lineHeight: 1.7, marginBottom: 28 })}>登录后可保存检测报告、查看历史记录，报告永久云端保存</div>

        {/* WeChat login — primary */}
        <div style={{ height: 52, background: '#07C160', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: 'pointer', marginBottom: 12, boxShadow: '0 6px 16px rgba(7,193,96,0.3)' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M9.5 8.5C9.5 11.5 7 14 4 14c-.7 0-1.36-.12-1.97-.35C3.1 15.9 5.83 17.5 9 17.5c.64 0 1.27-.07 1.87-.2l2.63 1.2-.65-2.1C14.44 15.5 16 13.4 16 11c0-3.31-2.91-6-6.5-6-.17 0-.34 0-.5.01" stroke="white" strokeWidth="1.6" strokeLinecap="round"/>
            <circle cx="7" cy="11" r="1" fill="white"/>
            <circle cx="11" cy="11" r="1" fill="white"/>
            <path d="M15.5 5.5c3.04.9 5 3.24 5 5.96 0 1.86-1 3.5-2.58 4.6l-.5 1.8-2.1-1.04c-.43.1-.87.16-1.32.16-.36 0-.71-.03-1.05-.09" stroke="white" strokeWidth="1.4" strokeLinecap="round"/>
          </svg>
          <span style={F(16, 600, '#fff')}>微信一键登录</span>
        </div>

        {/* guest mode */}
        <div style={{ height: 46, borderRadius: 12, border: `1.5px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(14, 500, C.text2)}>暂不登录，游客体验</span>
        </div>

        {/* disclaimer */}
        <div style={{ marginTop: 18, textAlign: 'center' }}>
          <span style={F(11, 400, C.text3, { lineHeight: 1.6 })}>登录即同意 <span style={{ color: C.accent }}>用户协议</span> 与 <span style={{ color: C.accent }}>隐私政策</span></span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─────────────────────────────────────────────────────────────
// 2. 配额不足 — 免费次数用完
function Screen_QuotaExhausted() {
  const { C, F, M, MetaLabel } = window;

  const BG = () => (
    <div style={{ width: '100%', height: '100%', background: '#F2F3F5', padding: '44px 16px 0' }}>
      <div style={{ height: 52, background: C.accent, borderRadius: 13, opacity: 0.25 }}/>
    </div>
  );

  return (
    <SheetHost bgNodes={<BG />}>
      <div style={{ padding: '20px 22px 36px' }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginBottom: 22 }}>
          <IconBadge color={C.amber} size={50} icon={
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 2L2 20h20L12 2z" stroke={C.amber} strokeWidth="1.8" fill={C.amberLight} strokeLinejoin="round"/>
              <path d="M12 9v5" stroke={C.amber} strokeWidth="2" strokeLinecap="round"/>
              <circle cx="12" cy="16.5" r="1.1" fill={C.amber}/>
            </svg>
          }/>
          <div>
            <div style={F(17, 700, C.ink, { letterSpacing: '-0.3px', marginBottom: 4 })}>本月免费检测已用完</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={M(13, 700, C.amber)}>3 / 3</span>
              <span style={F(12, 400, C.text2)}>次已使用 · 下次重置</span>
              <span style={M(12, 700, C.ink)}>07-01</span>
            </div>
          </div>
        </div>

        {/* usage bar */}
        <div style={{ background: C.bgPage, borderRadius: 12, padding: '13px 15px', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 }}>
            <span style={M(10.5, 600, C.text2)}>本月使用量</span>
            <span style={M(11, 700, C.amber)}>3 / 3 次</span>
          </div>
          <div style={{ height: 6, background: C.border, borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: C.amber, borderRadius: 3 }}/>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 7 }}>
            {['客厅主窗 · 79分','卧室北窗 · 61分','书房东窗 · 91分'].map((t,i)=>(
              <span key={i} style={M(9, 500, C.text3)}>{t}</span>
            ))}
          </div>
        </div>

        {/* upgrade primary */}
        <div style={{ height: 52, background: C.ink, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, cursor: 'pointer', marginBottom: 11, boxShadow: C.shadowLift }}>
          <svg width="17" height="17" viewBox="0 0 18 18" fill="none">
            <path d="M9 2l1.8 5h5.2l-4.2 3 1.6 5L9 12.4 4.6 15l1.6-5L2 7h5.2L9 2z" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinejoin="round"/>
          </svg>
          <span style={F(15.5, 600, '#fff')}>解锁无限次检测</span>
        </div>
        <div style={{ height: 46, borderRadius: 12, border: `1.5px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(14, 500, C.text2)}>等下月重置继续使用</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─────────────────────────────────────────────────────────────
// 3. 质检打回 — 图片被拒、需要重拍（全屏暗色）
function Screen_QualityReject() {
  const { C, F, M } = window;
  // 3 failure metrics with pass/fail
  const checks = [
    { label: '清晰度',    val: '0.12', threshold: '≥ 0.40', pass: false, unit: '' },
    { label: '曝光指数',  val: '0.88', threshold: '0.3–1.7', pass: true,  unit: '' },
    { label: '窗框完整度',val: '43%',  threshold: '≥ 80%',   pass: false, unit: '' },
  ];
  return (
    <div style={{ width: 375, height: 812, background: '#13151A', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
      {/* status bar */}
      <div style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 20px 0', flexShrink: 0 }}>
        <span style={M(14, 600, '#fff')}>9:41</span>
      </div>
      {/* top bar */}
      <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 18px', flexShrink: 0 }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M19 5L5 19M5 5l14 14" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg>
        <div style={{ textAlign: 'center' }}>
          <div style={F(15, 600, '#fff')}>整窗正面</div>
          <div style={M(10, 600, 'rgba(255,255,255,0.45)', { letterSpacing: '0.1em', marginTop: 1 })}>OVERALL · 1 / 6</div>
        </div>
        <div style={{ width: 24 }}/>
      </div>

      {/* rejected image preview */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 40%, #222428 0%, #16181D 100%)', filter: 'blur(1px)' }}>
          <svg style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-54%)', opacity: 0.25 }} width="220" height="200" viewBox="0 0 220 200" fill="none">
            <rect x="20" y="15" width="180" height="170" rx="4" stroke="white" strokeWidth="8" fill="none"/>
            <line x1="110" y1="15" x2="110" y2="185" stroke="white" strokeWidth="5"/>
            <line x1="20" y1="100" x2="200" y2="100" stroke="white" strokeWidth="5"/>
          </svg>
        </div>
        {/* red rejection overlay */}
        <div style={{ position: 'absolute', inset: '12% 10%', border: `2.5px solid ${C.red}`, borderRadius: 8, boxShadow: `0 0 0 1px rgba(220,56,56,0.25) inset` }}/>
        {/* red X watermark */}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 72, height: 72, borderRadius: 36, background: 'rgba(220,56,56,0.2)', border: `2px solid ${C.red}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="30" height="30" viewBox="0 0 30 30" fill="none"><path d="M8 8l14 14M22 8L8 22" stroke={C.red} strokeWidth="3" strokeLinecap="round"/></svg>
          </div>
        </div>
      </div>

      {/* failure detail card */}
      <div style={{ background: '#1C1F25', borderTop: `1px solid rgba(255,255,255,0.08)`, padding: '16px 18px 28px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <div style={{ width: 8, height: 8, borderRadius: 4, background: C.red }}/>
          <span style={F(15, 700, '#fff')}>图片质检未通过</span>
        </div>
        {/* metrics table */}
        <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 10, overflow: 'hidden', marginBottom: 16 }}>
          {checks.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '10px 14px', borderBottom: i < checks.length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none', gap: 10 }}>
              <span style={F(12.5, 500, 'rgba(255,255,255,0.7)', { flex: 1 })}>{c.label}</span>
              <span style={M(12, 700, c.pass ? C.green : C.red)}>{c.val}</span>
              <span style={M(10, 500, 'rgba(255,255,255,0.35)', { width: 70, textAlign: 'right' })}>阈值 {c.threshold}</span>
              {c.pass
                ? <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill={C.green}/><path d="M4.5 8l2.5 2.5 4.5-5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                : <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill={C.red}/><path d="M5 5l6 6M11 5l-6 6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></svg>
              }
            </div>
          ))}
        </div>
        {/* actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, height: 48, borderRadius: 12, border: '1.5px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(13.5, 500, 'rgba(255,255,255,0.75)')}>查看拍摄要求</span>
          </div>
          <div style={{ flex: 1.6, height: 48, background: C.accent, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, cursor: 'pointer', boxShadow: '0 4px 14px rgba(31,111,235,0.4)' }}>
            <svg width="17" height="17" viewBox="0 0 18 18" fill="none"><path d="M3 9a8 8 0 0114-4M15 13a8 8 0 01-14 4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/><path d="M17 2v3.5h-3.5M1 16v-3.5h3.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span style={F(14, 600, '#fff')}>重新拍摄</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 4. 真实性失败 — 上传图片非窗户照片
function Screen_AuthFail() {
  const { C, F, M, NavBar, StatusBar } = window;
  return (
    <div style={{ width: 375, height: 812, background: C.bgPage, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <StatusBar />
      <NavBar title="图片核验" back />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px' }}>
        {/* failed thumbnail */}
        <div style={{ width: 120, height: 96, borderRadius: 14, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', marginBottom: 24, position: 'relative', overflow: 'hidden', border: `2px solid ${C.red}`, boxShadow: `0 0 0 4px ${C.red}18` }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="48" height="40" viewBox="0 0 48 40" fill="none">
              {/* sofa / furniture silhouette to hint "wrong image" */}
              <rect x="6" y="22" width="36" height="12" rx="4" fill="rgba(13,17,23,0.18)"/>
              <rect x="4" y="18" width="8" height="10" rx="3" fill="rgba(13,17,23,0.18)"/>
              <rect x="36" y="18" width="8" height="10" rx="3" fill="rgba(13,17,23,0.18)"/>
              <rect x="10" y="30" width="4" height="5" rx="1" fill="rgba(13,17,23,0.18)"/>
              <rect x="34" y="30" width="4" height="5" rx="1" fill="rgba(13,17,23,0.18)"/>
            </svg>
          </div>
          {/* red X badge */}
          <div style={{ position: 'absolute', top: -10, right: -10, width: 28, height: 28, borderRadius: 14, background: C.red, border: '2.5px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M3 3l8 8M11 3l-8 8" stroke="#fff" strokeWidth="2" strokeLinecap="round"/></svg>
          </div>
        </div>

        <div style={{ marginBottom: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: C.redLight, padding: '4px 12px', borderRadius: 8 }}>
            <span style={{ width: 6, height: 6, borderRadius: 3, background: C.red }}/>
            <span style={M(10.5, 700, C.red, { letterSpacing: '0.06em' })}>真实性校验未通过</span>
          </span>
        </div>
        <div style={F(19, 700, C.ink, { letterSpacing: '-0.3px', marginBottom: 10, textAlign: 'center' })}>未识别到系统窗</div>
        <div style={F(13, 400, C.text2, { textAlign: 'center', lineHeight: 1.7, marginBottom: 32 })}>
          上传的图片未检测到铝合金系统窗 / 门窗结构。请确认图片内容，仅支持对实体门窗进行检测
        </div>

        {/* what is acceptable */}
        <div style={{ width: '100%', background: C.bgCard, borderRadius: 14, padding: '14px 16px', marginBottom: 24, border: `1px solid ${C.border}`, boxShadow: C.shadowSoft }}>
          <div style={{ marginBottom: 10 }}><span style={M(10, 700, C.text3, { letterSpacing: '0.12em' })}>可识别的图片类型</span></div>
          {['整窗正面（含窗框 + 玻璃）','拼角 / 角部特写','执手 / 五金件','型材侧面截面'].map((t, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: i < 3 ? 8 : 0 }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill={C.green}/><path d="M4.5 8l2.5 2.5 4.5-5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
              <span style={F(13, 500, C.text1)}>{t}</span>
            </div>
          ))}
        </div>

        <div style={{ width: '100%', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, height: 50, border: `1.5px solid ${C.border}`, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(14, 500, C.text2)}>移除此张</span>
          </div>
          <div style={{ flex: 1.6, height: 50, background: C.accent, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
            <svg width="17" height="17" viewBox="0 0 20 20" fill="none"><rect x="2.5" y="2.5" width="15" height="15" rx="2.5" stroke="#fff" strokeWidth="1.6"/><circle cx="7" cy="7" r="1.6" fill="#fff"/><path d="M3 14l4-3.5 3.5 3 3-2.5L17.5 14" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" fill="none"/></svg>
            <span style={F(14.5, 600, '#fff')}>重新上传</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 5. 评测失败重试 — 网络 / 系统错误
function Screen_AnalysisFail() {
  const { C, F, M, NavBar, StatusBar, MetaLabel } = window;
  return (
    <div style={{ width: 375, height: 812, background: C.bgPage, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <StatusBar />
      <NavBar title="测量分析" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px' }}>
        {/* error icon */}
        <div style={{ width: 80, height: 80, borderRadius: 22, background: C.bgCard, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24, boxShadow: C.shadowCard }}>
          <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
            <circle cx="18" cy="18" r="15" stroke={C.borderStrong} strokeWidth="2"/>
            <path d="M18 10v9" stroke={C.red} strokeWidth="2.5" strokeLinecap="round"/>
            <circle cx="18" cy="23.5" r="1.5" fill={C.red}/>
          </svg>
        </div>

        <div style={F(20, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 8, textAlign: 'center' })}>测量分析未能完成</div>
        <div style={F(13, 400, C.text2, { textAlign: 'center', lineHeight: 1.7, marginBottom: 22 })}>图片已上传，但在分析过程中遇到错误。你的照片不会丢失，可直接重试</div>

        {/* error meta — engineering credibility */}
        <div style={{ width: '100%', background: C.bgCard, borderRadius: 12, padding: '12px 15px', marginBottom: 28, border: `1px solid ${C.border}` }}>
          <div style={{ marginBottom: 9 }}><MetaLabel>错误详情</MetaLabel></div>
          {[
            ['错误码',    'ERR_TIMEOUT_503'],
            ['已上传图片', '6 / 6 张'],
            ['失败阶段',  '特征提取 · 阶段 2'],
            ['任务 ID',   'JB-20260612-00847'],
          ].map(([k, v], i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: i < 3 ? 7 : 0 }}>
              <span style={F(12, 400, C.text2)}>{k}</span>
              <span style={M(11.5, 600, C.text1)}>{v}</span>
            </div>
          ))}
        </div>

        <div style={{ width: '100%', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, height: 50, border: `1.5px solid ${C.border}`, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(14, 500, C.text2)}>联系客服</span>
          </div>
          <div style={{ flex: 1.8, height: 50, background: C.accent, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
            <svg width="17" height="17" viewBox="0 0 18 18" fill="none"><path d="M3 9a8 8 0 0114-4M15 13a8 8 0 01-14 4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/><path d="M17 2v3.5h-3.5M1 16v-3.5h3.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span style={F(15, 600, '#fff')}>重试分析（不重传）</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// 6. 分享导出弹层
function Screen_ShareSheet() {
  const { C, F, M, TierBadge } = window;

  const BG = () => (
    <div style={{ width: '100%', height: '100%', background: '#ffffff', padding: '44px 0 0' }}>
      {/* report stub */}
      <div style={{ padding: '12px 22px' }}>
        <div style={{ width: 60, height: 10, background: C.bgPage, borderRadius: 5, marginBottom: 10 }}/>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
          <div style={{ width: 70, height: 54, background: C.bgPage, borderRadius: 8 }}/>
          <div style={{ width: 50, height: 30, background: C.bgPage, borderRadius: 6 }}/>
        </div>
      </div>
    </div>
  );

  const actions = [
    { icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="4" stroke={C.ink} strokeWidth="1.6"/><circle cx="8.5" cy="8.5" r="1.5" fill={C.ink}/><path d="M4 17l5-4.5 4 4 3.5-3L20 17" stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" fill="none"/></svg>, label: '保存报告图' },
    { icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="18" cy="5" r="3" stroke={C.ink} strokeWidth="1.6"/><circle cx="6" cy="12" r="3" stroke={C.ink} strokeWidth="1.6"/><circle cx="18" cy="19" r="3" stroke={C.ink} strokeWidth="1.6"/><path d="M8.7 10.7l6.6-4M8.7 13.3l6.6 4" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round"/></svg>, label: '分享给好友' },
    { icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="6" width="18" height="14" rx="3" stroke={C.ink} strokeWidth="1.6"/><path d="M3 10h18" stroke={C.ink} strokeWidth="1.6"/><path d="M8 3v4M16 3v4" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round"/></svg>, label: '发送到微信' },
    { icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M10 13V3M6.5 6L10 2.5 13.5 6" stroke={C.ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4" stroke={C.ink} strokeWidth="1.7" strokeLinecap="round"/></svg>, label: '导出 PDF' },
  ];

  return (
    <SheetHost bgNodes={<BG />} scrumAlpha={0.45}>
      <div style={{ padding: '20px 22px 36px' }}>
        <div style={{ marginBottom: 20 }}>
          <div style={F(17, 700, C.ink, { letterSpacing: '-0.3px', marginBottom: 4 })}>分享检测报告</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={F(12.5, 400, C.text2)}>客厅推拉主窗 · 综合评分 79</span>
            <TierBadge tier="良好" />
          </div>
        </div>

        {/* action grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginBottom: 18 }}>
          {actions.map((a, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <div style={{ width: 56, height: 56, borderRadius: 16, background: C.bgPage, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: C.shadowSoft }}>
                {a.icon}
              </div>
              <span style={F(11, 500, C.text2, { textAlign: 'center' })}>{a.label}</span>
            </div>
          ))}
        </div>

        {/* copy link row */}
        <div style={{ background: C.bgPage, borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10, border: `1px solid ${C.border}` }}>
          <span style={M(11.5, 500, C.text3, { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' })}>https://chuangjian.app/r/JB-20260612-00847</span>
          <div style={{ background: C.ink, borderRadius: 8, padding: '6px 12px', cursor: 'pointer', flexShrink: 0 }}>
            <span style={M(11, 700, '#fff')}>复制</span>
          </div>
        </div>

        <div style={{ marginTop: 16, textAlign: 'center' }}>
          <span style={F(13.5, 500, C.text2, { cursor: 'pointer' })}>取消</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─────────────────────────────────────────────────────────────
// 7. 删除确认弹层
function Screen_DeleteConfirm() {
  const { C, F, M, TierBadge } = window;

  const BG = () => (
    <div style={{ width: '100%', height: '100%', background: C.bgPage, padding: '44px 0 0' }}>
      {/* history list stub */}
      {[1,2,3].map(i=>(
        <div key={i} style={{ margin: '0 16px 10px', height: 76, background: i===1?'rgba(220,56,56,0.08)':'#fff', borderRadius: 14, border: i===1?`1.5px solid rgba(220,56,56,0.3)`:`1px solid ${C.border}` }}/>
      ))}
    </div>
  );

  return (
    <SheetHost bgNodes={<BG />} scrumAlpha={0.5}>
      <div style={{ padding: '20px 22px 36px' }}>
        {/* record summary */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, background: C.bgPage, borderRadius: 13, padding: '12px 14px', border: `1px solid ${C.border}` }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, background: C.ink, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={M(18, 700, '#fff', { letterSpacing: '-0.5px', lineHeight: 1 })}>79</span>
            <span style={F(9, 600, 'rgba(255,255,255,0.55)', { marginTop: 2 })}>良好</span>
          </div>
          <div>
            <div style={F(14, 600, C.text1, { marginBottom: 3 })}>客厅推拉主窗</div>
            <div style={M(11, 500, C.text3)}>2026-06-10 · 6 张图 · 5 项已测</div>
          </div>
        </div>

        {/* warning */}
        <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start', marginBottom: 24 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: C.redLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path d="M10 2L1 17h18L10 2z" stroke={C.red} strokeWidth="1.8" fill={C.redLight} strokeLinejoin="round"/>
              <path d="M10 8v4" stroke={C.red} strokeWidth="1.8" strokeLinecap="round"/>
              <circle cx="10" cy="14.3" r="1" fill={C.red}/>
            </svg>
          </div>
          <div>
            <div style={F(14, 600, C.text1, { marginBottom: 4 })}>删除后无法恢复</div>
            <div style={F(12.5, 400, C.text2, { lineHeight: 1.65 })}>该记录的检测报告、原始图片及所有测量数据将被永久删除，且不可撤销</div>
          </div>
        </div>

        {/* actions */}
        <div style={{ height: 52, background: C.red, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', marginBottom: 11, boxShadow: '0 4px 14px rgba(220,56,56,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>确认删除</span>
        </div>
        <div style={{ height: 46, borderRadius: 12, border: `1.5px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(14, 500, C.text2)}>取消</span>
        </div>
      </div>
    </SheetHost>
  );
}

Object.assign(window, {
  Screen_LoginSheet, Screen_QuotaExhausted, Screen_QualityReject,
  Screen_AuthFail, Screen_AnalysisFail, Screen_ShareSheet, Screen_DeleteConfirm,
});
