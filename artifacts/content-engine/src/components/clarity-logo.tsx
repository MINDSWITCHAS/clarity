interface ClarityLogoProps {
  className?: string;
  height?: number;
}

export function ClarityLogo({ className = "", height = 24 }: ClarityLogoProps) {
  const aspectRatio = 232.5 / 80;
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
