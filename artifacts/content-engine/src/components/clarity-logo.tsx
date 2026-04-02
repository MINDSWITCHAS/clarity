interface ClarityLogoProps {
  className?: string;
  height?: number;
}

export function ClarityLogo({ className = "", height = 32 }: ClarityLogoProps) {
  const aspectRatio = 200 / 40;
  const width = height * aspectRatio;

  return (
    <img
      src="/logo.svg"
      alt="CLARITY"
      width={width}
      height={height}
      className={className}
      draggable={false}
    />
  );
}
