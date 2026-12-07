export default function BrandLogo({ inverted = false, size = 'md' }) {
  const textColor = inverted ? '#F5F0E6' : '#151519';
  const strokePrimary = inverted ? '#F5F0E6' : '#06392C';
  const height = size === 'sm' ? 26 : 32;

  return (
    <span className="brand-logo" aria-label="ÓRBITA">
      <svg
        width={height}
        height={height}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Esquinas del visor */}
        <path
          d="M4 11V6C4 4.895 4.895 4 6 4H11"
          stroke={strokePrimary}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M29 4H34C35.105 4 36 4.895 36 6V11"
          stroke={strokePrimary}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M4 29V34C4 35.105 4.895 36 6 36H11"
          stroke={strokePrimary}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M29 36H34C35.105 36 36 35.105 36 34V29"
          stroke={strokePrimary}
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Círculo orbital principal */}
        <circle
          cx="20"
          cy="20"
          r="10.5"
          stroke={strokePrimary}
          strokeWidth="2.2"
        />

        {/* Arco lila suave */}
        <path
          d="M12.2 13.2C15.9 9.2 22.4 8.6 26.8 11.9"
          stroke="#CD9BFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Centro */}
        <circle cx="20" cy="20" r="3.2" fill={strokePrimary} />

        {/* Punto orbital amarillo voltio con borde verde esmeralda */}
        <circle
          cx="28.2"
          cy="13.2"
          r="3.2"
          fill="#E6FF3A"
          stroke="#06392C"
          strokeWidth="1.8"
        />
      </svg>
      <span
        className="brand-wordmark"
        style={{ color: textColor, fontSize: size === 'sm' ? '1.15rem' : '1.4rem' }}
      >
        ÓRBITA
      </span>
    </span>
  );
}
