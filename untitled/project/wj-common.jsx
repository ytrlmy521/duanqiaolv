// wj-common.jsx — 窗鉴 precision-instrument design system + shared components

const C = {
  bgPage:       '#F2F3F5',   // refined cool gray canvas
  bgSunk:       '#ECEEF1',   // recessed wells
  bgCard:       '#FFFFFF',
  ink:          '#0D1117',   // deepest graphite — headings / premium fills
  text1:        '#1A1D24',
  text2:        '#585F6B',
  text3:        '#9AA0AD',
  text4:        '#C2C7D0',
  accent:       '#1F6FEB',   // precision azure — single accent
  accentDark:   '#1456C8',
  accentLight:  '#EAF1FE',
  border:       '#E7E9ED',   // hairline
  borderStrong: '#D7DAE0',
  divider:      '#F1F2F4',
  green:        '#1F9D63',
  greenLight:   '#E6F4EC',
  amber:        '#C77700',
  amberLight:   '#FBF1E0',
  red:          '#DC3838',
  redLight:     '#FCEDEC',
  // grade → graphite for top, azure mid, amber/red low
  tiers: {
    '卓越': { bg: '#0D1117', text: '#FFFFFF', sub: 'rgba(255,255,255,0.55)', range: '85–100' },
    '良好': { bg: '#1F6FEB', text: '#FFFFFF', sub: 'rgba(255,255,255,0.6)',  range: '70–84' },
    '一般': { bg: '#C77700', text: '#FFFFFF', sub: 'rgba(255,255,255,0.6)',  range: '50–69' },
    '较差': { bg: '#DC3838', text: '#FFFFFF', sub: 'rgba(255,255,255,0.6)',  range: '0–49' },
  },
  shadowSoft: '0 1px 2px rgba(13,17,23,0.04), 0 1px 8px rgba(13,17,23,0.03)',
  shadowCard: '0 1px 2px rgba(13,17,23,0.04), 0 6px 20px rgba(13,17,23,0.05)',
  shadowLift: '0 2px 4px rgba(13,17,23,0.05), 0 14px 36px rgba(13,17,23,0.09)',
};

// Sans — Inter + PingFang
const F = (size, weight = 400, color = C.text1, extra = {}) => ({
  fontSize: size, fontWeight: weight, color, lineHeight: 1.45,
  fontFamily: "Inter, 'PingFang SC', -apple-system, 'Helvetica Neue', sans-serif",
  ...extra,
});
// Mono — JetBrains Mono for measurement data / metadata (engineering feel)
const M = (size, weight = 500, color = C.text1, extra = {}) => ({
  fontSize: size, fontWeight: weight, color, lineHeight: 1.3,
  fontFamily: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace",
  fontFeatureSettings: "'tnum'", letterSpacing: '-0.01em',
  ...extra,
});

// score → grade color rule (green ≥80, amber 60–79, red <60)
const gradeColor = (s) => (s >= 80 ? C.green : s >= 60 ? C.amber : C.red);

function StatusBar({ light = false }) {
  const col = light ? '#fff' : C.ink;
  return (
    <div style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 20px 0', flexShrink: 0 }}>
      <span style={M(14, 600, col)}>9:41</span>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <svg width="17" height="11" viewBox="0 0 17 11" fill="none">
          <rect x="0" y="6" width="3" height="5" rx="0.5" fill={col}/>
          <rect x="4.5" y="4" width="3" height="7" rx="0.5" fill={col}/>
          <rect x="9" y="2" width="3" height="9" rx="0.5" fill={col}/>
          <rect x="13.5" y="0" width="3" height="11" rx="0.5" fill={col}/>
        </svg>
        <svg width="15" height="11" viewBox="0 0 15 11" fill="none">
          <circle cx="7.5" cy="9.5" r="1.2" fill={col}/>
          <path d="M4.2 6.8 Q7.5 3.5 10.8 6.8" stroke={col} strokeWidth="1.4" fill="none" strokeLinecap="round"/>
          <path d="M1.5 4 Q7.5 -0.5 13.5 4" stroke={col} strokeWidth="1.4" fill="none" strokeLinecap="round"/>
        </svg>
        <svg width="25" height="12" viewBox="0 0 25 12" fill="none">
          <rect x="0.5" y="0.5" width="21" height="11" rx="2.5" stroke={col} strokeWidth="1" opacity="0.5"/>
          <rect x="22" y="3.5" width="2.5" height="5" rx="1" fill={col} opacity="0.4"/>
          <rect x="2" y="2" width="15" height="8" rx="1" fill={col}/>
        </svg>
      </div>
    </div>
  );
}

function NavBar({ title, sub = null, back = false, right = null, light = false }) {
  const col = light ? '#fff' : C.ink;
  const subcol = light ? 'rgba(255,255,255,0.6)' : C.text3;
  return (
    <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', padding: '0 16px', flexShrink: 0 }}>
      {back && (
        <div style={{ position: 'absolute', left: 14, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
          <svg width="11" height="18" viewBox="0 0 11 18" fill="none">
            <path d="M9 2L2 9l7 7" stroke={col} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      )}
      <div style={{ textAlign: 'center' }}>
        <div style={F(17, 600, col, { letterSpacing: '-0.2px' })}>{title}</div>
        {sub && <div style={M(10, 500, subcol, { marginTop: 1, letterSpacing: '0.04em' })}>{sub}</div>}
      </div>
      {right && <div style={{ position: 'absolute', right: 16 }}>{right}</div>}
    </div>
  );
}

function TabBar({ active = 'home' }) {
  const tabs = [
    { id: 'home', label: '首页',
      icon: (a, c) => <svg width="23" height="23" viewBox="0 0 24 24" fill="none"><path d="M3.5 10L12 3.5l8.5 6.5V20a1 1 0 01-1 1h-5v-6h-5v6h-5a1 1 0 01-1-1V10z" stroke={c} strokeWidth="1.7" fill={a ? C.accentLight : 'none'} strokeLinejoin="round"/></svg> },
    { id: 'scan', label: '检测',
      icon: (a, c) => <svg width="23" height="23" viewBox="0 0 24 24" fill="none"><path d="M3 8V5a2 2 0 012-2h3M16 3h3a2 2 0 012 2v3M21 16v3a2 2 0 01-2 2h-3M8 21H5a2 2 0 01-2-2v-3" stroke={c} strokeWidth="1.7" strokeLinecap="round"/><circle cx="12" cy="12" r="3.2" fill={a ? C.accentLight : 'none'} stroke={c} strokeWidth="1.7"/></svg> },
    { id: 'history', label: '记录',
      icon: (a, c) => <svg width="23" height="23" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke={c} strokeWidth="1.7" fill={a ? C.accentLight : 'none'}/><path d="M12 7.5V12l3 2" stroke={c} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg> },
  ];
  return (
    <div style={{ height: 82, borderTop: `1px solid ${C.border}`, background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'flex-start', paddingTop: 9, flexShrink: 0 }}>
      {tabs.map(t => {
        const a = t.id === active; const c = a ? C.accent : C.text3;
        return (
          <div key={t.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            {t.icon(a, c)}
            <span style={F(10, a ? 600 : 500, c)}>{t.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function ScoreBar({ score, color = C.accent, height = 6, track = C.bgSunk }) {
  return (
    <div style={{ flex: 1, background: track, borderRadius: height / 2, height, overflow: 'hidden' }}>
      <div style={{ width: `${score}%`, height: '100%', background: color, borderRadius: height / 2 }}/>
    </div>
  );
}

function ConfBadge({ level, light = false }) {
  const map = { '高': C.green, '中': C.amber, '低': C.red };
  const col = map[level] || C.text2;
  const bg = light ? 'rgba(255,255,255,0.18)' : col + '1A';
  const txt = light ? '#fff' : col;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: bg, padding: '3px 9px', borderRadius: 6 }}>
      <span style={{ width: 5, height: 5, borderRadius: 3, background: light ? '#fff' : col, display: 'inline-block' }}/>
      <span style={M(10, 600, txt, { letterSpacing: '0.02em' })}>置信 {level}</span>
    </span>
  );
}

function TierBadge({ tier, size = 'sm' }) {
  const t = C.tiers[tier] || C.tiers['良好'];
  const pad = size === 'lg' ? '4px 12px' : '2px 9px';
  return (
    <span style={{ display: 'inline-flex', background: t.bg, padding: pad, borderRadius: 6 }}>
      <span style={F(size === 'lg' ? 13 : 11, 700, t.text)}>{tier}</span>
    </span>
  );
}

// small-caps mono metadata label, optional leading tick
function MetaLabel({ children, color = C.text3, tick = false }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      {tick && <span style={{ width: 8, height: 1.5, background: color, display: 'inline-block' }}/>}
      <span style={M(10, 600, color, { textTransform: 'uppercase', letterSpacing: '0.14em' })}>{children}</span>
    </span>
  );
}

function ChevronRight({ color = C.text4, size = 12 }) {
  return (
    <svg width={size * 0.6} height={size} viewBox="0 0 7 12" fill="none">
      <path d="M1 1l5 5-5 5" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

// caliper-tick rule — signature precision motif
function TickRule({ width = 60, color = C.border }) {
  const ticks = [];
  for (let i = 0; i <= width; i += 6) ticks.push(i);
  return (
    <svg width={width} height="8" viewBox={`0 0 ${width} 8`} fill="none">
      <line x1="0" y1="7" x2={width} y2="7" stroke={color} strokeWidth="1"/>
      {ticks.map((x, i) => <line key={i} x1={x} y1={i % 3 === 0 ? 1 : 4} x2={x} y2="7" stroke={color} strokeWidth="1"/>)}
    </svg>
  );
}

Object.assign(window, { C, F, M, gradeColor, StatusBar, NavBar, TabBar, ScoreBar, ConfBadge, TierBadge, MetaLabel, ChevronRight, TickRule });
