/* @ds-bundle: {"format":3,"namespace":"ExpoDesignSystem_58591b","components":[{"name":"Avatar","sourcePath":"components/core/Avatar.jsx"},{"name":"Badge","sourcePath":"components/core/Badge.jsx"},{"name":"Button","sourcePath":"components/core/Button.jsx"},{"name":"Card","sourcePath":"components/core/Card.jsx"},{"name":"CodeBlock","sourcePath":"components/core/CodeBlock.jsx"},{"name":"Input","sourcePath":"components/core/Input.jsx"},{"name":"StatusBadge","sourcePath":"components/core/StatusBadge.jsx"},{"name":"Tag","sourcePath":"components/core/Tag.jsx"},{"name":"NavBar","sourcePath":"components/navigation/NavBar.jsx"},{"name":"Tabs","sourcePath":"components/navigation/Tabs.jsx"}],"sourceHashes":{"components/core/Avatar.jsx":"6d7e793a3143","components/core/Badge.jsx":"8a8298449495","components/core/Button.jsx":"38325c379c98","components/core/Card.jsx":"c56245a7785b","components/core/CodeBlock.jsx":"12d684b2bd6d","components/core/Input.jsx":"9250ad0f7cf4","components/core/StatusBadge.jsx":"5ea304871e28","components/core/Tag.jsx":"89e386493971","components/navigation/NavBar.jsx":"442a46d3eff0","components/navigation/Tabs.jsx":"5c3c6f715e43"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.ExpoDesignSystem_58591b = window.ExpoDesignSystem_58591b || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// components/core/Avatar.jsx
try { (() => {
function Avatar({
  src,
  alt = '',
  size = 'md',
  initials,
  ...props
}) {
  const sizes = {
    sm: '28px',
    md: '36px',
    lg: '48px',
    xl: '64px'
  };
  const dim = sizes[size] || size;
  const fontSize = {
    sm: '11px',
    md: '14px',
    lg: '18px',
    xl: '24px'
  }[size] || '14px';
  const style = {
    width: dim,
    height: dim,
    borderRadius: 'var(--radius-avatar)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: src ? 'transparent' : 'var(--color-dark-slate)',
    color: 'var(--color-light-silver)',
    fontFamily: 'var(--font-sans)',
    fontWeight: 'var(--weight-semibold)',
    fontSize,
    overflow: 'hidden',
    flexShrink: 0,
    userSelect: 'none'
  };
  if (src) {
    return React.createElement('img', {
      src,
      alt,
      style,
      ...props
    });
  }
  return React.createElement('span', {
    style,
    'aria-label': alt,
    ...props
  }, initials || alt.slice(0, 2).toUpperCase() || '?');
}
Object.assign(__ds_scope, { Avatar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Avatar.jsx", error: String((e && e.message) || e) }); }

// components/core/Badge.jsx
try { (() => {
function Badge({
  variant = 'default',
  size = 'md',
  dot = false,
  dotColor,
  children,
  ...props
}) {
  const sizes = {
    sm: {
      fontSize: '0.7rem',
      padding: '2px 8px',
      height: '20px'
    },
    md: {
      fontSize: 'var(--text-tag)',
      padding: '3px 10px',
      height: '24px'
    },
    lg: {
      fontSize: 'var(--text-caption)',
      padding: '5px 12px',
      height: '28px'
    }
  };
  const variants = {
    default: {
      background: 'var(--bg-card)',
      color: 'var(--text-secondary)',
      border: '1px solid var(--border-card)'
    },
    dark: {
      background: 'var(--color-near-black)',
      color: 'var(--text-on-dark)',
      border: 'none'
    },
    preview: {
      background: 'rgba(129,69,181,0.10)',
      color: 'var(--color-preview-purple)',
      border: '1px solid rgba(129,69,181,0.25)'
    },
    warning: {
      background: 'rgba(171,100,0,0.10)',
      color: 'var(--color-warning-amber)',
      border: '1px solid rgba(171,100,0,0.25)'
    },
    success: {
      background: 'rgba(48,164,108,0.10)',
      color: 'var(--color-success-green)',
      border: '1px solid rgba(48,164,108,0.25)'
    }
  };
  const style = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    fontFamily: 'var(--font-sans)',
    fontWeight: 'var(--weight-medium)',
    borderRadius: 'var(--radius-badge)',
    lineHeight: '1',
    ...sizes[size],
    ...variants[variant]
  };
  const dotEl = dot ? React.createElement('span', {
    style: {
      width: '6px',
      height: '6px',
      borderRadius: '50%',
      background: dotColor || 'currentColor',
      flexShrink: 0
    }
  }) : null;
  return React.createElement('span', {
    style,
    ...props
  }, dotEl, children);
}
Object.assign(__ds_scope, { Badge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Badge.jsx", error: String((e && e.message) || e) }); }

// components/core/Button.jsx
try { (() => {
function Button({
  variant = 'default',
  pill = false,
  size = 'md',
  disabled = false,
  children,
  onClick,
  href,
  ...props
}) {
  const radius = pill ? 'var(--radius-pill)' : 'var(--radius-btn)';
  const base = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    fontFamily: 'var(--font-sans)',
    fontWeight: 'var(--weight-semibold)',
    lineHeight: 'var(--leading-body)',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
    border: 'none',
    outline: 'none',
    textDecoration: 'none',
    transition: 'box-shadow 0.15s ease, opacity 0.15s ease, background 0.15s ease',
    whiteSpace: 'nowrap',
    borderRadius: radius
  };
  const sizes = {
    sm: {
      fontSize: 'var(--text-caption)',
      padding: '4px 10px',
      height: '28px'
    },
    md: {
      fontSize: 'var(--text-body)',
      padding: '6px 14px',
      height: '36px'
    },
    lg: {
      fontSize: 'var(--text-body)',
      padding: '10px 20px',
      height: '44px'
    }
  };
  const variants = {
    default: {
      background: 'var(--bg-card)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border-input)',
      boxShadow: 'none'
    },
    dark: {
      background: 'var(--color-black)',
      color: 'var(--color-pure-white)',
      border: 'none'
    },
    ghost: {
      background: 'transparent',
      color: 'var(--text-primary)',
      border: '1px solid transparent'
    },
    link: {
      background: 'transparent',
      color: 'var(--text-link)',
      border: 'none',
      padding: '0',
      height: 'auto'
    }
  };
  const style = {
    ...base,
    ...sizes[size],
    ...variants[variant]
  };
  const handleMouseEnter = e => {
    if (disabled) return;
    if (variant === 'default') e.currentTarget.style.boxShadow = 'var(--shadow-whisper)';
    if (variant === 'dark') e.currentTarget.style.opacity = '0.85';
    if (variant === 'ghost') e.currentTarget.style.borderColor = 'var(--border-input)';
  };
  const handleMouseLeave = e => {
    if (disabled) return;
    e.currentTarget.style.boxShadow = '';
    e.currentTarget.style.opacity = disabled ? '0.45' : '1';
    if (variant === 'ghost') e.currentTarget.style.borderColor = 'transparent';
  };
  if (href) {
    return React.createElement('a', {
      href,
      style,
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
      ...props
    }, children);
  }
  return React.createElement('button', {
    style,
    disabled,
    onClick,
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    ...props
  }, children);
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Button.jsx", error: String((e && e.message) || e) }); }

// components/core/Card.jsx
try { (() => {
function Card({
  variant = 'default',
  padding = 'md',
  radius = 'md',
  shadow = false,
  children,
  style: extraStyle,
  ...props
}) {
  const padMap = {
    sm: 'var(--padding-card-sm)',
    md: 'var(--padding-card)',
    none: '0'
  };
  const radMap = {
    sm: 'var(--radius-sm)',
    md: 'var(--radius-card)',
    lg: 'var(--radius-card-lg)'
  };
  const variants = {
    default: {
      background: 'var(--bg-card)',
      border: '1px solid var(--border-card)'
    },
    dark: {
      background: 'var(--bg-dark)',
      border: '1px solid var(--border-dark)',
      color: 'var(--text-on-dark)'
    },
    ghost: {
      background: 'transparent',
      border: '1px solid var(--border-card)'
    }
  };
  const style = {
    borderRadius: radMap[radius] || radius,
    padding: padMap[padding] || padding,
    boxShadow: shadow ? 'var(--shadow-whisper)' : 'none',
    ...variants[variant],
    ...extraStyle
  };
  return React.createElement('div', {
    style,
    ...props
  }, children);
}
Object.assign(__ds_scope, { Card });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Card.jsx", error: String((e && e.message) || e) }); }

// components/core/CodeBlock.jsx
try { (() => {
function CodeBlock({
  code,
  language,
  filename,
  ...props
}) {
  const wrapStyle = {
    background: 'var(--bg-card)',
    border: '1px solid var(--border-card)',
    borderRadius: 'var(--radius-card)',
    overflow: 'hidden',
    fontFamily: 'var(--font-mono)'
  };
  const headerStyle = {
    display: filename ? 'flex' : 'none',
    alignItems: 'center',
    padding: '8px 16px',
    borderBottom: '1px solid var(--border-card)',
    background: 'var(--color-cloud-gray)',
    gap: '8px'
  };
  const filenameStyle = {
    fontSize: 'var(--text-tag)',
    color: 'var(--text-secondary)',
    fontFamily: 'var(--font-mono)'
  };
  const langStyle = {
    marginLeft: 'auto',
    fontSize: 'var(--text-tag)',
    color: 'var(--text-tertiary)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  };
  const preStyle = {
    margin: 0,
    padding: '20px',
    fontSize: 'var(--text-caption)',
    lineHeight: 'var(--leading-body)',
    overflowX: 'auto',
    color: 'var(--text-primary)',
    whiteSpace: 'pre'
  };
  return React.createElement('div', {
    style: wrapStyle,
    ...props
  }, React.createElement('div', {
    style: headerStyle
  }, filename && React.createElement('span', {
    style: filenameStyle
  }, filename), language && React.createElement('span', {
    style: langStyle
  }, language)), React.createElement('pre', {
    style: preStyle
  }, React.createElement('code', {}, code)));
}
Object.assign(__ds_scope, { CodeBlock });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/CodeBlock.jsx", error: String((e && e.message) || e) }); }

// components/core/Input.jsx
try { (() => {
function Input({
  label,
  type = 'text',
  placeholder,
  value,
  onChange,
  disabled = false,
  error,
  hint,
  ...props
}) {
  const [focused, setFocused] = React.useState(false);
  const wrapStyle = {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontFamily: 'var(--font-sans)'
  };
  const labelStyle = {
    fontSize: 'var(--text-caption)',
    fontWeight: 'var(--weight-medium)',
    color: 'var(--text-primary)'
  };
  const inputStyle = {
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--text-body)',
    color: 'var(--text-primary)',
    background: disabled ? 'var(--color-cloud-gray)' : 'var(--bg-card)',
    border: `1px solid ${error ? 'var(--color-destructive-rose)' : focused ? 'var(--color-link-cobalt)' : 'var(--border-input)'}`,
    borderRadius: 'var(--radius-input)',
    padding: '8px 12px',
    outline: 'none',
    width: '100%',
    lineHeight: 'var(--leading-body)',
    boxShadow: focused ? 'var(--focus-ring)' : 'none',
    opacity: disabled ? 0.5 : 1,
    cursor: disabled ? 'not-allowed' : 'text',
    transition: 'border-color 0.15s, box-shadow 0.15s'
  };
  const hintStyle = {
    fontSize: 'var(--text-tag)',
    color: error ? 'var(--color-destructive-rose)' : 'var(--text-tertiary)'
  };
  return React.createElement('div', {
    style: wrapStyle
  }, label && React.createElement('label', {
    style: labelStyle
  }, label), React.createElement('input', {
    type,
    placeholder,
    value,
    onChange,
    disabled,
    style: inputStyle,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    ...props
  }), (error || hint) && React.createElement('span', {
    style: hintStyle
  }, error || hint));
}
Object.assign(__ds_scope, { Input });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Input.jsx", error: String((e && e.message) || e) }); }

// components/core/StatusBadge.jsx
try { (() => {
function StatusBadge({
  status = 'operational',
  label,
  ...props
}) {
  const configs = {
    operational: {
      dot: '#30a46c',
      text: label || 'All Systems Operational'
    },
    degraded: {
      dot: '#ab6400',
      text: label || 'Partial Outage'
    },
    outage: {
      dot: '#eb8e90',
      text: label || 'Service Disruption'
    }
  };
  const cfg = configs[status] || configs.operational;
  const style = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--text-tag)',
    fontWeight: 'var(--weight-medium)',
    color: 'var(--text-primary)',
    background: 'var(--bg-card)',
    border: '1px solid var(--border-input)',
    borderRadius: 'var(--radius-badge)',
    padding: '4px 12px',
    lineHeight: '1.4'
  };
  const dotStyle = {
    width: '7px',
    height: '7px',
    borderRadius: '50%',
    background: cfg.dot,
    flexShrink: 0,
    boxShadow: `0 0 0 2px ${cfg.dot}33`
  };
  return React.createElement('span', {
    style,
    ...props
  }, React.createElement('span', {
    style: dotStyle
  }), cfg.text);
}
Object.assign(__ds_scope, { StatusBadge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/StatusBadge.jsx", error: String((e && e.message) || e) }); }

// components/core/Tag.jsx
try { (() => {
function Tag({
  children,
  onRemove,
  ...props
}) {
  const style = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--text-tag)',
    fontWeight: 'var(--weight-medium)',
    color: 'var(--text-secondary)',
    background: 'var(--bg-card)',
    border: '1px solid var(--border-card)',
    borderRadius: 'var(--radius-tag)',
    padding: '3px 10px',
    lineHeight: '1.4',
    whiteSpace: 'nowrap'
  };
  const btn = {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--text-tertiary)',
    padding: '0',
    lineHeight: '1',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center'
  };
  return React.createElement('span', {
    style,
    ...props
  }, children, onRemove && React.createElement('button', {
    style: btn,
    onClick: onRemove,
    'aria-label': 'Remove'
  }, '×'));
}
Object.assign(__ds_scope, { Tag });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Tag.jsx", error: String((e && e.message) || e) }); }

// components/navigation/NavBar.jsx
try { (() => {
function NavBar({
  logo,
  links = [],
  cta,
  statusBadge,
  transparent = false,
  ...props
}) {
  const navStyle = {
    position: 'sticky',
    top: 0,
    zIndex: 100,
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--gap-lg)',
    padding: '0 var(--container-pad)',
    height: '60px',
    background: transparent ? 'rgba(240,240,243,0.85)' : 'rgba(240,240,243,0.95)',
    backdropFilter: 'blur(12px)',
    borderBottom: '1px solid var(--border-card)',
    fontFamily: 'var(--font-sans)',
    maxWidth: '100%',
    width: '100%'
  };
  const logoStyle = {
    display: 'flex',
    alignItems: 'center',
    textDecoration: 'none',
    flexShrink: 0
  };
  const linksStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--gap-md)',
    flex: 1
  };
  const linkStyle = {
    fontSize: 'var(--text-caption)',
    fontWeight: 'var(--weight-medium)',
    color: 'var(--text-secondary)',
    textDecoration: 'none',
    padding: '4px 2px',
    transition: 'color 0.15s',
    whiteSpace: 'nowrap'
  };
  const rightStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--gap-sm)',
    marginLeft: 'auto'
  };
  return React.createElement('nav', {
    style: navStyle,
    ...props
  }, logo && React.createElement('a', {
    href: '/',
    style: logoStyle
  }, logo), React.createElement('div', {
    style: linksStyle
  }, links.map((l, i) => React.createElement('a', {
    key: i,
    href: l.href || '#',
    style: linkStyle,
    onMouseEnter: e => {
      e.target.style.color = 'var(--text-primary)';
    },
    onMouseLeave: e => {
      e.target.style.color = 'var(--text-secondary)';
    }
  }, l.label))), React.createElement('div', {
    style: rightStyle
  }, statusBadge, cta));
}
Object.assign(__ds_scope, { NavBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/NavBar.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Tabs.jsx
try { (() => {
function Tabs({
  items = [],
  activeIndex = 0,
  onChange,
  pill = false,
  ...props
}) {
  const [active, setActive] = React.useState(activeIndex);
  const wrapStyle = {
    display: 'inline-flex',
    gap: '4px',
    background: 'var(--bg-card)',
    border: '1px solid var(--border-card)',
    borderRadius: pill ? 'var(--radius-pill)' : 'var(--radius-lg)',
    padding: '4px',
    fontFamily: 'var(--font-sans)'
  };
  const tabStyle = i => ({
    padding: '6px 16px',
    fontSize: 'var(--text-caption)',
    fontWeight: 'var(--weight-medium)',
    borderRadius: pill ? 'var(--radius-pill)' : 'var(--radius-md)',
    border: 'none',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    background: i === active ? 'var(--color-black)' : 'transparent',
    color: i === active ? 'var(--color-pure-white)' : 'var(--text-secondary)',
    whiteSpace: 'nowrap'
  });
  return React.createElement('div', {
    style: wrapStyle,
    ...props
  }, items.map((item, i) => React.createElement('button', {
    key: i,
    style: tabStyle(i),
    onClick: () => {
      setActive(i);
      onChange && onChange(i);
    }
  }, item.label || item)));
}
Object.assign(__ds_scope, { Tabs });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Tabs.jsx", error: String((e && e.message) || e) }); }

__ds_ns.Avatar = __ds_scope.Avatar;

__ds_ns.Badge = __ds_scope.Badge;

__ds_ns.Button = __ds_scope.Button;

__ds_ns.Card = __ds_scope.Card;

__ds_ns.CodeBlock = __ds_scope.CodeBlock;

__ds_ns.Input = __ds_scope.Input;

__ds_ns.StatusBadge = __ds_scope.StatusBadge;

__ds_ns.Tag = __ds_scope.Tag;

__ds_ns.NavBar = __ds_scope.NavBar;

__ds_ns.Tabs = __ds_scope.Tabs;

})();
