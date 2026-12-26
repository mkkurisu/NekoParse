import type { WallpaperPattern } from "../types/models";
import {
  WALLPAPER_TILES,
  clampWallpaperOpacity,
  type SvgPrimitive,
} from "../utils/wallpaperPatterns";

interface ChatWallpaperProps {
  pattern: WallpaperPattern;
  opacity: number;
  idPrefix: string;
  className?: string;
}

function renderNode(node: SvgPrimitive, idx: number) {
  const isLine = node.tag === "line";
  const paint = node.color ?? "currentColor";
  const fill = !isLine && node.fill ? paint : "none";
  const stroke = isLine || node.stroke ? paint : "none";
  const strokeWidth = node.strokeWidth ?? (stroke !== "none" ? 1.5 : undefined);
  const common = {
    fill,
    stroke,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    opacity: node.opacity,
    transform: node.transform,
  };

  switch (node.tag) {
    case "path":
      return <path key={idx} d={node.d} {...common} />;
    case "circle":
      return <circle key={idx} cx={node.cx} cy={node.cy} r={node.r} {...common} />;
    case "line":
      return (
        <line key={idx} x1={node.x1} y1={node.y1} x2={node.x2} y2={node.y2} {...common} />
      );
    case "polygon":
      return <polygon key={idx} points={node.points} {...common} />;
    case "rect":
      return (
        <rect
          key={idx}
          x={node.x}
          y={node.y}
          width={node.width}
          height={node.height}
          rx={node.rx}
          {...common}
        />
      );
  }
}

export function ChatWallpaper({
  pattern,
  opacity,
  idPrefix,
  className = "chat-wallpaper-layer",
}: ChatWallpaperProps) {
  if (pattern === "none") {
    return null;
  }
  const tile = WALLPAPER_TILES[pattern];
  const patternId = `${idPrefix}-${pattern}`;
  const safeOpacity = clampWallpaperOpacity(opacity);

  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      style={{ opacity: safeOpacity }}
    >
      <defs>
        <pattern
          id={patternId}
          patternUnits="userSpaceOnUse"
          width={tile.width}
          height={tile.height}
        >
          {tile.nodes.map(renderNode)}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
