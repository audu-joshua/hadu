import Image from "next/image";

type AppLoaderProps = {
  label?: string;
  variant?: "light" | "dark";
  size?: "tiny" | "small" | "medium" | "large";
  className?: string;
  inline?: boolean;
};

const loaderAssets = {
  light: "/hadu-loader/hadu-loader.svg",
  dark: "/hadu-loader/hadu-loader-dark.svg",
} as const;

export function AppLoader({
  label = "Loading",
  variant = "light",
  size = "medium",
  className,
  inline = false,
}: AppLoaderProps) {
  const classes = [
    "app-loader",
    `app-loader--${size}`,
    inline ? "app-loader--inline" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  const image = (
    <Image
      alt=""
      className="app-loader__image"
      height={1319}
      loading="eager"
      src={loaderAssets[variant]}
      unoptimized
      width={1131}
    />
  );

  if (inline) {
    return (
      <span aria-hidden="true" className={classes}>
        {image}
      </span>
    );
  }

  return (
    <div aria-busy="true" aria-label={label} className={classes} role="status">
      {image}
    </div>
  );
}
