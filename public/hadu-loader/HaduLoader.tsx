import "./hadu-loader.css";

type HaduLoaderProps = {
  size?: number;
  tone?: "light" | "dark";
  label?: string;
  fullscreen?: boolean;
  className?: string;
};

export function HaduLoader({ size = 48, tone = "light", label = "Loading", fullscreen = false, className = "" }: HaduLoaderProps) {
  const loader = (
    <span role="status" aria-label={label} className={`hadu-loader hadu-loader--${tone} ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="-107 -1249 1131 1319" aria-hidden="true" focusable="false">
        <path className="hl-h" d="M226.6 -311.5V0.0H56.2V-727.5H223.1V-437.5Q242.7 -482.4 275.4 -513.2Q317.9 -552.7 390.1 -552.7Q447.3 -552.7 489.7 -527.3Q532.2 -502.0 555.7 -455.6Q579.1 -409.2 579.1 -347.7V0.0H408.7V-314.5Q408.7 -360.4 385.3 -386.5Q361.8 -412.6 319.8 -412.6Q292.5 -412.6 271.2 -400.6Q250.0 -388.7 238.3 -366.2Q226.6 -343.8 226.6 -311.5Z" />
        <path className="hl-tick" d="M142.7 -763.5 -7.4 -988.7H212.0L309.7 -763.5Z" />
        <path className="hl-dot" d="M831.5 10.3Q792.5 10.3 765.8 -15.9Q739.2 -42.0 739.2 -80.6Q739.2 -119.6 765.8 -145.8Q792.5 -171.9 831.5 -171.9Q870.6 -171.9 897.2 -145.8Q923.8 -119.6 923.8 -80.6Q923.8 -42.0 897.2 -15.9Q870.6 10.3 831.5 10.3Z" />
      </svg>
    </span>
  );
  if (!fullscreen) return loader;
  return <div className={`hadu-loader-overlay hadu-loader-overlay--${tone}`}>{loader}</div>;
}
