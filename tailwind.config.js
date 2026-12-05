/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        background: "#0e0e0e",
        surface: "#3c3c3c", // Figma: black/200
        line: "#1c1c1c", // hero background grid strokes
        subtext: "#acacac",
        primary: "#fc187b", // brand pink/red accent
        secondary: "#9333ea", // brand purple accent
        accent: "#bd7132", // world card author labels
        plum: "#1c1224", // featured creators panel
        "auth-bg": "#111827", // auth screens
        // Creator Studio, measured from the mockup canvas. Warm paper and a
        // purple primary, deliberately its own light world: a creator works
        // in here, and the dark marketing site is not a working surface.
        studio: {
          paper: "#f4f4f0",
          card: "#ffffff",
          line: "#e5e3dc",
          ink: "#1c1a17",
          body: "#3d3933",
          muted: "#6b6459",
          edge: "#908a7e", // the only border dark enough for a control
          brand: "#6a28a8",
          "brand-dark": "#51207f",
          "brand-soft": "#f1ebf8", // the active nav item
          shelf: "#efece4", // a cover with no artwork yet
          grid: "#d9d4c8", // the schematic map's ruling
          warn: "#92400e",
          info: "#1d4ed8",
          good: "#15803d",
          bad: "#b91c1c",
          // The quiet backgrounds each of those sits on. Named, because a
          // notice's fill spelled out in a component is how a palette
          // drifts: scripts/design-drift.mjs now says so out loud.
          "warn-soft": "#fdf3e3",
          "good-soft": "#eaf4ec",
          "note-soft": "#fdf6ec",
          "note-line": "#e3cba8",
          "note-ink": "#6b4418",
          "code-ink": "#e8e4dc", // on the ink-coloured code block
        },
        // The admin's own palette. Cooler and plainer than the studio's
        // warm paper, because one of them is somebody's workshop and the
        // other is a back office.
        office: {
          paper: "#f6f7f9",
          card: "#ffffff",
          line: "#e6e8ec",
          ink: "#1b2233",
          body: "#39435a",
          muted: "#677181",
          label: "#6a717d",
          off: "#c9c4bb", // a control that cannot be used yet
        },
        // The dark surfaces: the prototype chrome, and the mocked-up
        // creator page a reader's checkout opens over. Named for the same
        // reason the studio colours are, so scripts/design-drift.mjs can
        // tell a considered colour from a typed one.
        night: {
          base: "#0e0e0e",
          bar: "#141414",
          card: "#222b3c",
          chip: "#3a3320",
          "chip-ink": "#f5af32",
          dot: "#3a3f4b",
          violet: "#a855f7",
          azure: "#2f86e8",
          sky: "#4ea1ff",
          // The imitation site behind the checkout overlay.
          page: "#111628",
          "page-line": "#2a3350",
          "page-card": "#1b2337",
          "page-dim": "#8d96b0",
          "page-mute": "#aeb6cc",
          "page-body": "#c3cadd",
          "page-accent": "#a97bd8",
          picked: "#faf7fd",
          // Trouble, said on a dark card. The studio's own bad and warn
          // measure 2.19:1 and 2.00:1 on night-card, which is a warning
          // nobody can read, and studio-brand as a focus ring on a dark
          // field is 1.44:1 where 3:1 is the floor. These are 8.8:1,
          // 7.3:1 and 5.6:1. The rose is the colour the print portal was
          // already alerting in, spelled out in the file rather than named.
          bad: "#ffb4c4",
          warn: "#f5af32", // the same amber as chip-ink, doing another job
          focus: "#c4a0f5",
        },
      },
      // The ruling behind the schematic map in the reader prototype. A
      // real map goes here eventually; this says "map" without pretending
      // to be one.
      backgroundImage: {
        "map-grid":
          "linear-gradient(to right, #d9d4c8 1px, transparent 1px), linear-gradient(to bottom, #d9d4c8 1px, transparent 1px)",
      },
      fontFamily: {
        display: ["'Spicy Rice'", "cursive"],
        body: ["'Comic Neue'", "sans-serif"],
        ui: ["Inter", "sans-serif"],
        pill: ["'Instrument Sans'", "Inter", "sans-serif"],
        studio: ["'Bricolage Grotesque'", "Inter", "sans-serif"], // Studio display
        code: ["'JetBrains Mono'", "ui-monospace", "monospace"], // embed snippets
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        // A slow drift around a small ellipse. Wider than it is tall,
        // because a card that rises and falls as much as it slides reads as
        // bouncing, and these are meant to look like they are floating in
        // place rather than bobbing on water.
        //
        // Translation only. The cards carry their own tilt as an inline
        // transform and a keyframe on the same element would throw it away,
        // so this animates a wrapper and the tilt stays underneath.
        drift: {
          "0%, 100%": { transform: "translate(0px, 0px)" },
          "25%": { transform: "translate(6px, -4px)" },
          "50%": { transform: "translate(0px, -7px)" },
          "75%": { transform: "translate(-6px, -4px)" },
        },
        // Content arriving: up a little, and in. Eight pixels, because
        // anything further reads as the page still loading.
        rise: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        // A card arriving in its slot, as if dealt into it. Slides in
        // from the right and settles. The cards carry their tilt as an
        // inline transform on a wrapper above this, so animating the
        // artwork itself leaves the tilt alone.
        deal: {
          "0%": { opacity: "0", transform: "translateX(26%) scale(1.04)" },
          "100%": { opacity: "1", transform: "translateX(0) scale(1)" },
        },
        // For a bar that fills to show how far along something is.
        grow: {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
      },
      animation: {
        marquee: "marquee 60s linear infinite",
        drift: "drift 9s ease-in-out infinite",
        rise: "rise 420ms cubic-bezier(0.22, 1, 0.36, 1) both",
        grow: "grow 700ms cubic-bezier(0.22, 1, 0.36, 1) both",
        deal: "deal 620ms cubic-bezier(0.22, 1, 0.36, 1) both",
      },
      boxShadow: {
        // Offset white block behind the rectangular CTAs (Figma draws it as a
        // separate rectangle 5px left and 5px down).
        block: "-5px 5px 0 0 #ffffff",
        card: "4px 4px 10px 0 rgba(0, 0, 0, 0.25)",
      },
    },
  },
  plugins: [],
};
