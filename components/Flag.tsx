import React from "react";

const W = 24;
const H = 16;

/** Horizontal or vertical bands, with optional relative weights. */
function Bands({
  dir = "h",
  colors,
  weights,
}: {
  dir?: "h" | "v";
  colors: string[];
  weights?: number[];
}) {
  const total = weights ? weights.reduce((sum, w) => sum + w, 0) : colors.length;
  let offset = 0;
  return (
    <>
      {colors.map((color, i) => {
        const part = (weights?.[i] ?? 1) / total;
        const start = offset;
        offset += part;
        return dir === "h" ? (
          <rect key={i} y={start * H} width={W} height={part * H + 0.05} fill={color} />
        ) : (
          <rect key={i} x={start * W} width={part * W + 0.05} height={H} fill={color} />
        );
      })}
    </>
  );
}

function star(cx: number, cy: number, r: number, fill: string, inner = r * 0.382) {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return <polygon points={points.join(" ")} fill={fill} />;
}

function crescent(cx: number, cy: number, r: number, fill: string, behind: string) {
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={fill} />
      <circle cx={cx + r * 0.45} cy={cy} r={r * 0.82} fill={behind} />
    </>
  );
}

function NordicCross({ bg, cross, inner }: { bg: string; cross: string; inner?: string }) {
  return (
    <>
      <rect width={W} height={H} fill={bg} />
      <path d="M7.5 0v16M0 8h24" stroke={cross} strokeWidth="4.2" />
      {inner && <path d="M7.5 0v16M0 8h24" stroke={inner} strokeWidth="2.1" />}
    </>
  );
}

const FLAGS: Record<string, React.ReactNode> = {
  US: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      {[0, 2, 4, 6, 8, 10, 12].map((y) => (
        <rect key={y} y={y} width="24" height="1.23" fill="#c33b3b" />
      ))}
      <rect width="11" height="8.6" fill="#2b3d72" />
      {[1.5, 4, 6.5].map((y) => (
        <g key={y}>
          <circle cx="2.6" cy={y} r="0.6" fill="#fff" />
          <circle cx="5.3" cy={y} r="0.6" fill="#fff" />
          <circle cx="8" cy={y} r="0.6" fill="#fff" />
        </g>
      ))}
    </>
  ),
  GB: (
    <>
      <rect width="24" height="16" fill="#26356b" />
      <path d="M0 0l24 16M24 0L0 16" stroke="#fff" strokeWidth="3" />
      <path d="M0 0l24 16M24 0L0 16" stroke="#c33b3b" strokeWidth="1.2" />
      <path d="M12 0v16M0 8h24" stroke="#fff" strokeWidth="4.4" />
      <path d="M12 0v16M0 8h24" stroke="#c33b3b" strokeWidth="2.2" />
    </>
  ),
  DE: (
    <>
      <rect width="24" height="5.33" fill="#222" />
      <rect y="5.33" width="24" height="5.33" fill="#c33b3b" />
      <rect y="10.66" width="24" height="5.34" fill="#e0b53c" />
    </>
  ),
  FR: (
    <>
      <rect width="8" height="16" fill="#26356b" />
      <rect x="8" width="8" height="16" fill="#f2f2f2" />
      <rect x="16" width="8" height="16" fill="#c33b3b" />
    </>
  ),
  BR: (
    <>
      <rect width="24" height="16" fill="#2e8a4c" />
      <path d="M12 2l9 6-9 6-9-6z" fill="#e7c84a" />
      <circle cx="12" cy="8" r="3" fill="#2b3d72" />
    </>
  ),
  IN: (
    <>
      <rect width="24" height="5.33" fill="#e08a3c" />
      <rect y="5.33" width="24" height="5.33" fill="#f2f2f2" />
      <rect y="10.66" width="24" height="5.34" fill="#3c8a4c" />
      <circle cx="12" cy="8" r="1.5" fill="#2b3d72" />
    </>
  ),
  NO: (
    <>
      <rect width="24" height="16" fill="#c33b3b" />
      <path d="M7 0v16M0 8h24" stroke="#fff" strokeWidth="4.4" />
      <path d="M7 0v16M0 8h24" stroke="#26356b" strokeWidth="2.2" />
    </>
  ),
  JP: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      <circle cx="12" cy="8" r="4" fill="#c33b3b" />
    </>
  ),
  CA: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      <rect width="6" height="16" fill="#c33b3b" />
      <rect x="18" width="6" height="16" fill="#c33b3b" />
      <path d="M12 4l1.4 3 2-1-1 3 2 1-3 1 .4 2-2-.8L11.8 14l.4-2-3-1 2-1-1-3 2 1z" fill="#c33b3b" />
    </>
  ),
  ES: (
    <>
      <rect width="24" height="16" fill="#c33b3b" />
      <rect y="4" width="24" height="8" fill="#e7c84a" />
    </>
  ),
  PL: (
    <>
      <rect width="24" height="8" fill="#f2f2f2" />
      <rect y="8" width="24" height="8" fill="#c33b3b" />
    </>
  ),
  AU: (
    <>
      <rect width="24" height="16" fill="#26356b" />
      <path d="M0 0l9 6M9 0L0 6" stroke="#fff" strokeWidth="1.4" opacity="0.9" />
      <circle cx="17" cy="5" r="1" fill="#fff" />
      <circle cx="20" cy="10" r="1" fill="#fff" />
      <circle cx="15" cy="12" r="0.8" fill="#fff" />
    </>
  ),
  RU: <Bands colors={["#f2f2f2", "#2b3d72", "#c33b3b"]} />,
  MA: (
    <>
      <rect width="24" height="16" fill="#c1272d" />
      {star(12, 8, 4.9, "#006233", 2)}
    </>
  ),
  NL: <Bands colors={["#ae1c28", "#f2f2f2", "#21468b"]} />,
  IT: <Bands dir="v" colors={["#009246", "#f2f2f2", "#ce2b37"]} />,
  BE: <Bands dir="v" colors={["#1a1a1a", "#fdda24", "#ef3340"]} />,
  IE: <Bands dir="v" colors={["#169b62", "#f2f2f2", "#ff883e"]} />,
  AT: <Bands colors={["#ed2939", "#f2f2f2", "#ed2939"]} />,
  CH: (
    <>
      <rect width="24" height="16" fill="#d52b1e" />
      <rect x="10.2" y="4" width="3.6" height="8" fill="#fff" />
      <rect x="8" y="6.2" width="8" height="3.6" fill="#fff" />
    </>
  ),
  SE: <NordicCross bg="#006aa7" cross="#fecc00" />,
  DK: <NordicCross bg="#c8102e" cross="#f2f2f2" />,
  FI: <NordicCross bg="#f2f2f2" cross="#002f6c" />,
  IS: <NordicCross bg="#02529c" cross="#f2f2f2" inner="#dc1e35" />,
  PT: (
    <>
      <rect width="24" height="16" fill="#da291c" />
      <rect width="9.6" height="16" fill="#046a38" />
      <circle cx="9.6" cy="8" r="3.4" fill="#ffe900" />
      <circle cx="9.6" cy="8" r="2" fill="#da291c" />
      <circle cx="9.6" cy="8" r="1.1" fill="#f2f2f2" />
    </>
  ),
  CZ: (
    <>
      <rect width="24" height="8" fill="#f2f2f2" />
      <rect y="8" width="24" height="8" fill="#d7141a" />
      <path d="M0 0l10 8-10 8z" fill="#11457e" />
    </>
  ),
  GR: (
    <>
      {Array.from({ length: 9 }).map((_, i) => (
        <rect
          key={i}
          y={(i * H) / 9}
          width="24"
          height={H / 9 + 0.05}
          fill={i % 2 === 0 ? "#0d5eaf" : "#f2f2f2"}
        />
      ))}
      <rect width="9.6" height="8.9" fill="#0d5eaf" />
      <path d="M4.8 0v8.9M0 4.45h9.6" stroke="#f2f2f2" strokeWidth="1.8" />
    </>
  ),
  UA: <Bands colors={["#005bbb", "#ffd500"]} />,
  RO: <Bands dir="v" colors={["#002b7f", "#fcd116", "#ce1126"]} />,
  HU: <Bands colors={["#ce2939", "#f2f2f2", "#477050"]} />,
  HR: (
    <>
      <Bands colors={["#ff0000", "#f2f2f2", "#171796"]} />
      {Array.from({ length: 6 }).map((_, i) => (
        <rect
          key={i}
          x={9.6 + (i % 3) * 1.6}
          y={5.4 + Math.floor(i / 3) * 1.6}
          width="1.6"
          height="1.6"
          fill={i % 2 === 0 ? "#ff0000" : "#f2f2f2"}
        />
      ))}
    </>
  ),
  RS: (
    <>
      <Bands colors={["#c6363c", "#0c4076", "#f2f2f2"]} />
      <path d="M8.4 6h3.2v3l-1.6 1.8L8.4 9z" fill="#c6363c" stroke="#f2f2f2" strokeWidth="0.5" />
    </>
  ),
  BG: <Bands colors={["#f2f2f2", "#00966e", "#d62612"]} />,
  TR: (
    <>
      <rect width="24" height="16" fill="#e30a17" />
      {crescent(9.6, 8, 3.6, "#f2f2f2", "#e30a17")}
      {star(14.7, 8, 1.9, "#f2f2f2")}
    </>
  ),
  IL: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      <rect y="2.3" width="24" height="1.8" fill="#0038b8" />
      <rect y="11.9" width="24" height="1.8" fill="#0038b8" />
      <polygon points="12,4.9 15.4,11 8.6,11" fill="none" stroke="#0038b8" strokeWidth="0.7" />
      <polygon points="12,11.1 8.6,5 15.4,5" fill="none" stroke="#0038b8" strokeWidth="0.7" />
    </>
  ),
  CN: (
    <>
      <rect width="24" height="16" fill="#de2910" />
      {star(5.2, 4.6, 2.6, "#ffde00")}
      {star(10, 2.4, 0.9, "#ffde00")}
      {star(11.6, 4.4, 0.9, "#ffde00")}
      {star(11.4, 6.9, 0.9, "#ffde00")}
      {star(9.7, 8.9, 0.9, "#ffde00")}
    </>
  ),
  KR: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      <circle cx="12" cy="8" r="3.4" fill="#0047a0" />
      <path d="M8.6 8a3.4 3.4 0 0 1 6.8 0z" fill="#cd2e3a" />
      <circle cx="10.3" cy="8" r="1.7" fill="#cd2e3a" />
      <circle cx="13.7" cy="8" r="1.7" fill="#0047a0" />
    </>
  ),
  ID: <Bands colors={["#ce1126", "#f2f2f2"]} />,
  PH: (
    <>
      <rect width="24" height="8" fill="#0038a8" />
      <rect y="8" width="24" height="8" fill="#ce1126" />
      <path d="M0 0l10 8-10 8z" fill="#f2f2f2" />
      <circle cx="3.4" cy="8" r="1.6" fill="#fcd116" />
      {star(3.4, 3.2, 0.9, "#fcd116")}
      {star(3.4, 12.8, 0.9, "#fcd116")}
      {star(6.8, 8, 0.9, "#fcd116")}
    </>
  ),
  VN: (
    <>
      <rect width="24" height="16" fill="#da251d" />
      {star(12, 8, 3.6, "#ffff00")}
    </>
  ),
  SG: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      <rect width="24" height="8" fill="#ed2939" />
      {crescent(5.6, 4, 2.5, "#f2f2f2", "#ed2939")}
      {star(9.6, 4, 1.1, "#f2f2f2")}
    </>
  ),
  TH: <Bands colors={["#a51931", "#f4f5f8", "#2d2a4a", "#f4f5f8", "#a51931"]} />,
  NZ: (
    <>
      <rect width="24" height="16" fill="#00247d" />
      <path d="M0 0l9.6 8M9.6 0L0 8" stroke="#f2f2f2" strokeWidth="1.6" />
      <path d="M4.8 0v8M0 4h9.6" stroke="#f2f2f2" strokeWidth="2.4" />
      <path d="M4.8 0v8M0 4h9.6" stroke="#cc142b" strokeWidth="1.2" />
      {star(17, 4.8, 1.2, "#cc142b")}
      {star(20.4, 8, 1.2, "#cc142b")}
      {star(16.4, 11.6, 1.2, "#cc142b")}
      {star(20.4, 12.8, 1.2, "#cc142b")}
    </>
  ),
  MX: (
    <>
      <Bands dir="v" colors={["#006847", "#f2f2f2", "#ce1126"]} />
      <circle cx="12" cy="8" r="1.8" fill="#8a6a2f" />
      <circle cx="12" cy="8" r="2.7" fill="none" stroke="#006847" strokeWidth="0.5" />
    </>
  ),
  AR: (
    <>
      <Bands colors={["#74acdf", "#f2f2f2", "#74acdf"]} />
      <circle cx="12" cy="8" r="2.1" fill="#f6b40e" />
      <circle cx="12" cy="8" r="1.2" fill="#f2f2f2" opacity="0.25" />
    </>
  ),
  CL: (
    <>
      <rect width="24" height="8" fill="#f2f2f2" />
      <rect y="8" width="24" height="8" fill="#d52b1e" />
      <rect width="8" height="8" fill="#0039a6" />
      {star(4, 4, 2.2, "#f2f2f2")}
    </>
  ),
  CO: <Bands colors={["#fcd116", "#003893", "#ce1126"]} weights={[2, 1, 1]} />,
  PE: <Bands dir="v" colors={["#d91023", "#f2f2f2", "#d91023"]} />,
  UY: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} y={2.4 + i * 3.4} width="24" height="1.7" fill="#0038a8" />
      ))}
      <rect width="9" height="8" fill="#f2f2f2" />
      <circle cx="4.5" cy="4" r="2.1" fill="#fcd116" />
    </>
  ),
  CU: (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} y={i * 3.2} width="24" height="3.2" fill={i % 2 === 0 ? "#002a8f" : "#f2f2f2"} />
      ))}
      <path d="M0 0l11 8-11 8z" fill="#cf142b" />
      {star(3.6, 8, 1.9, "#f2f2f2")}
    </>
  ),
  ZA: (
    <>
      <rect width="24" height="8" fill="#de3831" />
      <rect y="8" width="24" height="8" fill="#002395" />
      <rect y="6" width="24" height="4" fill="#007a4d" />
      <path d="M0 0l10 8-10 8z" fill="#1a1a1a" />
      <path d="M0 2.6l7.6 5.4L0 13.4z" fill="#ffb612" />
    </>
  ),
  EG: (
    <>
      <Bands colors={["#ce1126", "#f2f2f2", "#1a1a1a"]} />
      <circle cx="12" cy="8" r="1.7" fill="#c9a227" />
    </>
  ),
  NG: <Bands dir="v" colors={["#008751", "#f2f2f2", "#008751"]} />,
  GH: (
    <>
      <Bands colors={["#ce1126", "#fcd116", "#006b3f"]} />
      {star(12, 8, 2.4, "#1a1a1a")}
    </>
  ),
  SN: (
    <>
      <Bands dir="v" colors={["#00853f", "#fdef42", "#e31b23"]} />
      {star(12, 8, 2.2, "#00853f")}
    </>
  ),
  TN: (
    <>
      <rect width="24" height="16" fill="#e70013" />
      <circle cx="12" cy="8" r="4.4" fill="#f2f2f2" />
      {crescent(12.4, 8, 2.4, "#e70013", "#f2f2f2")}
      {star(14.3, 8, 1.1, "#e70013")}
    </>
  ),
  DZ: (
    <>
      <Bands dir="v" colors={["#006233", "#f2f2f2"]} />
      {crescent(12, 8, 3, "#d21034", "#f2f2f2")}
      {star(15.6, 8, 1.3, "#d21034")}
    </>
  ),
  AE: (
    <>
      <Bands colors={["#00732f", "#f2f2f2", "#1a1a1a"]} />
      <rect width="6" height="16" fill="#ff0000" />
    </>
  ),
  SA: (
    <>
      <rect width="24" height="16" fill="#006c35" />
      <rect x="4" y="6.4" width="16" height="1.2" rx="0.6" fill="#f2f2f2" />
      <path d="M5 11h14" stroke="#f2f2f2" strokeWidth="0.9" strokeLinecap="round" />
    </>
  ),
  AZ: (
    <>
      <Bands colors={["#0092bc", "#e4002b", "#00af66"]} />
      {crescent(10.4, 8, 2.2, "#f2f2f2", "#e4002b")}
      {star(13.9, 8, 1.2, "#f2f2f2")}
    </>
  ),
  GE: (
    <>
      <rect width="24" height="16" fill="#f2f2f2" />
      <rect x="9.6" width="4.8" height="16" fill="#ff0000" />
      <rect y="5.6" width="24" height="4.8" fill="#ff0000" />
    </>
  ),
  KZ: (
    <>
      <rect width="24" height="16" fill="#00afca" />
      <circle cx="12" cy="7.6" r="2.4" fill="#fec50c" />
      <circle cx="12" cy="7.6" r="3" fill="none" stroke="#fec50c" strokeWidth="0.5" />
      <path d="M7 12.4h10" stroke="#fec50c" strokeWidth="0.8" strokeLinecap="round" />
    </>
  ),
  PK: (
    <>
      <rect width="24" height="16" fill="#01411c" />
      <rect width="6" height="16" fill="#f2f2f2" />
      {crescent(13.4, 8, 3.2, "#f2f2f2", "#01411c")}
      {star(17.6, 6.4, 1.1, "#f2f2f2")}
    </>
  ),
  BD: (
    <>
      <rect width="24" height="16" fill="#006a4e" />
      <circle cx="10.6" cy="8" r="4" fill="#f42a41" />
    </>
  ),
};

export function Flag({ code, size = 18 }: { code?: string; size?: number }) {
  const body = (code && FLAGS[code]) || (
    <>
      <rect width="24" height="16" fill="#3c3a37" />
      <circle cx="12" cy="8" r="4" fill="none" stroke="#a6a099" strokeWidth="1.4" />
      <path d="M2 14h20" stroke="#a6a099" strokeWidth="1.4" />
    </>
  );
  return (
    <svg
      viewBox="0 0 24 16"
      width={size}
      height={size * (16 / 24)}
      style={{ borderRadius: 2, flexShrink: 0, boxShadow: "0 0 0 1px rgba(0,0,0,0.25)" }}
      aria-label={code ?? "Unknown"}
    >
      {body}
    </svg>
  );
}

export const COUNTRY_NAMES: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  DE: "Germany",
  FR: "France",
  BR: "Brazil",
  IN: "India",
  NO: "Norway",
  JP: "Japan",
  CA: "Canada",
  ES: "Spain",
  PL: "Poland",
  AU: "Australia",
  RU: "Russia",
  MA: "Morocco",
  NL: "Netherlands",
  IT: "Italy",
  BE: "Belgium",
  IE: "Ireland",
  AT: "Austria",
  CH: "Switzerland",
  SE: "Sweden",
  DK: "Denmark",
  FI: "Finland",
  IS: "Iceland",
  PT: "Portugal",
  CZ: "Czechia",
  GR: "Greece",
  UA: "Ukraine",
  RO: "Romania",
  HU: "Hungary",
  HR: "Croatia",
  RS: "Serbia",
  BG: "Bulgaria",
  TR: "Turkey",
  IL: "Israel",
  CN: "China",
  KR: "South Korea",
  ID: "Indonesia",
  PH: "Philippines",
  VN: "Vietnam",
  SG: "Singapore",
  TH: "Thailand",
  NZ: "New Zealand",
  MX: "Mexico",
  AR: "Argentina",
  CL: "Chile",
  CO: "Colombia",
  PE: "Peru",
  UY: "Uruguay",
  CU: "Cuba",
  ZA: "South Africa",
  EG: "Egypt",
  NG: "Nigeria",
  GH: "Ghana",
  SN: "Senegal",
  TN: "Tunisia",
  DZ: "Algeria",
  AE: "United Arab Emirates",
  SA: "Saudi Arabia",
  AZ: "Azerbaijan",
  GE: "Georgia",
  KZ: "Kazakhstan",
  PK: "Pakistan",
  BD: "Bangladesh",
};
