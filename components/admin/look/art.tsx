/**
 * Small drawings for the admin pages, in the brand's colors. All decorative.
 */
const C = { cream: "#faf6e9", gold: "#f3d9a4", rust: "#c9744a", deep: "#a8552f", sage: "#cfe0c6", leaf: "#7fa06f", green: "#2c4a34", dusk: "#3c5d44", ink: "#253022" };

/** A striped awning with a scalloped edge, `w` wide, in five stripes. */
function Awning({ x, y, w, color }: { x: number; y: number; w: number; color: string }) {
  const s = w / 5;
  return (
    <g>
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${x + i * s} ${y}h${s}v16a${s / 2} ${s / 2} 0 0 1-${s} 0z`} fill={i % 2 ? C.cream : color} />
      ))}
    </g>
  );
}

function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <rect x="-3" y="-26" width="6" height="26" rx="2" fill={C.deep} />
      <circle cx="0" cy="-42" r="19" fill={C.leaf} />
      <circle cx="-11" cy="-32" r="12" fill={C.leaf} />
      <circle cx="12" cy="-31" r="11" fill={C.leaf} />
      <circle cx="-5" cy="-47" r="5" fill={C.sage} opacity=".6" />
    </g>
  );
}

/** A street of little shops under the Sierra, for the green banner. */
export function LittleStreet({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 560 200" className={className} fill="none">
      <circle cx="446" cy="52" r="26" fill={C.gold} />
      <path d="M0 196 62 78l40 30 66-66 70 62 48-36 70 58 62-44 64 48 78 66z" fill={C.dusk} />
      <path d="m168 42-25 25 14 8 11-9 13 11 14-10z" fill={C.cream} opacity=".85" />
      <path d="m62 78-18 15 11 5 8-6 9 7 9-5z" fill={C.cream} opacity=".85" />
      <rect y="194" width="560" height="6" rx="3" fill={C.sage} opacity=".5" />
      <Tree x={34} y={194} size={1.05} />

      {/* Flower shop */}
      <rect x="68" y="96" width="104" height="98" rx="4" fill={C.gold} />
      <rect x="80" y="134" width="48" height="36" rx="3" fill={C.cream} />
      <rect x="138" y="134" width="24" height="60" rx="3" fill={C.green} />
      <circle cx="157" cy="166" r="2" fill={C.gold} />
      <Awning x={62} y={108} w={116} color={C.rust} />
      <g fill={C.rust}>
        <circle cx="90" cy="154" r="5" />
        <circle cx="118" cy="153" r="5" />
      </g>
      <circle cx="104" cy="150" r="6" fill={C.deep} />
      <path d="M90 159v11m14-14v14m14-12v12" stroke={C.leaf} strokeWidth="3" strokeLinecap="round" />
      <rect x="76" y="176" width="56" height="12" rx="3" fill={C.deep} />

      {/* Coffee shop, two floors */}
      <rect x="186" y="58" width="112" height="136" rx="4" fill={C.rust} />
      <rect x="180" y="52" width="124" height="10" rx="3" fill={C.deep} />
      {[202, 232, 262].map((x) => (
        <rect key={x} x={x} y="74" width="20" height="26" rx="10" fill={C.gold} />
      ))}
      <rect x="198" y="140" width="28" height="54" rx="3" fill={C.green} />
      <circle cx="220" cy="168" r="2" fill={C.gold} />
      <rect x="236" y="140" width="50" height="38" rx="3" fill={C.cream} />
      <Awning x={180} y={112} w={124} color={C.green} />
      <path d="M250 155h18v8a9 9 0 0 1-18 0z" fill={C.deep} />
      <path d="M268 157h3a4 4 0 0 1 0 8h-4" stroke={C.deep} strokeWidth="2.5" />
      <path d="M255 151c-2-3 2-4 0-7m8 7c-2-3 2-4 0-7" stroke={C.deep} strokeWidth="1.8" strokeLinecap="round" />

      {/* Book and gift shop */}
      <rect x="312" y="88" width="100" height="106" rx="4" fill={C.sage} />
      <path d="M306 90 362 62l56 28z" fill={C.leaf} />
      <path d="M362 84c-9-6-9-14-4-14 2 0 4 2 4 4 0-2 2-4 4-4 5 0 5 8-4 14z" fill={C.deep} />
      <rect x="324" y="136" width="44" height="40" rx="3" fill={C.cream} />
      <rect x="378" y="136" width="24" height="58" rx="3" fill={C.deep} />
      <circle cx="383" cy="166" r="2" fill={C.gold} />
      <Awning x={306} y={108} w={112} color={C.deep} />
      <rect x="329" y="150" width="7" height="22" fill={C.rust} />
      <rect x="338" y="146" width="6" height="26" fill={C.green} />
      <rect x="346" y="152" width="7" height="20" fill={C.gold} />
      <rect x="355" y="148" width="7" height="24" fill={C.leaf} />

      <Tree x={442} y={194} size={1.25} />

      {/* Market stall */}
      <path d="M476 128v66m68-66v66" stroke={C.cream} strokeWidth="4" strokeLinecap="round" />
      <path d="M484 104h52l14 20h-80z" fill={C.gold} />
      <Awning x={470} y={122} w={80} color={C.gold} />
      <rect x="470" y="164" width="80" height="30" rx="3" fill={C.deep} />
      <g fill={C.rust}>
        <circle cx="484" cy="160" r="6" />
        <circle cx="497" cy="160" r="6" />
      </g>
      <g fill={C.leaf}>
        <circle cx="523" cy="160" r="6" />
        <circle cx="536" cy="160" r="6" />
      </g>
      <circle cx="510" cy="159" r="7" fill={C.gold} />
    </svg>
  );
}

const FLAGS = [C.rust, C.gold, C.leaf, C.deep, C.sage];

/** A string of market flags across the page, between two parts of it. */
export function Bunting({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex justify-between overflow-hidden ${className}`}>
      {Array.from({ length: 12 }, (_, swag) => (
        <svg key={swag} viewBox="0 0 150 34" fill="none" className={`w-[150px] flex-shrink-0 ${swag > 2 ? "hidden md:block" : ""} ${swag > 5 ? "md:hidden xl:block" : ""}`}>
          <path d="M0 3q75 20 150 0" stroke={C.leaf} strokeWidth="1.5" />
          {[18, 46, 75, 104, 132].map((x, i) => {
            const y = 3 + 20 * 2 * (x / 150) * (1 - x / 150);
            return <path key={x} d={`M${x - 9} ${y}h18l-9 18z`} fill={FLAGS[(swag + i) % FLAGS.length]} />;
          })}
        </svg>
      ))}
    </div>
  );
}
