// wj-screens-e.jsx — System · Report · History · Payment edge states (11 screens)

// ─── 1. 排队中 ────────────────────────────────────────────────
function Screen_Queued() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="任务已提交" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 36px' }}>
        {/* queue illustration */}
        <div style={{ position: 'relative', marginBottom: 28 }}>
          <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
            {/* queue dots */}
            {[0,1,2,3].map(i => (
              <circle key={i} cx={24+i*24} cy={50} r={i===0?12:8} fill={i===0?C.accent:C.border} opacity={i===0?1:1-i*0.18}/>
            ))}
            {[0,1,2].map(i => (
              <path key={i} d={`M${38+i*24} 50 L${46+i*24} 50`} stroke={C.border} strokeWidth="1.5" strokeDasharray="2 2"/>
            ))}
            <text x="24" y="54" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700" fontFamily="'JetBrains Mono',monospace">你</text>
          </svg>
          <div style={{ position: 'absolute', top: -8, right: 0, background: C.accentLight, borderRadius: 10, padding: '4px 10px', border: `1px solid ${C.accent}44` }}>
            <span style={M(11, 700, C.accent)}>队列 #4</span>
          </div>
        </div>
        <div style={{ marginBottom: 8 }}><span style={{ ...M(10.5, 700, C.text3, { letterSpacing: '0.1em' }), textTransform: 'uppercase' }}>排队等候</span></div>
        <div style={F(20, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 8, textAlign: 'center' })}>服务繁忙，前方还有 3 个任务</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 26 }}>
          <span style={M(12, 500, C.text2)}>预计等待</span>
          <span style={M(20, 700, C.ink, { letterSpacing: '-1px' })}>约 2 分钟</span>
        </div>
        {/* progress bar (indeterminate) */}
        <div style={{ width: '100%', height: 5, background: C.bgSunk, borderRadius: 3, marginBottom: 26, overflow: 'hidden' }}>
          <div style={{ width: '25%', height: '100%', background: C.accent, borderRadius: 3, animation: 'queBar 2s ease-in-out infinite' }}/>
        </div>
        <div style={{ width: '100%', background: C.bgCard, borderRadius: 14, padding: '14px 16px', border: `1px solid ${C.border}`, marginBottom: 24 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 2a6 6 0 00-6 6v3L3 13h14l-1-2V8a6 6 0 00-6-6z" stroke={C.accent} strokeWidth="1.6" fill="none" strokeLinejoin="round"/><path d="M8.5 15.5a1.5 1.5 0 003 0" stroke={C.accent} strokeWidth="1.6"/></svg>
            <span style={F(13, 400, C.text2, { lineHeight: 1.55 })}>可以离开此页面，分析完成后微信通知你</span>
          </div>
        </div>
        <div style={{ width: '100%', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, height: 50, border: `1.5px solid ${C.border}`, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(14, 500, C.text2)}>离开，稍后查看</span>
          </div>
          <div style={{ flex: 1, height: 50, background: C.accent, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(14, 600, '#fff')}>留在此页等待</span>
          </div>
        </div>
      </div>
      <style>{`@keyframes queBar { 0%{transform:translateX(-100%)} 100%{transform:translateX(500%)} }`}</style>
    </div>
  );
}

// ─── 2. 超时失败 ──────────────────────────────────────────────
function Screen_Timeout() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="测量分析" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px' }}>
        <div style={{ width: 80, height: 80, borderRadius: 22, background: C.amberLight, border: `1px solid ${C.amber}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 22 }}>
          <svg width="36" height="36" viewBox="0 0 38 38" fill="none">
            <circle cx="19" cy="19" r="15" stroke={C.amber} strokeWidth="2"/>
            <path d="M19 9v10l5 5" stroke={C.amber} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M15 4h8M19 2v3" stroke={C.amber} strokeWidth="1.8" strokeLinecap="round"/>
          </svg>
        </div>
        <div style={{ ...M(10.5, 700, C.amber, { letterSpacing: '0.1em', marginBottom: 10 }), textTransform: 'uppercase' }}>分析超时</div>
        <div style={F(20, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 8, textAlign: 'center' })}>等待超过 120 秒</div>
        <div style={F(13, 400, C.text2, { textAlign: 'center', lineHeight: 1.7, marginBottom: 24 })}>分析超出最长等待时间，已自动中止。你的照片已安全保存，可直接重试无需重传</div>
        <div style={{ width: '100%', background: C.bgCard, borderRadius: 13, padding: '12px 15px', marginBottom: 28, border: `1px solid ${C.border}` }}>
          {[['超时时长','120 s'],['已上传图片','6 / 6 张'],['失败阶段','多维交叉测量'],['任务 ID','JB-20260612-00847']].map(([k,v],i)=>(
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: i<3?`1px solid ${C.divider}`:'none' }}>
              <span style={F(12.5, 400, C.text2)}>{k}</span>
              <span style={M(12, 600, C.text1)}>{v}</span>
            </div>
          ))}
        </div>
        <div style={{ width: '100%', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, height: 50, border: `1.5px solid ${C.border}`, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(13.5, 500, C.text2)}>联系客服</span>
          </div>
          <div style={{ flex: 1.8, height: 50, background: C.accent, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
            <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><path d="M3 9a8 8 0 0114-4M15 13a8 8 0 01-14 4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round"/><path d="M17 2v3.5h-3.5M1 16v-3.5h3.5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span style={F(14.5, 600, '#fff')}>重试（不重传图片）</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── 3. 服务不可用 / 维护 ─────────────────────────────────────
function Screen_ServiceDown() {
  const { C, F, M, StatusBar, NavBar } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="测量分析" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px' }}>
        <div style={{ width: 80, height: 80, borderRadius: 22, background: C.bgCard, border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 22, boxShadow: C.shadowCard }}>
          <svg width="36" height="36" viewBox="0 0 38 38" fill="none">
            <path d="M19 4l2.2 6.6h6.8l-5.4 4 2 6.4-5.6-4-5.6 4 2-6.4-5.4-4h6.8L19 4z" stroke={C.text3} strokeWidth="1.8" fill="none" strokeLinejoin="round"/>
            <path d="M6 28l6 6M26 28l6 6M10 34h18" stroke={C.text3} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <div style={{ ...M(10.5, 700, C.text3, { letterSpacing: '0.1em', marginBottom: 10 }), textTransform: 'uppercase' }}>服务维护中</div>
        <div style={F(20, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 8, textAlign: 'center' })}>检测服务暂时不可用</div>
        <div style={F(13, 400, C.text2, { textAlign: 'center', lineHeight: 1.7, marginBottom: 24 })}>测量引擎正在进行例行维护，预计在 15:30 恢复。你的照片已保存，维护结束后可继续检测</div>
        {/* countdown */}
        <div style={{ background: C.bgCard, borderRadius: 14, padding: '16px 20px', width: '100%', marginBottom: 24, border: `1px solid ${C.border}`, textAlign: 'center' }}>
          <div style={M(10, 600, C.text3, { letterSpacing: '0.1em', marginBottom: 8 })}>预计恢复</div>
          <div style={M(32, 700, C.ink, { letterSpacing: '-1.5px' })}>01:24:37</div>
          <div style={F(11.5, 400, C.text3, { marginTop: 5 })}>今日 15:30 · 北京时间</div>
        </div>
        <div style={{ width: '100%', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, height: 50, border: `1.5px solid ${C.border}`, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <span style={F(14, 500, C.text2)}>稍后再试</span>
          </div>
          <div style={{ flex: 1, height: 50, background: C.ink, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, cursor: 'pointer' }}>
            <svg width="16" height="16" viewBox="0 0 18 18" fill="none"><path d="M9 2a6 6 0 00-6 6v3l-2 3h16l-2-3V8a6 6 0 00-6-6z" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinejoin="round"/><path d="M7.5 15.5a1.5 1.5 0 003 0" stroke="#fff" strokeWidth="1.5"/></svg>
            <span style={F(14, 600, '#fff')}>恢复后通知我</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── 4. 状态不回退说明（返回后台任务） ───────────────────────
function Screen_StateResume() {
  const { C, F, M, StatusBar, NavBar } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="任务状态" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '16px 20px' }}>
        <div style={{ background: C.bgCard, borderRadius: 16, padding: '18px 18px', border: `1px solid ${C.border}`, boxShadow: C.shadowCard, marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: 13, background: C.accentLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke={C.accent} strokeWidth="1.7"/><path d="M12 7v5l3 2" stroke={C.accent} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
            <div>
              <div style={F(15, 700, C.ink)}>分析任务仍在后台运行</div>
              <div style={F(12, 400, C.text2, { marginTop: 2 })}>你离开后任务未中断</div>
            </div>
          </div>
          {/* timeline */}
          {[
            { label: '图片上传完成', time: '14:22:03', done: true },
            { label: '质检通过',     time: '14:22:18', done: true },
            { label: '测量分析中',   time: '14:22:30', done: false, active: true },
            { label: '报告生成',     time: '—',        done: false },
          ].map((s, i) => (
            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: i < 3 ? 12 : 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                <div style={{ width: 22, height: 22, borderRadius: 11, background: s.done ? C.green : s.active ? C.accent : C.bgSunk, display: 'flex', alignItems: 'center', justifyContent: 'center', border: s.active ? `2px solid ${C.accent}` : 'none' }}>
                  {s.done ? <svg width="10" height="8" viewBox="0 0 12 9" fill="none"><path d="M1 4.5l3 3 7-7" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                           : s.active ? <span style={{ width: 6, height: 6, borderRadius: 3, background: '#fff', animation: 'pulse 1.1s infinite' }}/> : null}
                </div>
                {i < 3 && <div style={{ width: 2, height: 20, background: s.done ? C.green : C.border, borderRadius: 1, marginTop: 2 }}/>}
              </div>
              <div style={{ flex: 1, paddingTop: 1 }}>
                <div style={F(13.5, s.active ? 600 : 400, s.done || s.active ? C.text1 : C.text3)}>{s.label}</div>
                <div style={M(10, 500, C.text3, { marginTop: 2 })}>{s.time}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ background: C.bgPage, borderRadius: 12, padding: '13px 15px', border: `1px solid ${C.border}`, marginBottom: 20 }}>
          <div style={F(13, 400, C.text2, { lineHeight: 1.65 })}>本次分析一旦提交，不会因离开小程序而中断或回退，无需担心中途关闭的问题。</div>
        </div>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>继续等待结果</span>
        </div>
        <div style={{ height: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13.5, 500, C.text2)}>离开，完成后通知我</span>
        </div>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.25} }`}</style>
    </div>
  );
}

// ─── 5. 不可鉴定报告 ──────────────────────────────────────────
function Screen_UnassessableReport() {
  const { C, F, M, StatusBar, NavBar, TabBar, MetaLabel } = window;
  const dims = ['型材诚意','拼角工艺','喷涂润泽','五金品质','密封胶条','排水设计','型材壁厚','隔热条材','整体比例'];
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="检测报告" sub="无法完成综合鉴定" back />
      <div style={{ flex: 1, padding: '10px 20px', overflow: 'hidden' }}>
        {/* status hero */}
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', background: C.bgCard, borderRadius: 16, padding: '18px 16px', marginBottom: 14, border: `1px solid ${C.border}`, boxShadow: C.shadowCard }}>
          <div style={{ width: 60, height: 60, borderRadius: 16, background: C.bgSunk, border: `1.5px dashed ${C.borderStrong}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke={C.text3} strokeWidth="1.7"/><path d="M9 9h.01M12 12h.01M15 15h.01" stroke={C.text3} strokeWidth="2.5" strokeLinecap="round"/></svg>
            <span style={M(9, 600, C.text3, { marginTop: 4 })}>—</span>
          </div>
          <div>
            <div style={{ marginBottom: 6 }}><MetaLabel>综合评分</MetaLabel></div>
            <div style={F(14, 600, C.text1, { marginBottom: 3 })}>本次无法完成综合鉴定</div>
            <div style={F(12, 400, C.text2, { lineHeight: 1.6 })}>所有维度均无足够证据，已全部弃权</div>
          </div>
        </div>
        {/* explanation */}
        <div style={{ background: C.amberLight, borderRadius: 13, padding: '13px 15px', marginBottom: 14, display: 'flex', gap: 10, border: `1px solid ${C.amber}28` }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" style={{ flexShrink: 0, marginTop: 1 }}><path d="M10 2L1 17h18L10 2z" stroke={C.amber} strokeWidth="1.7" fill={C.amberLight} strokeLinejoin="round"/><path d="M10 8v4" stroke={C.amber} strokeWidth="1.8" strokeLinecap="round"/><circle cx="10" cy="14.3" r="1" fill={C.amber}/></svg>
          <div style={F(12.5, 400, '#78350F', { lineHeight: 1.65 })}>可能原因：图片视角重叠导致特征区域不可见、所有图位识别置信度均低于阈值，或提交的照片均来自同一角度</div>
        </div>
        <div style={{ marginBottom: 10 }}><MetaLabel>全部 9 项维度弃权</MetaLabel></div>
        <div style={{ background: C.bgCard, borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.border}` }}>
          {dims.map((d, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '10px 15px', borderBottom: i < dims.length-1 ? `1px solid ${C.divider}` : 'none', gap: 12 }}>
              <span style={F(13, 400, C.text3, { flex: 1 })}>{d}</span>
              <div style={{ flex: 2, height: 5, borderRadius: 3, border: `1px dashed ${C.border}` }}/>
              <span style={M(10, 600, C.text4, { width: 36, textAlign: 'right' })}>弃权</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ padding: '10px 16px 0', flexShrink: 0 }}>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>重新检测</span>
        </div>
      </div>
      <TabBar active="scan" />
    </div>
  );
}

// ─── 6. 重命名记录 ────────────────────────────────────────────
function Screen_RenameRecord() {
  const { C, F, M } = window;
  const HistBgStub = () => (
    <div style={{ background: C.bgPage, padding: '54px 16px 0', filter: 'blur(1.5px)', opacity: 0.6 }}>
      {[1,2,3].map(i => <div key={i} style={{ height: 76, background: i===1?'rgba(31,111,235,0.08)':'#fff', borderRadius: 14, border: i===1?`1.5px solid rgba(31,111,235,0.3)`:`1px solid ${C.border}`, marginBottom: 10 }}/>)}
    </div>
  );
  return (
    <SheetHost bgNodes={<HistBgStub />} scrumAlpha={0.46}>
      <div style={{ padding: '20px 22px 32px' }}>
        <div style={F(17, 700, C.ink, { letterSpacing: '-0.2px', marginBottom: 4 })}>重命名记录</div>
        <div style={F(12.5, 400, C.text2, { marginBottom: 20 })}>当前名称：客厅推拉主窗</div>
        {/* input */}
        <div style={{ background: C.bgPage, borderRadius: 12, padding: '4px 16px', border: `1.5px solid ${C.accent}`, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            defaultValue="客厅推拉主窗"
            style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 15, fontWeight: 600, color: C.ink, outline: 'none', padding: '12px 0', fontFamily: "Inter,'PingFang SC',sans-serif" }}
          />
          <span style={M(11, 600, C.text3)}>6/20</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 22 }}>
          {['客厅主窗','卧室北窗','阳台推拉','书房东窗'].map(t => (
            <span key={t} style={{ ...F(12, 500, C.text2), background: C.bgPage, border: `1px solid ${C.border}`, padding: '5px 11px', borderRadius: 9, cursor: 'pointer' }}>{t}</span>
          ))}
        </div>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', marginBottom: 10, boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>保存</span>
        </div>
        <div style={{ height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13.5, 500, C.text2)}>取消</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─── 7. 删除后隐私清理提示 ───────────────────────────────────
function Screen_DeletePrivacy() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="记录已删除" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px' }}>
        <div style={{ width: 76, height: 76, borderRadius: 22, background: C.greenLight, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
          <svg width="34" height="34" viewBox="0 0 36 36" fill="none"><circle cx="18" cy="18" r="14" fill={C.green}/><path d="M10 18l5 5 11-10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
        <div style={F(20, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 8, textAlign: 'center' })}>记录已彻底删除</div>
        <div style={F(13, 400, C.text2, { textAlign: 'center', lineHeight: 1.7, marginBottom: 28 })}>所有数据已从服务器清除，无法找回</div>
        {/* cleanup checklist */}
        <div style={{ width: '100%', background: C.bgCard, borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.border}`, boxShadow: C.shadowSoft, marginBottom: 28 }}>
          <div style={{ padding: '11px 16px', background: C.bgPage, borderBottom: `1px solid ${C.border}` }}><MetaLabel>已清除内容</MetaLabel></div>
          {['原始上传图片（6 张）','测量数据与中间结果','报告文本与分数','云端备份副本','任务队列记录'].map((item, i, arr) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '11px 16px', borderBottom: i < arr.length-1 ? `1px solid ${C.divider}` : 'none' }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="7" fill={C.green}/><path d="M4.5 8l2.5 2.5 4.5-5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
              <span style={F(13, 500, C.text1)}>{item}</span>
            </div>
          ))}
        </div>
        <div style={{ width: '100%', height: 52, background: C.ink, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(15.5, 600, '#fff')}>返回检测记录</span>
        </div>
      </div>
    </div>
  );
}

// ─── 8. 补全后新报告版本提示 ─────────────────────────────────
function Screen_NewVersionAlert() {
  const { C, F, M, TierBadge, MetaLabel } = window;
  const ReportBgStub = () => (
    <div style={{ background: '#ffffff', padding: '44px 22px 0', filter: 'blur(1px)', opacity: 0.65 }}>
      <div style={{ width: 60, height: 8, background: C.bgPage, borderRadius: 4, marginBottom: 8 }}/>
      <div style={{ width: 90, height: 52, background: C.bgPage, borderRadius: 8 }}/>
    </div>
  );
  return (
    <SheetHost bgNodes={<ReportBgStub />} scrumAlpha={0.48}>
      <div style={{ padding: '20px 22px 34px' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 18 }}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: C.greenLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 2v4M12 18v4M4 12H2M22 12h-2M6.3 6.3l-1.4-1.4M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4" stroke={C.green} strokeWidth="1.7" strokeLinecap="round"/><circle cx="12" cy="12" r="4" fill={C.green}/></svg>
          </div>
          <div>
            <div style={{ ...M(9.5, 700, C.green, { letterSpacing: '0.08em', marginBottom: 5 }), textTransform: 'uppercase' }}>新版报告已生成</div>
            <div style={F(15.5, 700, C.ink)}>补全检测完成</div>
          </div>
        </div>
        {/* score diff */}
        <div style={{ background: C.bgPage, borderRadius: 13, padding: '14px 16px', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10, border: `1px solid ${C.border}` }}>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={M(9.5, 600, C.text3, { marginBottom: 5 })}>旧版 v1</div>
            <div style={M(32, 700, C.text3, { letterSpacing: '-1px' })}>72</div>
            <div style={{ marginTop: 5 }}><TierBadge tier="一般" /></div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, flexShrink: 0 }}>
            <svg width="28" height="16" viewBox="0 0 28 16" fill="none"><path d="M4 8h20M18 4l6 4-6 4" stroke={C.green} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            <span style={M(10, 700, C.green)}>+7 分</span>
          </div>
          <div style={{ textAlign: 'center', flex: 1 }}>
            <div style={M(9.5, 700, C.green, { marginBottom: 5 })}>新版 v2</div>
            <div style={M(32, 700, C.ink, { letterSpacing: '-1px' })}>79</div>
            <div style={{ marginTop: 5 }}><TierBadge tier="良好" /></div>
          </div>
        </div>
        {/* newly unlocked */}
        <div style={{ marginBottom: 6 }}><MetaLabel>新增评测维度</MetaLabel></div>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 20 }}>
          {['型材壁厚 · 84 分', '隔热条材质 · 78 分'].map(d => (
            <span key={d} style={{ ...M(11, 700, C.green), background: C.greenLight, padding: '5px 12px', borderRadius: 8 }}>✓ {d}</span>
          ))}
        </div>
        <div style={{ height: 52, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', marginBottom: 10, boxShadow: '0 6px 14px rgba(31,111,235,0.28)' }}>
          <span style={F(15.5, 600, '#fff')}>查看新版报告 v2</span>
        </div>
        <div style={{ height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13, 500, C.text3)}>保留旧版 v1 继续查看</span>
        </div>
      </div>
    </SheetHost>
  );
}

// ─── 9. 购买次数包 ────────────────────────────────────────────
function Screen_PurchasePackage() {
  const { C, F, M, StatusBar, NavBar, MetaLabel } = window;
  const pkgs = [
    { id: 'a', count: 5,  price: '9.9',  unit: '¥1.98/次', tag: null,     hot: false },
    { id: 'b', count: 10, price: '17.9', unit: '¥1.79/次', tag: '最划算', hot: true  },
    { id: 'c', count: 30, price: '39.9', unit: '¥1.33/次', tag: '大额包', hot: false },
  ];
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="检测次数包" />
      {/* current quota */}
      <div style={{ margin: '8px 16px 16px', background: C.ink, borderRadius: 14, padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div>
          <div style={M(10, 600, 'rgba(255,255,255,0.5)', { marginBottom: 4, letterSpacing: '0.08em' })}>当前余量</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
            <span style={M(30, 700, C.amber, { letterSpacing: '-1px' })}>0</span>
            <span style={M(13, 500, 'rgba(255,255,255,0.5)')}>/ 3 本月基础</span>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={M(10, 600, 'rgba(255,255,255,0.45)', { marginBottom: 4 })}>免费重置</div>
          <div style={M(13, 700, '#fff')}>07 月 01 日</div>
        </div>
      </div>
      {/* package cards */}
      <div style={{ flex: 1, padding: '0 16px', overflow: 'hidden' }}>
        <div style={{ marginBottom: 12 }}><MetaLabel>选择次数包</MetaLabel></div>
        {pkgs.map((p, i) => (
          <div key={i} style={{ background: p.hot ? C.bgCard : C.bgCard, borderRadius: 14, padding: '15px 16px', marginBottom: 11, border: p.hot ? `2px solid ${C.accent}` : `1px solid ${C.border}`, boxShadow: p.hot ? `0 4px 16px rgba(31,111,235,0.14)` : C.shadowSoft, position: 'relative', cursor: 'pointer' }}>
            {p.tag && <div style={{ position: 'absolute', top: -10, left: 16, background: C.accent, borderRadius: 7, padding: '2px 10px' }}><span style={M(9.5, 700, '#fff')}>{p.tag}</span></div>}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                  <span style={M(22, 700, C.ink, { letterSpacing: '-0.5px' })}>{p.count}</span>
                  <span style={F(13, 500, C.text2)}>次检测</span>
                </div>
                <div style={M(11, 600, C.text3, { marginTop: 3 })}>{p.unit}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
                  <span style={F(12, 500, C.text2)}>¥</span>
                  <span style={M(26, 700, p.hot ? C.accent : C.ink, { letterSpacing: '-0.5px' })}>{p.price}</span>
                </div>
                <div style={{ width: 22, height: 22, borderRadius: 11, border: `2px solid ${p.hot ? C.accent : C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 'auto', marginTop: 6 }}>
                  {p.hot && <div style={{ width: 10, height: 10, borderRadius: 5, background: C.accent }}/>}
                </div>
              </div>
            </div>
          </div>
        ))}
        {/* subscription upsell */}
        <div style={{ background: C.bgPage, borderRadius: 12, padding: '12px 15px', border: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10 }}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M10 2l1.8 5h5.2l-4.2 3 1.6 5L10 12.4 4.6 15l1.6-5L2 7h5.2L10 2z" stroke={C.amber} strokeWidth="1.5" fill="none" strokeLinejoin="round"/></svg>
          <div style={{ flex: 1 }}>
            <div style={F(13, 600, C.text1)}>无限次订阅 ¥29.9 / 月</div>
            <div style={F(11.5, 400, C.text2)}>每月不限次，适合装修季密集使用</div>
          </div>
          <span style={F(12, 500, C.accent, { cursor: 'pointer' })}>了解</span>
        </div>
      </div>
      <div style={{ padding: '12px 16px 28px', flexShrink: 0 }}>
        <div style={{ height: 54, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', boxShadow: '0 6px 16px rgba(31,111,235,0.3)' }}>
          <span style={F(16, 600, '#fff')}>立即购买 10 次 · ¥17.9</span>
        </div>
      </div>
    </div>
  );
}

// ─── 10. 支付结果 ─────────────────────────────────────────────
function Screen_PaymentResult() {
  const { C, F, M, StatusBar, NavBar } = window;
  return (
    <div style={SCREEN()}>
      <StatusBar />
      <NavBar title="支付结果" />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 32px' }}>
        <div style={{ width: 80, height: 80, borderRadius: 22, background: C.greenLight, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 22 }}>
          <svg width="38" height="38" viewBox="0 0 40 40" fill="none"><circle cx="20" cy="20" r="16" fill={C.green}/><path d="M12 20l5.5 5.5 10.5-11" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </div>
        <div style={F(22, 700, C.ink, { letterSpacing: '-0.4px', marginBottom: 6 })}>支付成功</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
          <span style={M(13, 500, C.text2)}>¥</span>
          <span style={M(32, 700, C.ink, { letterSpacing: '-1px' })}>17.9</span>
        </div>
        <div style={F(13, 400, C.text2, { marginBottom: 28, textAlign: 'center' })}>10 次检测已到账，有效期 12 个月</div>
        {/* updated quota card */}
        <div style={{ width: '100%', background: C.bgCard, borderRadius: 16, padding: '16px 18px', border: `1px solid ${C.border}`, boxShadow: C.shadowCard, marginBottom: 28 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={F(13.5, 600, C.text1)}>检测次数余量</span>
            <span style={{ ...M(10.5, 700, C.green), background: C.greenLight, padding: '2px 9px', borderRadius: 6 }}>已到账</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={M(44, 700, C.ink, { letterSpacing: '-2px' })}>10</span>
            <span style={M(16, 500, C.text3)}>次</span>
          </div>
          <div style={{ height: 6, background: C.bgSunk, borderRadius: 3, marginTop: 10, overflow: 'hidden' }}>
            <div style={{ width: '100%', height: '100%', background: C.green, borderRadius: 3 }}/>
          </div>
        </div>
        <div style={{ width: '100%', height: 54, background: C.accent, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 6px 16px rgba(31,111,235,0.28)' }}>
          <span style={F(16, 600, '#fff')}>立即开始检测</span>
        </div>
        <div style={{ height: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13.5, 500, C.text2)}>返回首页</span>
        </div>
      </div>
    </div>
  );
}

// ─── 11. 限流提示 ─────────────────────────────────────────────
function Screen_RateLimited() {
  const { C, F, M } = window;
  const HomeBg = () => (
    <div style={{ background: C.bgPage, padding: '54px 16px 0', filter: 'blur(1.5px)', opacity: 0.6 }}>
      <div style={{ background: C.ink, borderRadius: 18, height: 120, marginBottom: 14 }}/>
      <div style={{ height: 52, background: C.bgCard, borderRadius: 13, border: `1px solid ${C.border}` }}/>
    </div>
  );
  return (
    <SheetHost bgNodes={<HomeBg />} scrumAlpha={0.5}>
      <div style={{ padding: '20px 22px 34px' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
          <div style={{ width: 46, height: 46, borderRadius: 12, background: C.amberLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke={C.amber} strokeWidth="1.7"/><path d="M12 7v5l3 2" stroke={C.amber} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div>
            <div style={F(16, 700, C.ink)}>检测过于频繁</div>
            <div style={F(12, 400, C.text2, { marginTop: 2 })}>请等待后再试</div>
          </div>
        </div>
        {/* countdown */}
        <div style={{ background: C.bgPage, borderRadius: 14, padding: '18px 20px', marginBottom: 16, textAlign: 'center', border: `1px solid ${C.border}` }}>
          <div style={M(10, 600, C.text3, { marginBottom: 10, letterSpacing: '0.08em' })}>冷却倒计时</div>
          <div style={M(48, 700, C.amber, { letterSpacing: '-2px' })}>00:47</div>
        </div>
        <div style={{ background: C.bgCard, borderRadius: 11, padding: '11px 14px', marginBottom: 20, border: `1px solid ${C.border}` }}>
          <div style={F(12.5, 400, C.text2, { lineHeight: 1.65 })}>为保障所有用户的服务质量，每位用户每小时最多提交 5 次检测任务。当前 1 小时内已提交 5 次。</div>
        </div>
        <div style={{ height: 52, background: C.ink, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', marginBottom: 10 }}>
          <span style={F(15.5, 600, '#fff')}>我知道了</span>
        </div>
        <div style={{ height: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <span style={F(13, 500, C.text2)}>购买次数包（不受限制）</span>
        </div>
      </div>
    </SheetHost>
  );
}

Object.assign(window, {
  Screen_Queued, Screen_Timeout, Screen_ServiceDown, Screen_StateResume,
  Screen_UnassessableReport, Screen_RenameRecord, Screen_DeletePrivacy,
  Screen_NewVersionAlert, Screen_PurchasePackage, Screen_PaymentResult, Screen_RateLimited,
});
