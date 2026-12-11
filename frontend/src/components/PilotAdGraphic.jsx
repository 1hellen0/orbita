import { forwardRef, useId } from 'react';

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > maxChars ? `${word.slice(0, maxChars - 1)}…` : word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function getDimensions(formato) {
  const f = String(formato || '').toLowerCase();
  if (f.includes('9:16') || f.includes('story')) {
    return { w: 540, h: 960, mode: 'story' };
  }
  if (f.includes('16:9') || f.includes('banner')) {
    return { w: 960, h: 540, mode: 'banner' };
  }
  return { w: 720, h: 900, mode: 'post' };
}

function hexToRgb(hex) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return { r: 6, g: 57, b: 44 };
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

function isLightHex(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

function rgbaFromHex(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function resolveStyleTheme(pieza) {
  const estilo = String(pieza?.estilo_visual || 'editorial');
  const palette = Array.isArray(pieza?.paleta_colores) ? pieza.paleta_colores : [];
  const c0 = /^#[0-9a-fA-F]{6}$/.test(palette[0] || '') ? palette[0] : '#06392C';
  const c1 = /^#[0-9a-fA-F]{6}$/.test(palette[1] || '') ? palette[1] : '#CD9BFF';
  const c2 = /^#[0-9a-fA-F]{6}$/.test(palette[2] || '') ? palette[2] : '#E6FF3A';

  const contrastRaw = String(pieza?.contraste_texto || '').trim().toLowerCase();
  const isLightBg =
    contrastRaw === 'dark'
      ? true
      : contrastRaw === 'light'
        ? false
        : estilo === 'minimal_apple' || isLightHex(c0);

  const ctaIsLight = isLightHex(c2);
  const ctaText = ctaIsLight ? '#151519' : '#FFFFFF';
  const secondaryReadable =
    isLightBg && isLightHex(c1) ? '#47464B' : !isLightBg && !isLightHex(c1) ? '#E8E1D2' : c1;

  if (isLightBg) {
    return {
      estilo,
      isLight: true,
      bg: c0,
      ink: '#1D1D1F',
      secondary: secondaryReadable,
      accent: c2,
      ctaText,
      badgeBg: c2,
      badgeText: ctaText,
      cardBg: 'rgba(255, 255, 255, 0.94)',
      cardInk: '#1D1D1F',
      scrimTop: rgbaFromHex(c0, 0.88),
      scrimMid: rgbaFromHex(c0, 0.72),
      scrimBot: rgbaFromHex(c0, 0.92),
      borderStroke: 'rgba(29, 29, 31, 0.16)',
    };
  }

  return {
    estilo,
    isLight: false,
    bg: c0,
    ink: '#F5F0E6',
    secondary: secondaryReadable,
    accent: c2,
    ctaText,
    badgeBg: c2,
    badgeText: ctaText,
    cardBg: 'rgba(245, 240, 230, 0.96)',
    cardInk: '#151519',
    scrimTop: rgbaFromHex(c0, 0.8),
    scrimMid: 'rgba(21, 21, 25, 0.56)',
    scrimBot: rgbaFromHex(c0, 0.9),
    borderStroke: 'rgba(245, 240, 230, 0.24)',
  };
}

const PilotAdGraphic = forwardRef(function PilotAdGraphic({ pieza, formatoOverride }, ref) {
  const uid = useId().replace(/:/g, '');
  const clipId = `pilot-clip-${uid}`;
  const gradId = `pilot-grad-${uid}`;

  const effectiveFormato = formatoOverride || pieza?.formato || 'Post IG 4:5';
  const { w, h, mode } = getDimensions(effectiveFormato);
  const theme = resolveStyleTheme(pieza);
  const imagenIaUrl =
    typeof pieza?.imagen_ia_url === 'string' && pieza.imagen_ia_url.trim()
      ? pieza.imagen_ia_url.trim()
      : null;

  const brand = String(pieza?.marca_visible || 'ÓRBITA').trim().slice(0, 36);
  const formatoLabel = String(effectiveFormato).trim();
  const badge = String(pieza?.badge_oferta || '').trim().slice(0, 34);
  const headlineLines = wrapLines(
    pieza?.titular_principal || 'Campaña Piloto',
    mode === 'banner' ? 30 : mode === 'story' ? 18 : 22,
    mode === 'banner' ? 2 : 3
  );
  const subLines = wrapLines(
    pieza?.subtitular || '',
    mode === 'banner' ? 48 : mode === 'story' ? 28 : 36,
    2
  );
  const priceHook = String(pieza?.precio_o_gancho || '').trim().slice(0, 44);
  const beneficios = Array.isArray(pieza?.beneficios)
    ? pieza.beneficios.map((b) => String(b || '').trim()).filter(Boolean).slice(0, 3)
    : [];
  const ctaText = String(pieza?.cta || 'Explorar propuesta').trim().slice(0, 32);

  const pad = mode === 'banner' ? 48 : 52;
  const radius = mode === 'banner' ? 24 : 26;

  if (mode === 'banner') {
    const ctaW = Math.min(340, Math.max(200, ctaText.length * 12 + 56));
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${w} ${h}`}
        className="pilot-svg-canvas"
        role="img"
        aria-label={`Pieza gráfica ${formatoLabel}: ${pieza?.titular_principal || ''}`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect width={w} height={h} rx={radius} />
          </clipPath>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={theme.scrimTop} />
            <stop offset="55%" stopColor={theme.scrimMid} />
            <stop offset="100%" stopColor={theme.scrimBot} />
          </linearGradient>
        </defs>

        <rect width={w} height={h} rx={radius} fill={theme.bg} />
        {imagenIaUrl ? (
          <>
            <image
              href={imagenIaUrl}
              x="0"
              y="0"
              width={w}
              height={h}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${clipId})`}
            />
            <rect width={w} height={h} rx={radius} fill={`url(#${gradId})`} />
          </>
        ) : (
          <circle cx={w - 90} cy={90} r="180" fill={theme.secondary} fillOpacity="0.18" />
        )}
        <rect
          x="16"
          y="16"
          width={w - 32}
          height={h - 32}
          rx="18"
          fill="none"
          stroke={theme.borderStroke}
          strokeWidth="2"
        />

        {/* Header */}
        <text
          x={pad}
          y={66}
          fill={theme.ink}
          fontFamily="Instrument Sans, Arial, sans-serif"
          fontSize="20"
          fontWeight="700"
          letterSpacing="1.5"
        >
          {brand.toUpperCase()}
        </text>
        <text
          x={w - pad}
          y={66}
          textAnchor="end"
          fill={theme.isLight ? theme.secondary : theme.secondary}
          fontFamily="Red Hat Mono, monospace"
          fontSize="15"
          fontWeight="600"
        >
          {formatoLabel}
        </text>

        {/* Badge */}
        {badge && (
          <g transform={`translate(${pad}, 92)`}>
            <rect
              width={Math.min(380, badge.length * 10 + 36)}
              height="34"
              rx="17"
              fill={theme.badgeBg}
              stroke={theme.isLight ? '#D2D2D7' : '#151519'}
              strokeWidth="2"
            />
            <text
              x="18"
              y="22"
              fill={theme.badgeText}
              fontFamily="Red Hat Mono, monospace"
              fontSize="14"
              fontWeight="700"
            >
              {badge.toUpperCase()}
            </text>
          </g>
        )}

        {/* Headline */}
        <text
          x={pad}
          y={badge ? 174 : 138}
          fill={theme.ink}
          fontFamily={theme.isLight ? 'Instrument Sans, Arial, sans-serif' : 'Faustina, Georgia, serif'}
          fontSize="46"
          fontWeight="700"
        >
          {headlineLines.map((line, i) => (
            <tspan key={i} x={pad} dy={i === 0 ? 0 : 52}>
              {line}
            </tspan>
          ))}
        </text>

        {/* Subheadline */}
        {subLines.length > 0 && (
          <text
            x={pad}
            y={badge ? 280 : 254}
            fill={theme.ink}
            fillOpacity="0.88"
            fontFamily="Instrument Sans, Arial, sans-serif"
            fontSize="21"
          >
            {subLines.map((line, i) => (
              <tspan key={i} x={pad} dy={i === 0 ? 0 : 28}>
                {line}
              </tspan>
            ))}
          </text>
        )}

        {/* Right card: Price + Benefits */}
        <rect
          x={555}
          y={115}
          width={355}
          height={315}
          rx="18"
          fill={theme.cardBg}
          stroke={theme.isLight ? '#D2D2D7' : '#151519'}
          strokeWidth="2.5"
        />
        {priceHook ? (
          <>
            <text
              x={580}
              y={154}
              fill="#6E6E73"
              fontFamily="Red Hat Mono, monospace"
              fontSize="13"
              fontWeight="700"
            >
              OFERTA DESTACADA
            </text>
            <text
              x={580}
              y={194}
              fill={theme.cardInk}
              fontFamily={theme.isLight ? 'Instrument Sans, Arial, sans-serif' : 'Faustina, Georgia, serif'}
              fontSize="28"
              fontWeight="700"
            >
              {wrapLines(priceHook, 20, 2).map((l, idx) => (
                <tspan key={idx} x={580} dy={idx === 0 ? 0 : 32}>
                  {l}
                </tspan>
              ))}
            </text>
          </>
        ) : null}

        {beneficios.map((b, idx) => {
          const baseY = priceHook ? 268 + idx * 46 : 168 + idx * 58;
          const shortB = b.length > 34 ? `${b.slice(0, 33)}…` : b;
          return (
            <g key={idx} transform={`translate(580, ${baseY})`}>
              <circle
                cx="9"
                cy="-5"
                r="8"
                fill={theme.accent}
                stroke={theme.isLight ? '#D2D2D7' : '#151519'}
                strokeWidth="1.5"
              />
              <text
                x="26"
                y="0"
                fill={theme.cardInk}
                fontFamily="Instrument Sans, Arial, sans-serif"
                fontSize="16"
                fontWeight="600"
              >
                {shortB}
              </text>
            </g>
          );
        })}

        {/* CTA */}
        <g transform={`translate(${pad}, ${h - 108})`}>
          <rect
            width={ctaW}
            height="54"
            rx="27"
            fill={theme.accent}
            stroke={theme.isLight ? theme.accent : '#151519'}
            strokeWidth="2.5"
          />
          <text
            x={ctaW / 2}
            y="34"
            textAnchor="middle"
            fill={theme.ctaText}
            fontFamily="Instrument Sans, Arial, sans-serif"
            fontSize="20"
            fontWeight="700"
          >
            {ctaText}
          </text>
        </g>
      </svg>
    );
  }

  // Vertical layout for Post IG 4:5 (720x900) and Story 9:16 (540x960)
  const isStory = mode === 'story';
  const headlineSize = isStory ? 46 : 54;
  const headlineGap = isStory ? 54 : 62;
  const headerY = 66;
  const badgeY = 104;
  const headlineY = badge ? (isStory ? 196 : 194) : 154;
  const afterHeadlineY = headlineY + Math.max(1, headlineLines.length) * headlineGap + 8;
  const subSize = isStory ? 22 : 24;
  const priceBoxY = afterHeadlineY + Math.max(1, subLines.length) * 32 + 24;
  const benefitsStartY = priceHook ? priceBoxY + 124 : priceBoxY + 12;
  const ctaW = Math.min(w - pad * 2, Math.max(250, ctaText.length * 13 + 72));
  const ctaY = h - 118;

  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      className="pilot-svg-canvas"
      role="img"
      aria-label={`Pieza gráfica ${formatoLabel}: ${pieza?.titular_principal || ''}`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width={w} height={h} rx={radius} />
        </clipPath>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={theme.scrimTop} />
          <stop offset="48%" stopColor={theme.scrimMid} />
          <stop offset="100%" stopColor={theme.scrimBot} />
        </linearGradient>
      </defs>

      <rect width={w} height={h} rx={radius} fill={theme.bg} />
      {imagenIaUrl ? (
        <>
          <image
            href={imagenIaUrl}
            x="0"
            y="0"
            width={w}
            height={h}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
          <rect width={w} height={h} rx={radius} fill={`url(#${gradId})`} />
        </>
      ) : (
        <>
          <circle cx={w - 60} cy={130} r="170" fill={theme.secondary} fillOpacity="0.16" />
          <circle cx={70} cy={h - 90} r="140" fill={theme.accent} fillOpacity="0.1" />
        </>
      )}
      <rect
        x="18"
        y="18"
        width={w - 36}
        height={h - 36}
        rx="20"
        fill="none"
        stroke={theme.borderStroke}
        strokeWidth="2"
      />

      {/* Top Bar */}
      <text
        x={pad}
        y={headerY}
        fill={theme.ink}
        fontFamily="Instrument Sans, Arial, sans-serif"
        fontSize="20"
        fontWeight="700"
        letterSpacing="1.5"
      >
        {brand.toUpperCase()}
      </text>
      <text
        x={w - pad}
        y={headerY}
        textAnchor="end"
        fill={theme.secondary}
        fontFamily="Red Hat Mono, monospace"
        fontSize="15"
        fontWeight="600"
      >
        {formatoLabel}
      </text>

      {/* Offer Badge */}
      {badge && (
        <g transform={`translate(${pad}, ${badgeY})`}>
          <rect
            width={Math.min(w - pad * 2, badge.length * 10.5 + 38)}
            height="36"
            rx="18"
            fill={theme.badgeBg}
            stroke={theme.isLight ? '#D2D2D7' : '#151519'}
            strokeWidth="2"
          />
          <text
            x="19"
            y="23"
            fill={theme.badgeText}
            fontFamily="Red Hat Mono, monospace"
            fontSize="14"
            fontWeight="700"
          >
            {badge.toUpperCase()}
          </text>
        </g>
      )}

      {/* Headline */}
      <text
        x={pad}
        y={headlineY}
        fill={theme.ink}
        fontFamily={theme.isLight ? 'Instrument Sans, Arial, sans-serif' : 'Faustina, Georgia, serif'}
        fontSize={headlineSize}
        fontWeight="700"
      >
        {headlineLines.map((line, i) => (
          <tspan key={i} x={pad} dy={i === 0 ? 0 : headlineGap}>
            {line}
          </tspan>
        ))}
      </text>

      {/* Subheadline */}
      {subLines.length > 0 && (
        <text
          x={pad}
          y={afterHeadlineY}
          fill={theme.ink}
          fillOpacity="0.9"
          fontFamily="Instrument Sans, Arial, sans-serif"
          fontSize={subSize}
        >
          {subLines.map((line, i) => (
            <tspan key={i} x={pad} dy={i === 0 ? 0 : 32}>
              {line}
            </tspan>
          ))}
        </text>
      )}

      {/* Price / Hook Card */}
      {priceHook && (
        <g transform={`translate(${pad}, ${priceBoxY})`}>
          <rect
            width={w - pad * 2}
            height="92"
            rx="16"
            fill={theme.cardBg}
            stroke={theme.isLight ? '#D2D2D7' : '#151519'}
            strokeWidth="2.5"
          />
          <text
            x="22"
            y="31"
            fill="#6E6E73"
            fontFamily="Red Hat Mono, monospace"
            fontSize="13"
            fontWeight="700"
          >
            PRECIO / OFERTA VERIFICADA
          </text>
          <text
            x="22"
            y="68"
            fill={theme.cardInk}
            fontFamily={theme.isLight ? 'Instrument Sans, Arial, sans-serif' : 'Faustina, Georgia, serif'}
            fontSize={isStory ? 26 : 31}
            fontWeight="700"
          >
            {priceHook}
          </text>
        </g>
      )}

      {/* Benefits list */}
      {beneficios.map((b, idx) => {
        const y = benefitsStartY + idx * 48;
        if (y > ctaY - 34) return null;
        const maxChars = isStory ? 34 : 46;
        const text = b.length > maxChars ? `${b.slice(0, maxChars - 1)}…` : b;
        return (
          <g key={idx} transform={`translate(${pad}, ${y})`}>
            <circle
              cx="11"
              cy="-6"
              r="10"
              fill={theme.accent}
              stroke={theme.isLight ? theme.accent : '#151519'}
              strokeWidth="1.5"
            />
            <text
              x="32"
              y="0"
              fill={theme.ink}
              fontFamily="Instrument Sans, Arial, sans-serif"
              fontSize={isStory ? 18 : 20}
              fontWeight="500"
            >
              {text}
            </text>
          </g>
        );
      })}

      {/* CTA Button */}
      <g transform={`translate(${pad}, ${ctaY})`}>
        <rect
          width={ctaW}
          height="58"
          rx="29"
          fill={theme.accent}
          stroke={theme.isLight ? theme.accent : '#151519'}
          strokeWidth="2.5"
        />
        <text
          x={ctaW / 2}
          y="36"
          textAnchor="middle"
          fill={theme.ctaText}
          fontFamily="Instrument Sans, Arial, sans-serif"
          fontSize="21"
          fontWeight="700"
        >
          {ctaText}
        </text>
      </g>

      {/* Watermark */}
      <text
        x={w - pad}
        y={h - 36}
        textAnchor="end"
        fill={theme.ink}
        fillOpacity="0.55"
        fontFamily="Red Hat Mono, monospace"
        fontSize="13"
      >
        ÓRBITA · PILOTO VISUAL
      </text>
    </svg>
  );
});

export default PilotAdGraphic;
