// The handful of icons the prototypes repeat.
//
// Drawn rather than imported: nine glyphs are not worth an icon font, and
// every one of these needs to take a colour from the design tokens rather
// than carry its own.
const base = (size, weight) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  strokeWidth: weight,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  className: "shrink-0",
  "aria-hidden": "true",
});

export const Shield = ({ tone = "#15803d", size = 15 }) => (
  <svg {...base(size, 2)} stroke={tone}>
    <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const Truck = ({ tone = "#15803d", size = 16 }) => (
  <svg {...base(size, 2)} stroke={tone}>
    <path d="M3 7h11v9H3z" />
    <path d="M14 10h4l3 3v3h-7z" />
    <circle cx="7" cy="18" r="1.6" />
    <circle cx="17" cy="18" r="1.6" />
  </svg>
);

export const Tick = ({ tone = "#15803d", size = 16, weight = 2.2 }) => (
  <svg {...base(size, weight)} stroke={tone}>
    <path d="m4 12 5 5L20 7" />
  </svg>
);

export const Close = ({ tone = "currentColor", size = 20 }) => (
  <svg {...base(size, 2)} stroke={tone}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const Back = ({ tone = "currentColor", size = 20 }) => (
  <svg {...base(size, 2)} stroke={tone}>
    <path d="m14 6-6 6 6 6" />
  </svg>
);

export const Warn = ({ tone = "#92400e", size = 18 }) => (
  <svg {...base(size, 2)} stroke={tone}>
    <path d="M12 8v5" />
    <path d="M12 16.5v.01" />
    <circle cx="12" cy="12" r="9" />
  </svg>
);

export const Clock = ({ tone = "#92400e", size = 14 }) => (
  <svg {...base(size, 2)} stroke={tone}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const Box = ({ tone = "#6b6459", size = 20 }) => (
  <svg {...base(size, 2)} stroke={tone}>
    <path d="M12 3v12" />
    <path d="m8 11 4 4 4-4" />
    <path d="M4 19h16" />
  </svg>
);
