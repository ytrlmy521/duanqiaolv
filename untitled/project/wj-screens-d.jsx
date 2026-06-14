// wj-screens-d.jsx — Account · Upload · Quality edge states (11 screens)

// ── small reusable inside this file ──────────────────────────
function Tick({ pass }) {
  const { C } = window;
  return pass
    ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill={C.green}/><path d="M4.5 8l2.5 2.5 4.5-5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
    : <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill="#E0E1E6"/><path d="M5 5l6 6M11 5l-6 6" stroke="#9AA0AD" strokeWidth="1.8" strokeLinecap="round"/></svg>;
}

function HomeBgStub() {
  const { C } = window;
  return (
    <div style={{ background: C.bgPage, padding: '54px 16px 0', filter: 'blur(2px)', opacity: 0.7 }}>
      <div style={{ background: C.ink, borderRadius: 18, padding: 22 }}>
        <div style={{ width: 90, height: 12, background: 'rgba(255,255,255,0.25)', borderRadius: 6, marginBottom: 10 }}/>
        <div style={{ width: 160, height: 18, background: 'rgba(255,255,255,0.18)', borderRadius: 6, marginBottom: 7 }}/>
        <div style={{ width: 110, height: 12, background: 'rgba(255,255,255,0.12)', borderRadius: 6 }}/>
      </div>
    </div>
  );
}

function CollectBgStub() {
  const { C } = window;
  return (
    <div style={{ background: C.bgPage, padding: '54px 16px 0', filter: 'blur(1px)', opacity: 0.6 }}>
      <div style={{ background: C.ink, borderRadius: 14, height: 68, marginBottom: 14 }}/>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {[1,2,3,4].map(i => <div key={i} style={{ height: 120, background: C.bgCard, borderRadius: 14, border: `1px solid ${C.border}` }}/>)}
      </div>
    </div>
  );
}

// ─── 1. 设备态说明 ────────────────────────────────────────────
function Screen_GuestLimits() {
  const { C, F, M } = window;
  const rows = [
    ['基础检测（3 次 / 月）', true, true],
    ['报告永久云端保存',      false, true],
    ['历史记录跨设备同步',    false, true],
    ['补全检测 & 版本管理',   false, true],
    ['购买次数包',            false, true],
    ['导出 PDF 报告',         false, true],
  ];
  return (
    <SheetHost bgNodes={<HomeBgStub />} scrumAlpha={0.48}>
      <div style={{ padding: '20px 22px 34px' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 20 }}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: C.amberLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" stroke={C.amber} strokeWidth="1.7"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke={C.amber} strokeWidth="1.7" strokeLinecap="round"/></svg>
          </div>
          <div>
            <div style={F(16, 700, C.ink, { letterSpacing: '-0.2px' })}>游客模式使用中</div>
            <div style={F(12, 400, C.text2, { marginTop: 2 })}>登录后解锁全部功能</div>
          </div>
        </div>
        {/* comparison table */}
        <div style={{ background: C.bgPage, borderRadius: 12, overflow: 'hidden', marginBottom: 18, border: `1px solid ${C.border}` }}>
          <div style={{ display: 'flex', padding: '8px 14px', background: C.bgCard, borderBottom: `1px solid ${C.border}` }}>
            <span style={{ flex: 1 }}/>
            <span style={M(9.5, 700, C.text3, { width: 46, textAlign: 'center', letterSpacing: '0.06em' })}>游客</span>
            <span style={M(9.5, 700, C.ink, { width: 60, textAlign: 'center', letterSpacing: '0.06em' })}>登录后</span>
          </div>
          {rows.map(([name, guest, login], i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '10px 14px', borderBottom: i < rows.length-1 ? `1px solid ${C.divider}` : 'none' }}>
              <span style={F(12.5, 500, C.text1, { flex: 1 })}>{name}</span>
              <div style={{ width: 46, display: 'flex', justifyContent: 'center' }}><Tick pass={guest}/></div>
              <div style={{ width: 60, display: 'flex', justifyContent: 'center' }}><Tick pass={login}/></div>
            </div>
          ))}
        </div>
        <div style={{ height: 52, background: C.ink, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', marginBottom: 10, boxShadow: C.shadowLift }}>
          <span style={F(15.5, 600, '#fff')}>登录解锁全部功能</span>
        </div>
        <div style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13.5, 500, C.text2)}>继续游客使用</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─── 2. 登录后数据迁移提示 ────────────────────────────────────
function Screen_DataMigration() {
  const { C, F, M, TierBadge } = window;
  const records = [
    { label: '客厅推拉主窗', tier: '良好', score: 79 },
    { label: '主卧内开内倒', tier: '一般', score: 61 },
  ];
  return (
    <SheetHost bgNodes={<HomeBgStub />} scrumAlpha={0.52}>
      <div style={{ padding: '20px 22px 34px' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: C.greenLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M20 12a8 8 0 01-8 8M4 12a8 8 0 018-8" stroke={C.green} strokeWidth="1.7" strokeLinecap="round"/><path d="M20 5v4h-4M4 19v-4h4" stroke={C.green} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div>
            <div style={F(16, 700, C.ink)}>检测到 2 条游客记录</div>
            <div style={F(12, 400, C.text2, { marginTop: 2 })}>可迁移到你的账号永久保存</div>
          </div>
        </div>
        {records.map((r, i) => (
          <div key={i} style={{ background: C.bgPage, borderRadius: 11, padding: '11px 13px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, border: `1px solid ${C.border}` }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <span style={M(13, 700, '#fff', { letterSpacing: '-0.5px' })}>{r.score}</span>
            </div>
            <span style={F(13.5, 600, C.text1, { flex: 1 })}>{r.label}</span>
            <TierBadge tier={r.tier} />
          </div>
        ))}
        <div style={{ background: C.accentLight, borderRadius: 10, padding: '10px 14px', marginBottom: 18, marginTop: 4 }}>
          <span style={F(12, 400, C.accent, { lineHeight: 1.6 })}>迁移后记录将归属你的账号，游客本地数据同步清除</span>
        </div>
        <div style={{ height: 52, background: C.green, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', marginBottom: 10, boxShadow: '0 6px 16px rgba(31,157,99,0.28)' }}>
          <svg width="17" height="17" viewBox="0 0 18 18" fill="none"><path d="M3 9a8 8 0 0114-4M15 13a8 8 0 01-14 4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/><path d="M17 2v3.5h-3.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <span style={F(15, 600, '#fff')}>迁移全部记录</span>
        </div>
        <div style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13, 500, C.text3)}>不迁移，舍弃游客记录</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─── 3. 上传失败 ──────────────────────────────────────────────
function Screen_UploadFail() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  const failed = [
    { name: 'IMG_8834.jpg',     error: '文件超过上限（8 MB）',  size: '12.3 MB' },
    { name: 'screenshot.png',   error: '截图不支持，请上传实拍', size: '1.1 MB'  },
    { name: 'window_cut.heic',  error: '格式解析失败',           size: '4.7 MB'  },
  ];
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="上传失败" back />
      <div style={{ flex: 1, padding: '12px 16px', overflow: 'hidden' }}>
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, background: C.redLight, borderRadius: 13, padding: '13px 15px', border: `1px solid ${C.red}28`, alignItems: 'flex-start' }}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{ flexShrink: 0, marginTop: 1 }}><path d="M10 2L1 17h18L10 2z" stroke={C.red} strokeWidth="1.7" fill={C.redLight} strokeLinejoin="round"/><path d="M10 8v4" stroke={C.red} strokeWidth="1.8" strokeLinecap="round"/><circle cx="10" cy="14.3" r="1" fill={C.red}/></svg>
          <div>
            <div style={F(13.5, 600, C.red, { marginBottom: 2 })}>3 个文件未能上传</div>
            <div style={F(12, 400, C.text2, { lineHeight: 1.6 })}>其余图片已正常上传，请处理以下文件后继续</div>
          </div>
        </div>
        <div style={{ marginBottom: 12 }}><MetaLabel>失败明细</MetaLabel></div>
        {failed.map((f, i) => (
          <div key={i} style={{ background: C.bgCard, borderRadius: 13, padding: '13px 14px', marginBottom: 10, border: `1px solid ${C.border}`, boxShadow: C.shadowSoft }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{ width: 38, height: 38, borderRadius: 9, background: C.bgSunk, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="3" y="2" width="14" height="16" rx="2" stroke={C.text3} strokeWidth="1.5"/><path d="M7 7h6M7 10h4" stroke={C.text3} strokeWidth="1.4" strokeLinecap="round"/></svg>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={F(13, 600, C.text1, { marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' })}>{f.name}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ ...M(10, 600, C.red), background: C.redLight, padding: '1px 7px', borderRadius: 5 }}>{f.error}</span>
                  <span style={M(10, 500, C.text3)}>{f.size}</span>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ flex: 1, height: 36, border: `1px solid ${C.border}`, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <span style={F(12.5, 500, C.text2)}>跳过此文件</span>
              </div>
              <div style={{ flex: 1.2, height: 36, background: C.accent, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <span style={F(12.5, 600, '#fff')}>选择替代文件</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ padding: '10px 16px 28px', flexShrink: 0 }}>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>跳过全部，继续采集</span>
        </div>
      </div>
    </div>
  );
}

// ─── 4. 识别低置信 — 手动指认图位 ────────────────────────────
function Screen_LowConfAngle() {
  const { C, F, M } = window;
  const angles = [
    { code: 'OVERALL',  label: '整窗正面', conf: null },
    { code: 'CORNER',   label: '拼角特写', conf: 0.54 },
    { code: 'HARDWARE', label: '执手五金', conf: null },
    { code: 'SECTION',  label: '型材断面', conf: 0.38 },
    { code: 'DRAINAGE', label: '排水区域', conf: null },
    { code: 'SEAL',     label: '胶条转角', conf: null },
  ];
  return (
    <SheetHost bgNodes={<CollectBgStub />} scrumAlpha={0.52}>
      <div style={{ padding: '18px 20px 32px' }}>
        {/* thumbnail + notice */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 12, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${C.amber}` }}>
            <WinGlyph s={30} color="rgba(13,17,23,0.25)" sw={1.5} />
          </div>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: C.amberLight, padding: '3px 9px', borderRadius: 7, marginBottom: 6 }}>
              <span style={{ width: 5, height: 5, borderRadius: 3, background: C.amber }}/>
              <span style={M(10, 700, C.amber, { letterSpacing: '0.04em' })}>识别置信度不足</span>
            </div>
            <div style={F(15, 700, C.ink, { marginBottom: 3 })}>请确认这张图的角度</div>
            <div style={F(12, 400, C.text2, { lineHeight: 1.5 })}>最高匹配「拼角特写」置信 54%，请手动确认</div>
          </div>
        </div>
        {/* angle grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 18 }}>
          {angles.map((a, i) => {
            const suggested = a.conf !== null;
            const top = a.conf === 0.54;
            return (
              <div key={i} style={{ height: 68, borderRadius: 11, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', border: top ? `2px solid ${C.accent}` : `1px solid ${C.border}`, background: top ? C.accentLight : C.bgPage, position: 'relative' }}>
                <span style={F(12.5, top ? 700 : 500, top ? C.accent : C.text1)}>{a.label}</span>
                <span style={M(9, 600, top ? C.accent : C.text3, { letterSpacing: '0.04em' })}>{a.code}</span>
                {top && <div style={{ position: 'absolute', top: -7, right: -7, background: C.accent, borderRadius: 9, padding: '2px 6px' }}><span style={M(8, 700, '#fff')}>54%</span></div>}
              </div>
            );
          })}
        </div>
        <div style={{ height: 52, background: C.ink, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', marginBottom: 10 }}>
          <span style={F(15.5, 600, '#fff')}>确认为「拼角特写」</span>
        </div>
        <div style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13, 500, C.text3)}>与所有角度均不符，移除此张</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─── 5. 同图位多图择优详情 ────────────────────────────────────
function Screen_MultiPickBest() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  const imgs = [
    { n: 1, clarity: 0.34, framing: 0.61, selected: false, reject: '清晰度不足' },
    { n: 2, clarity: 0.92, framing: 0.88, selected: true,  reject: null },
    { n: 3, clarity: 0.78, framing: 0.71, selected: false, reject: null },
  ];
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="拼角特写 · 择优明细" back sub="已上传 3 张，系统自动选用最优一张" />
      <div style={{ flex: 1, padding: '10px 16px', overflow: 'hidden' }}>
        <div style={{ display: 'flex', gap: 7, background: C.accentLight, borderRadius: 11, padding: '10px 13px', marginBottom: 14, border: `1px solid ${C.accent}22` }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}><circle cx="8" cy="8" r="6.5" stroke={C.accent} strokeWidth="1.4"/><path d="M8 5v3" stroke={C.accent} strokeWidth="1.6" strokeLinecap="round"/><circle cx="8" cy="11" r="0.9" fill={C.accent}/></svg>
          <span style={F(12.5, 400, C.accentDark, { lineHeight: 1.55 })}>多张图中系统选用了综合评分最高的一张参与测量。你可以手动更改选择。</span>
        </div>
        {imgs.map((img, i) => (
          <div key={i} style={{ background: C.bgCard, borderRadius: 14, padding: '13px 14px', marginBottom: 10, border: img.selected ? `2px solid ${C.accent}` : `1px solid ${C.border}`, boxShadow: img.selected ? `0 4px 16px rgba(31,111,235,0.14)` : C.shadowSoft, position: 'relative' }}>
            {img.selected && (
              <div style={{ position: 'absolute', top: -10, left: 14, background: C.accent, borderRadius: 7, padding: '2px 10px' }}>
                <span style={M(9.5, 700, '#fff')}>系统选用</span>
              </div>
            )}
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ width: 68, height: 68, borderRadius: 11, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                <WinGlyph s={28} color="rgba(13,17,23,0.22)" sw={1.4} />
                <span style={{ ...M(9, 700, '#fff'), position: 'absolute', bottom: 5, left: 5, background: 'rgba(13,17,23,0.6)', padding: '1px 5px', borderRadius: 4 }}>#{img.n}</span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 16, marginBottom: 10 }}>
                  {[['清晰度', img.clarity], ['构图分', img.framing]].map(([k, v]) => (
                    <div key={k} style={{ background: C.bgPage, borderRadius: 8, padding: '7px 10px', flex: 1 }}>
                      <div style={M(9.5, 600, C.text3, { marginBottom: 3 })}>{k}</div>
                      <div style={M(16, 700, img.selected ? C.accent : C.text1)}>{v.toFixed(2)}</div>
                    </div>
                  ))}
                </div>
                {img.reject && <div style={{ ...M(10.5, 600, C.amber), background: C.amberLight, padding: '3px 9px', borderRadius: 6, display: 'inline-block' }}>⚠ {img.reject}</div>}
                {!img.selected && (
                  <div style={{ height: 32, border: `1px solid ${C.border}`, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                    <span style={F(12, 500, C.text2)}>改用此张</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ padding: '10px 16px 28px', flexShrink: 0 }}>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>确认，继续测量</span>
        </div>
      </div>
    </div>
  );
}

// ─── 6. 图片删除 / 替换确认 ──────────────────────────────────
function Screen_ImgSlotAction() {
  const { C, F, M } = window;
  return (
    <SheetHost bgNodes={<CollectBgStub />} scrumAlpha={0.5}>
      <div style={{ padding: '20px 22px 34px' }}>
        <div style={F(16, 700, C.ink, { letterSpacing: '-0.2px', marginBottom: 4 })}>整窗正面 · 图片 2 / 2</div>
        <div style={F(12.5, 400, C.text2, { marginBottom: 18 })}>当前图位共 2 张，删除后仍有 1 张可用</div>
        {/* thumbnail */}
        <div style={{ width: '100%', height: 110, borderRadius: 14, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', marginBottom: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
          <WinGlyph s={42} color="rgba(13,17,23,0.18)" sw={1.8} />
          <span style={{ ...M(9.5, 700, '#fff'), position: 'absolute', bottom: 10, left: 10, background: 'rgba(13,17,23,0.55)', padding: '2px 8px', borderRadius: 6 }}>OVERALL · #2</span>
        </div>
        {/* action choices */}
        {[
          { label: '替换图片', icon: <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="2.5" y="2.5" width="15" height="15" rx="2.5" stroke={C.accent} strokeWidth="1.6"/><circle cx="7" cy="7" r="1.5" fill={C.accent}/><path d="M3 14l4-3.5 3.5 3 3-2.5L17.5 14" stroke={C.accent} strokeWidth="1.5" strokeLinejoin="round" fill="none"/></svg>, border: C.accent, color: C.accent, bg: C.accentLight },
          { label: '删除此张', icon: <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M4 6h12M8 6V4h4v2M9 10v5M11 10v5M5 6l1 11h8l1-11" stroke={C.red} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>, border: C.red, color: C.red, bg: C.redLight },
        ].map((a, i) => (
          <div key={i} style={{ height: 52, borderRadius: 13, border: `1.5px solid ${a.border}28`, background: a.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, cursor: 'pointer', marginBottom: 10 }}>
            {a.icon}<span style={F(15, 600, a.color)}>{a.label}</span>
          </div>
        ))}
        <div style={{ height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13.5, 500, C.text2)}>取消</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─── 7. L2 硬打回页 ──────────────────────────────────────────
function Screen_L2HardReject() {
  const { C, F, M } = window;
  const stats = [
    ['OVERALL', '整窗正面', '0.09', false],
    ['CORNER',  '拼角特写', '0.14', false],
    ['HARDWARE','执手五金', '0.11', false],
  ];
  return (
    <div style={{ ...SCREEN('#13151A') }}>
      <div style={{ height: 44, display: 'flex', alignItems: 'center', padding: '10px 20px 0', flexShrink: 0 }}>
        <span style={M(14, 600, '#fff')}>9:41</span>
      </div>
      <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <span style={F(17, 600, '#fff')}>图片质量检查</span>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 28px' }}>
        <div style={{ width: 76, height: 76, borderRadius: 22, background: 'rgba(220,56,56,0.15)', border: `1.5px solid rgba(220,56,56,0.4)`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
          <svg width="32" height="32" viewBox="0 0 34 34" fill="none"><circle cx="17" cy="17" r="14" stroke={C.red} strokeWidth="2"/><path d="M10 10l14 14M24 10L10 24" stroke={C.red} strokeWidth="2.5" strokeLinecap="round"/></svg>
        </div>
        <div style={{ ...M(10.5, 700, C.red, { letterSpacing: '0.1em', marginBottom: 10 }), textTransform: 'uppercase' }}>L2 · 硬打回</div>
        <div style={F(20, 700, '#fff', { letterSpacing: '-0.4px', textAlign: 'center', marginBottom: 8 })}>全部图片未达最低质量门槛</div>
        <div style={F(13, 400, 'rgba(255,255,255,0.5)', { textAlign: 'center', lineHeight: 1.7, marginBottom: 28 })}>所有提交的图片清晰度均低于 L2 下限（0.40），无法启动测量。请重新拍摄</div>
        {/* stats */}
        <div style={{ width: '100%', background: 'rgba(255,255,255,0.05)', borderRadius: 12, overflow: 'hidden', marginBottom: 28 }}>
          <div style={{ display: 'flex', padding: '9px 14px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
            <span style={M(9.5, 700, 'rgba(255,255,255,0.4)', { flex: 1, letterSpacing: '0.06em' })}>图位</span>
            <span style={M(9.5, 700, 'rgba(255,255,255,0.4)', { letterSpacing: '0.06em' })}>清晰度 / 阈值 0.40</span>
          </div>
          {stats.map(([code, name, val], i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '10px 14px', borderBottom: i<stats.length-1 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
              <div style={{ flex: 1 }}>
                <span style={F(12.5, 500, 'rgba(255,255,255,0.75)')}>{name}</span>
                <span style={M(9.5, 600, 'rgba(255,255,255,0.35)', { marginLeft: 8 })}>{code}</span>
              </div>
              <span style={M(13, 700, C.red)}>{val}</span>
            </div>
          ))}
        </div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.4)' }}>
            <span style={F(15.5, 600, '#fff')}>重新拍摄全部图位</span>
          </div>
          <div style={{ height: 46, border: '1.5px solid rgba(255,255,255,0.18)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(14, 500, 'rgba(255,255,255,0.7)')}>上传其他照片</span>
          </div>
          <div style={{ height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(13, 400, 'rgba(255,255,255,0.35)')}>取消本次检测</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── 8. 逐图位重拍清单 ────────────────────────────────────────
function Screen_ReshootList() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  const items = [
    { code: 'OVERALL',  label: '整窗正面', reason: '清晰度 0.31 < 0.40',  severity: 'fail' },
    { code: 'CORNER',   label: '拼角特写', reason: '窗框完整度 44% < 80%', severity: 'fail' },
    { code: 'HARDWARE', label: '执手五金', reason: '曝光过度，细节丢失',     severity: 'warn' },
  ];
  const sev = { fail: C.red, warn: C.amber };
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="重拍清单" sub={`${items.length} 个图位需要重拍`} back />
      <div style={{ flex: 1, padding: '10px 16px', overflow: 'hidden' }}>
        <div style={{ background: C.bgCard, borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, marginBottom: 16 }}>
          {items.map((item, i) => (
            <div key={i} style={{ padding: '14px 15px', borderBottom: i < items.length-1 ? `1px solid ${C.divider}` : 'none', display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: 10, background: sev[item.severity] + '14', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <WinGlyph s={22} color={sev[item.severity]} sw={1.5} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={F(14, 600, C.text1, { marginBottom: 3 })}>{item.label}</div>
                <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                  <span style={M(9.5, 700, C.text3, { letterSpacing: '0.06em' })}>{item.code}</span>
                  <span style={{ width: 3, height: 3, borderRadius: 2, background: C.text4 }}/>
                  <span style={M(10.5, 600, sev[item.severity])}>{item.reason}</span>
                </div>
              </div>
              <div style={{ height: 34, background: C.bgPage, border: `1px solid ${C.border}`, borderRadius: 9, padding: '0 12px', display: 'flex', alignItems: 'center', cursor: 'pointer', flexShrink: 0 }}>
                <span style={F(12.5, 600, C.text1)}>重拍</span>
              </div>
            </div>
          ))}
        </div>
        <div style={{ background: C.bgPage, borderRadius: 12, padding: '12px 15px', border: `1px solid ${C.border}` }}>
          <div style={F(12.5, 500, C.text2, { lineHeight: 1.6 })}>已通过质检的图位（整窗正面 × 2 / 执手五金 × 1）将被保留，无需重传</div>
        </div>
      </div>
      <div style={{ padding: '10px 16px 28px', flexShrink: 0 }}>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>一键重拍全部 3 项</span>
        </div>
      </div>
    </div>
  );
}

// ─── 9. 多图非同窗提示 ────────────────────────────────────────
function Screen_MultiWindowWarn() {
  const { C, F, M, StatusBar, NavBar } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="图片核验" back />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '16px 24px' }}>
        {/* two-window visual diff */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 20, alignItems: 'center' }}>
          {[{ lbl: '图 1–2', hint: '深棕色型材' }, { lbl: '图 3–4', hint: '白色型材' }].map((w, i) => (
            <React.Fragment key={i}>
              {i === 1 && <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}><span style={F(15, 700, C.text3)}>≠</span></div>}
              <div style={{ flex: 1, borderRadius: 14, overflow: 'hidden', border: `2px solid ${i===0 ? C.amber : C.red}44` }}>
                <div style={{ height: 90, background: `linear-gradient(135deg, ${i===0?'#9B8878,#7A6A5A':'#D8D8D8,#C0C0C0'})`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <WinGlyph s={36} color="rgba(255,255,255,0.4)" sw={2} />
                </div>
                <div style={{ padding: '8px 10px', background: C.bgCard }}>
                  <div style={F(11, 600, C.text1)}>{w.lbl}</div>
                  <div style={M(10, 600, C.text3)}>{w.hint}</div>
                </div>
              </div>
            </React.Fragment>
          ))}
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: C.amberLight, padding: '4px 12px', borderRadius: 8, marginBottom: 12, alignSelf: 'flex-start' }}>
          <span style={{ width: 6, height: 6, borderRadius: 3, background: C.amber }}/>
          <span style={M(10.5, 700, C.amber)}>疑似非同一扇窗户</span>
        </div>
        <div style={F(18, 700, C.ink, { letterSpacing: '-0.3px', marginBottom: 8 })}>检测到型材颜色差异较大</div>
        <div style={F(13, 400, C.text2, { lineHeight: 1.7, marginBottom: 24 })}>上传的图片中型材颜色出现明显差异，可能来自两扇不同窗户，混合测量会影响评分可靠性</div>
        {/* three options */}
        {[
          { label: '视为同一扇窗，继续测量', sub: '可能影响准确性', bg: C.bgCard, border: C.borderStrong, col: C.text1 },
          { label: '重新上传（清除当前图片）', sub: '推荐', bg: C.bgCard, border: C.accent, col: C.accent },
          { label: '分开建档，各自独立测量', sub: null, bg: C.bgCard, border: C.border, col: C.text1 },
        ].map((opt, i) => (
          <div key={i} style={{ height: 58, background: opt.bg, borderRadius: 13, border: `1.5px solid ${opt.border}`, display: 'flex', alignItems: 'center', padding: '0 16px', cursor: 'pointer', marginBottom: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={F(14, 600, opt.col)}>{opt.label}</div>
              {opt.sub && <div style={M(9.5, 600, C.accent, { marginTop: 1 })}>{opt.sub}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── 10. 免责声明 ─────────────────────────────────────────────
function Screen_Disclaimer() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  const clauses = [
    { title: '评分性质', body: '本系统基于用户提供的照片进行光学测量与工艺特征分析，评分结果为辅助参考，不构成正式质量认定或合同依据。' },
    { title: '局限性', body: '照片视角、光线、设备差异均会影响测量精度。部分工艺特征（如壁厚、中空层）在照片中不可见，系统将如实弃权，不作推断。' },
    { title: '最终认定', body: '门窗品质最终认定以实物检测、第三方检测机构报告或厂家质保文件为准。本系统评分不可代替专业鉴定。' },
    { title: '责任限制', body: '因用户提供图片不实或图片质量不足导致的评分偏差，由用户自行承担。本平台不承担因评分结果产生的任何直接或间接损失。' },
    { title: '隐私', body: '上传的照片仅用于本次检测分析，不会用于任何广告或第三方数据商业化。你有权随时删除全部记录与照片。' },
  ];
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="使用须知与免责声明" back />
      <div style={{ flex: 1, padding: '12px 20px', overflow: 'hidden' }}>
        <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 3, height: 18, background: C.accent, borderRadius: 2 }}/>
          <span style={F(13, 500, C.text2, { lineHeight: 1.6 })}>使用窗鉴前请阅读以下说明，开始检测即视为同意</span>
        </div>
        {clauses.map((c, i) => (
          <div key={i} style={{ marginBottom: 14 }}>
            <div style={F(13.5, 700, C.ink, { marginBottom: 5 })}>{i+1}. {c.title}</div>
            <div style={F(13, 400, C.text2, { lineHeight: 1.75 })}>{c.body}</div>
          </div>
        ))}
        <div style={{ marginTop: 6, background: C.bgSunk, borderRadius: 10, padding: '10px 14px', border: `1px solid ${C.border}` }}>
          <div style={M(9.5, 600, C.text3, { letterSpacing: '0.08em', lineHeight: 1.7 })}>版本 v1.2 · 生效日期 2026-01-01 · 如有疑问请联系 legal@chuangjian.app</div>
        </div>
      </div>
      <div style={{ padding: '10px 20px 28px', flexShrink: 0 }}>
        <div style={{ height: 52, background: C.ink, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(15.5, 600, '#fff')}>我已了解，开始检测</span>
        </div>
      </div>
    </div>
  );
}

// ─── 11. 证据图加载失败（嵌入报告详情内） ────────────────────
function Screen_EvidenceLoadFail() {
  const { C, F, M, StatusBar, NavBar, ScoreBar, MetaLabel, gradeColor } = window;
  return (
    <div style={{ ...SCREEN(), height: 860 }}>
      <StatusBar />
      <NavBar title="逐项证据" sub="加载部分失败" back />
      <div style={{ padding: '8px 16px 20px', flex: 1, overflow: 'hidden' }}>
        {/* failed card */}
        <div style={{ background: C.bgCard, borderRadius: 16, marginBottom: 12, border: `1px solid ${C.border}`, boxShadow: C.shadowCard, overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px 12px', borderBottom: `1px solid ${C.divider}` }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={M(10, 700, C.text3, { letterSpacing: '0.1em' })}>D4</span>
                <span style={F(15.5, 700, C.ink)}>拼角工艺</span>
              </div>
              <span style={M(22, 700, gradeColor(72), { letterSpacing: '-0.5px' })}>72</span>
            </div>
            <ScoreBar score={72} color={gradeColor(72)} height={6} />
          </div>
          {/* evidence load fail state */}
          <div style={{ margin: '12px 16px', height: 148, background: C.bgPage, borderRadius: 12, border: `1.5px dashed ${C.borderStrong}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <svg width="32" height="32" viewBox="0 0 34 34" fill="none"><rect x="3" y="3" width="28" height="28" rx="4" stroke={C.text3} strokeWidth="1.8"/><path d="M10 17h14M17 10v14" stroke={C.text3} strokeWidth="1.8" strokeLinecap="round" opacity="0.4"/><circle cx="17" cy="17" r="4" stroke={C.text3} strokeWidth="1.5" fill="none"/><path d="M22 12L12 22" stroke={C.red} strokeWidth="2" strokeLinecap="round"/></svg>
            <div style={{ textAlign: 'center' }}>
              <div style={F(13, 600, C.text1, { marginBottom: 3 })}>证据图片加载失败</div>
              <div style={F(11.5, 400, C.text3, { marginBottom: 10 })}>图片可能已过期，可重新打开报告</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: C.accentLight, padding: '6px 14px', borderRadius: 9, cursor: 'pointer' }}>
                <svg width="13" height="13" viewBox="0 0 14 14" fill="none"><path d="M2 7a5 5 0 0110 0M12 4v3h-3" stroke={C.accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                <span style={F(12.5, 600, C.accent)}>重新加载此图</span>
              </div>
            </div>
          </div>
          <div style={{ padding: '0 16px 14px' }}>
            <div style={F(13, 500, C.text1, { lineHeight: 1.65 })}>拼角胶线宽度 0.8mm，略超优秀级标准（≤0.5mm），局部轻微不均匀，无明显阶梯或错位。</div>
          </div>
        </div>
        {/* normal card below */}
        <div style={{ background: C.bgCard, borderRadius: 16, border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
            <div style={{ display: 'flex', gap: 8 }}><span style={M(10, 700, C.text3, { letterSpacing: '0.1em' })}>D3</span><span style={F(15.5, 700, C.ink)}>喷涂润泽</span></div>
            <span style={M(22, 700, gradeColor(85), { letterSpacing: '-0.5px' })}>85</span>
          </div>
          <ScoreBar score={85} color={gradeColor(85)} height={6} />
          <div style={{ marginTop: 12, height: 60, background: 'linear-gradient(135deg,#D9DDE4,#C7CCD6)', borderRadius: 10 }}/>
        </div>
      </div>
    </div>
  );
}

Object.assign(window, {
  Screen_GuestLimits, Screen_DataMigration, Screen_UploadFail, Screen_LowConfAngle,
  Screen_MultiPickBest, Screen_ImgSlotAction, Screen_L2HardReject, Screen_ReshootList,
  Screen_MultiWindowWarn, Screen_Disclaimer, Screen_EvidenceLoadFail,
});
