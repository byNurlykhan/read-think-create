import type { ReactNode } from 'react';
import type { AvatarConfig } from '../lib/types';

const SKIN = '#F4C7A5';
const SKIN_SHADE = '#DDA17C';
const INK = '#2B2350';

function starPath(cx: number, cy: number, outer: number, inner = outer * 0.45, points = 5): string {
  const coordinates: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    coordinates.push(
      `${(cx + Math.cos(angle) * radius).toFixed(2)} ${(cy + Math.sin(angle) * radius).toFixed(2)}`,
    );
  }
  return `M ${coordinates.join(' L ')} Z`;
}

function DecorativeStar({
  cx,
  cy,
  size,
  color,
  opacity = 1,
}: {
  cx: number;
  cy: number;
  size: number;
  color: string;
  opacity?: number;
}) {
  return <path d={starPath(cx, cy, size)} fill={color} opacity={opacity} />;
}

function HairBack({ id }: { id: string }) {
  if (id === 'hair-2') {
    return (
      <path
        d="M50 110 C42 60 74 28 120 28 C166 28 198 60 190 110 L200 198 C180 216 150 220 120 220 C90 220 60 216 40 198 Z"
        fill="#6B3F2A"
      />
    );
  }
  if (id === 'hair-3') {
    return (
      <path
        d="M54 112 C46 64 76 29 120 29 C164 29 194 64 186 112 L194 190 C168 204 72 204 46 190 Z"
        fill="#D99A2B"
      />
    );
  }
  return null;
}

function Clothes({ id }: { id: string }) {
  const base = 'M34 242 C40 206 66 184 120 184 C174 184 200 206 206 242 Z';
  if (id === 'clothes-2') {
    return (
      <>
        <path d={base} fill="#6D3CE7" />
        <path
          d="M78 192 Q120 222 162 192"
          fill="none"
          stroke="#4F2BB8"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path d="M102 198 L97 226 M138 198 L143 226" stroke="#F7F1FF" strokeWidth="4" strokeLinecap="round" />
        <DecorativeStar cx={120} cy={222} size={12} color="#F5A524" />
      </>
    );
  }
  if (id === 'clothes-3') {
    return (
      <>
        <path d={base} fill="#0F8A7B" />
        <path
          d="M47 224 Q120 204 193 224 M40 238 Q120 218 200 238"
          fill="none"
          stroke="#F6E8C9"
          strokeWidth="8"
          strokeLinecap="round"
          opacity=".9"
        />
        <path
          d="M101 188 L120 208 L139 188"
          fill="none"
          stroke="#FFF8E8"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </>
    );
  }
  if (id === 'clothes-4') {
    return (
      <>
        <path d={base} fill="#C2416B" />
        <path d="M74 198 L100 186 L108 242 L62 242 Z" fill="#8E2549" />
        <path d="M166 198 L140 186 L132 242 L178 242 Z" fill="#8E2549" />
        <path d="M104 186 L120 216 L136 186 Z" fill="#FFF3E4" />
        <path d="M104 186 L120 216 L136 186" fill="none" stroke="#F5A524" strokeWidth="3" />
        <DecorativeStar cx={120} cy={228} size={10} color="#F5A524" />
        <path d="M76 212 L84 220 L76 228 L68 220 Z M164 212 L172 220 L164 228 L156 220 Z" fill="#F5A524" opacity=".9" />
      </>
    );
  }
  return (
    <>
      <path d={base} fill="#2F54EB" />
      <path d="M97 187 L120 211 L143 187" fill="#1D39C4" opacity=".55" />
      <path
        d="M103 187 L120 205 L137 187"
        fill="#F7F9FF"
        stroke="#DCE5FF"
        strokeWidth="1.5"
      />
      <DecorativeStar cx={154} cy={222} size={11} color="#F5A524" />
      <circle cx="154" cy="222" r="16" fill="none" stroke="#F5A524" strokeWidth="2.5" opacity=".65" />
    </>
  );
}

function HairFront({ id }: { id: string }) {
  if (id === 'hair-2') {
    return (
      <>
        <path
          d="M60 100 C55 52 84 31 120 31 C156 31 185 52 180 100 C167 80 151 67 135 62 C120 75 107 85 89 87 C81 95 71 99 60 100 Z"
          fill="#6B3F2A"
        />
        <path d="M59 96 C49 128 55 163 68 187 C79 168 74 134 76 108 Z" fill="#6B3F2A" />
        <path d="M181 96 C191 128 185 163 172 187 C161 168 166 134 164 108 Z" fill="#6B3F2A" />
        <path
          d="M78 78 Q102 66 120 50 M129 74 Q150 70 164 84"
          fill="none"
          stroke="#8D5638"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".65"
        />
      </>
    );
  }
  if (id === 'hair-3') {
    return (
      <>
        <path
          d="M60 100 C57 54 86 30 120 30 C156 30 185 54 180 100 C167 88 150 80 134 58 C118 77 92 89 60 100 Z"
          fill="#D99A2B"
        />
        <path
          d="M74 66 Q105 54 119 37 M131 51 Q152 58 166 76"
          fill="none"
          stroke="#F0BE5C"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".8"
        />
        <g fill="#D99A2B">
          <ellipse cx="176" cy="132" rx="15" ry="18" transform="rotate(14 176 132)" />
          <ellipse cx="180" cy="156" rx="14" ry="17" transform="rotate(-12 180 156)" />
          <ellipse cx="176" cy="180" rx="12" ry="15" transform="rotate(12 176 180)" />
          <ellipse cx="174" cy="199" rx="10" ry="12" transform="rotate(-8 174 199)" />
        </g>
        <path
          d="M166 140 Q180 146 187 136 M169 164 Q182 170 188 160 M166 187 Q178 191 184 184"
          fill="none"
          stroke="#B37A1D"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity=".7"
        />
        <rect x="168" y="204" width="18" height="10" rx="5" fill="#F5A524" />
      </>
    );
  }
  if (id === 'hair-4') {
    return (
      <>
        <path
          d="M61 98 C56 62 76 36 104 28 L101 45 C111 30 131 23 149 30 L143 46 C158 37 174 43 181 58 L168 64 C182 69 188 84 180 99 C168 81 151 70 129 64 C109 80 88 88 61 98 Z"
          fill="#3350B5"
        />
        <path
          d="M80 62 L92 44 M111 54 L122 36 M145 54 L151 39"
          stroke="#6281E8"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".85"
        />
        <DecorativeStar cx={150} cy={71} size={5.5} color="#FFE7A3" />
        <DecorativeStar cx={76} cy={80} size={4.5} color="#FFE7A3" />
      </>
    );
  }
  return (
    <path
      d="M62 98 C62 53 88 33 120 33 C154 33 180 55 180 98 C166 78 150 67 125 62 C106 78 85 84 62 98 Z"
      fill="#2A2438"
    />
  );
}

function Eyes({ id }: { id: string }) {
  if (id === 'eyes-2') {
    return (
      <g>
        <path
          d="M85 95 Q98 88 112 94 M128 94 Q142 88 155 95"
          fill="none"
          stroke={INK}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <g>
          <ellipse cx="98" cy="113" rx="9" ry="10.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.7" />
          <circle cx="98" cy="113" r="7" fill="#F5A524" />
          <circle cx="98" cy="113" r="3.2" fill={INK} />
          <circle cx="100.3" cy="110" r="2.1" fill="#FFFFFF" />
          <ellipse cx="142" cy="113" rx="9" ry="10.5" fill="#FFFFFF" stroke={INK} strokeWidth="1.7" />
          <circle cx="142" cy="113" r="7" fill="#F5A524" />
          <circle cx="142" cy="113" r="3.2" fill={INK} />
          <circle cx="144.3" cy="110" r="2.1" fill="#FFFFFF" />
        </g>
      </g>
    );
  }
  if (id === 'eyes-3') {
    return (
      <g>
        <path
          d="M85 94 Q98 86 112 92 M128 92 Q142 86 155 94"
          fill="none"
          stroke={INK}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M87 114 Q98 102 109 114 M131 114 Q142 102 153 114"
          fill="none"
          stroke={INK}
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <path
          d="M87 114 l-4 -3 M153 114 l4 -3"
          stroke={INK}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </g>
    );
  }
  if (id === 'eyes-4') {
    return (
      <g>
        <path
          d="M84 96 Q98 89 112 95 M128 95 Q142 89 156 96"
          fill="none"
          stroke={INK}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <g>
          <ellipse cx="98" cy="113" rx="8.5" ry="7" fill="#FBFCFF" stroke={INK} strokeWidth="1.7" />
          <circle cx="98" cy="113" r="5.4" fill="#5D5F8D" />
          <circle cx="98" cy="113" r="2.5" fill="#20203F" />
          <path d="M88 108 Q98 104 108 108" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="142" cy="113" rx="8.5" ry="7" fill="#FBFCFF" stroke={INK} strokeWidth="1.7" />
          <circle cx="142" cy="113" r="5.4" fill="#5D5F8D" />
          <circle cx="142" cy="113" r="2.5" fill="#20203F" />
          <path d="M132 108 Q142 104 152 108" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
    );
  }
  return (
    <g>
      <path
        d="M85 95 Q98 88 112 94 M128 94 Q142 88 155 95"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g fill="#23203F">
        <ellipse cx="98" cy="113" rx="5.2" ry="7.2" />
        <ellipse cx="142" cy="113" rx="5.2" ry="7.2" />
      </g>
      <circle cx="99.8" cy="110.2" r="1.9" fill="#FFFFFF" />
      <circle cx="143.8" cy="110.2" r="1.9" fill="#FFFFFF" />
    </g>
  );
}

function Hat({ id }: { id: string }) {
  if (id === 'hat-1') {
    return (
      <>
        <path
          d="M64 78 C64 44 91 26 120 26 C149 26 176 44 176 78 L175 86 L65 86 Z"
          fill="#2F54EB"
        />
        <path d="M116 26 Q120 40 120 58" fill="none" stroke="#1D39C4" strokeWidth="3" opacity=".7" />
        <path d="M56 86 Q122 100 207 80 L211 96 Q140 116 52 99 Z" fill="#2446D8" />
        <circle cx="120" cy="68" r="15" fill="#FFF3D6" />
        <DecorativeStar cx={120} cy={68} size={10} color="#F5A524" />
      </>
    );
  }
  if (id === 'hat-2') {
    return (
      <>
        <path d="M70 88 Q79 36 120 20 Q161 36 170 88 Z" fill="#0F8A7B" />
        <path
          d="M92 86 Q94 52 120 34 Q110 58 112 86 M148 86 Q145 52 120 34"
          fill="none"
          stroke="#0B6B60"
          strokeWidth="3"
          opacity=".75"
        />
        <path
          d="M58 86 Q120 76 182 86 L184 104 Q120 96 56 104 Z"
          fill="#FFF3D6"
        />
        <path
          d="M74 97 l4 -7 l4 7 M92 95 l4 -7 l4 7 M110 94 l4 -7 l4 7 M130 94 l4 -7 l4 7 M148 95 l4 -7 l4 7 M166 97 l4 -7 l4 7"
          fill="none"
          stroke="#E3CEA8"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d="M120 20 V6" stroke="#F5A524" strokeWidth="5" strokeLinecap="round" />
        <circle cx="120" cy="5" r="6" fill="#F5A524" />
        <DecorativeStar cx={120} cy={61} size={10} color="#F5A524" />
        <path d="M100 77 Q120 68 140 77" fill="none" stroke="#F5A524" strokeWidth="3" opacity=".9" />
      </>
    );
  }
  if (id === 'hat-3') {
    return (
      <>
        <path d="M78 78 L117 12 Q124 -1 134 10 L166 78 Z" fill="#3F2B96" />
        <path d="M120 20 L128 62" stroke="#8C78E8" strokeWidth="3" strokeLinecap="round" opacity=".7" />
        <ellipse cx="122" cy="80" rx="62" ry="13" fill="#30217D" />
        <DecorativeStar cx={132} cy={42} size={9} color="#F5A524" />
        <DecorativeStar cx={148} cy={63} size={5} color="#FFE7A3" />
        <DecorativeStar cx={116} cy={63} size={4} color="#FFE7A3" />
        <path d="M84 78 Q122 86 160 78" fill="none" stroke="#F5A524" strokeWidth="3" opacity=".8" />
      </>
    );
  }
  return null;
}

function Accessory({ id }: { id: string }) {
  if (id === 'accessory-1') {
    return (
      <g>
        <g fill="rgba(255,255,255,.20)" stroke="#1D39C4" strokeWidth="5">
          <circle cx="98" cy="113" r="18" />
          <circle cx="142" cy="113" r="18" />
        </g>
        <path
          d="M116 113 H124 M80 112 H64 M160 112 H176"
          fill="none"
          stroke="#1D39C4"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M83 107 Q92 103 101 107 M127 107 Q136 103 145 107"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity=".75"
        />
      </g>
    );
  }
  if (id === 'accessory-2') {
    return (
      <>
        <DecorativeStar cx={57} cy={132} size={10} color="#F5A524" />
        <DecorativeStar cx={183} cy={132} size={10} color="#F5A524" />
        <circle cx="57" cy="122" r="3" fill="#F5A524" />
        <circle cx="183" cy="122" r="3" fill="#F5A524" />
      </>
    );
  }
  if (id === 'accessory-3') {
    return (
      <g>
        <path
          d="M57 94 C61 41 96 23 120 23 C144 23 179 41 183 94"
          fill="none"
          stroke="#F5A524"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <rect x="41" y="87" width="29" height="48" rx="14" fill="#F5A524" />
        <rect x="170" y="87" width="29" height="48" rx="14" fill="#F5A524" />
        <rect x="48" y="96" width="15" height="30" rx="7.5" fill="#2F54EB" />
        <rect x="177" y="96" width="15" height="30" rx="7.5" fill="#2F54EB" />
        <DecorativeStar cx={56} cy={111} size={4.5} color="#FFF3D6" />
        <DecorativeStar cx={185} cy={111} size={4.5} color="#FFF3D6" />
      </g>
    );
  }
  return null;
}

function Face({
  avatar,
}: {
  avatar: AvatarConfig;
}): ReactNode {
  return (
    <>
      <HairFront id={avatar.hair} />
      <Eyes id={avatar.eyes} />
      <path d="M118 124 Q122 128 126 123" fill="none" stroke={SKIN_SHADE} strokeWidth="3" strokeLinecap="round" />
      {avatar.eyes === 'eyes-3' ? (
        <path d="M106 137 Q120 154 134 137 Q120 143 106 137 Z" fill="#9C3450" />
      ) : (
        <>
          <path
            d="M106 136 Q120 146 134 136"
            fill="none"
            stroke="#9C3450"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M113 145 Q120 149 127 145"
            fill="none"
            stroke={SKIN_SHADE}
            strokeWidth="2"
            strokeLinecap="round"
            opacity=".65"
          />
        </>
      )}
    </>
  );
}

export function Avatar({
  avatar,
  size = 96,
  className = '',
}: {
  avatar: AvatarConfig;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`avatar ${className}`.trim()}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Оқушының аватары"
    >
      <svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <HairBack id={avatar.hair} />
        <rect x="102" y="140" width="36" height="40" rx="15" fill={SKIN} />
        <path d="M102 160 Q120 172 138 160 V180 H102 Z" fill={SKIN_SHADE} opacity=".35" />
        <Clothes id={avatar.clothes} />
        <circle cx="61" cy="112" r="11" fill={SKIN} />
        <circle cx="179" cy="112" r="11" fill={SKIN} />
        <ellipse cx="120" cy="106" rx="56" ry="61" fill={SKIN} />
        <circle cx="80" cy="130" r="8" fill="#F28B9B" opacity=".33" />
        <circle cx="160" cy="130" r="8" fill="#F28B9B" opacity=".33" />
        <Face avatar={avatar} />
        <Hat id={avatar.hat} />
        <Accessory id={avatar.accessory} />
      </svg>
    </span>
  );
}
