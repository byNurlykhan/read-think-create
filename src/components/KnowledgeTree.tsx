const LEAF_COLORS = ['#2E9D68', '#45B37B', '#7CC98F', '#F5A524', '#B8A7FF', '#5A7BEF'];

export function KnowledgeTree({
  leafCount,
  goal,
  mini = false,
}: {
  leafCount: number;
  goal: number;
  mini?: boolean;
}) {
  const slots = Math.max(8, Math.min(48, goal));
  const earned = Math.max(0, Math.min(leafCount, slots));
  const leaves = Array.from({ length: slots }, (_, index) => {
    // Golden-angle placement fills the canopy naturally without random values.
    const angle = index * 2.399963;
    const radius = Math.sqrt((index + 0.5) / slots);
    const x = 180 + Math.cos(angle) * 128 * radius;
    const y = 116 + Math.sin(angle) * 78 * radius;
    return {
      x,
      y,
      angle: (angle * 180) / Math.PI + 25,
      color: LEAF_COLORS[index % LEAF_COLORS.length],
      filled: index < earned,
    };
  });

  return (
    <div className={`tree-art ${mini ? 'tree-art--mini' : ''}`.trim()}>
      <svg
        viewBox="0 0 360 285"
        role="img"
        aria-label={`Білім ағашы: ${leafCount} жапырақ, мақсат ${goal}`}
      >
        <ellipse cx="180" cy="264" rx="122" ry="15" fill="#DDE8FF" opacity=".7" />
        <circle cx="112" cy="108" r="72" fill="#E7F6EB" opacity=".7" />
        <circle cx="236" cy="100" r="82" fill="#EAF1FF" opacity=".75" />
        <circle cx="167" cy="60" r="62" fill="#FFF4DE" opacity=".55" />
        <path
          d="M168 262 C167 222 170 190 163 154 C157 125 144 106 124 90 M174 262 C176 220 178 196 186 170 C196 139 214 120 235 103 M166 203 C148 188 131 176 112 170 M180 209 C197 193 213 186 230 178"
          fill="none"
          stroke="#93623F"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M168 262 C167 222 170 190 163 154 C157 125 144 106 124 90 M174 262 C176 220 178 196 186 170 C196 139 214 120 235 103"
          fill="none"
          stroke="#B07A50"
          strokeWidth="5"
          strokeLinecap="round"
          opacity=".8"
        />
        {leaves.map((leaf, index) => (
          <ellipse
            key={index}
            cx={leaf.x}
            cy={leaf.y}
            rx={leaf.filled ? 11 : 4.2}
            ry={leaf.filled ? 6.5 : 3}
            transform={`rotate(${leaf.angle} ${leaf.x} ${leaf.y})`}
            fill={leaf.filled ? leaf.color : '#D4DDF3'}
            opacity={leaf.filled ? 0.94 : 0.75}
          />
        ))}
        <path
          d="M170 179 l8 -8 l8 8 M195 207 l7 -7 l7 7 M98 218 l7 -7 l7 7"
          fill="none"
          stroke="#93623F"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".55"
        />
        <ellipse cx="74" cy="244" rx="21" ry="11" fill="#CDE8FF" />
        <ellipse cx="96" cy="250" rx="23" ry="10" fill="#E2F1FF" />
        <path d="M282 227 q9 -9 18 0 M308 242 q7 -7 14 0" stroke="#8CA4DD" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}
