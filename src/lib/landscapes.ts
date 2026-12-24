// The scenery a family can stand in. Pictures are in public/land.
export const landscapes = {
  domes: { label: "Domes", deep: "#87301c" },
  palms: { label: "Palms", deep: "#0c5a50" },
  dunes: { label: "Desert", deep: "#6b4a05" },
  hills: { label: "Green hills", deep: "#3a5a10" },
  river: { label: "River", deep: "#363a8e" },
  peaks: { label: "Snow peaks", deep: "#274566" },
  mustard: { label: "Mustard fields", deep: "#4a4f05" },
  wheat: { label: "Wheat farm", deep: "#6e3208" },
  pind: { label: "Punjabi village", deep: "#5b2f18" },
  chinar: { label: "Kashmir valley", deep: "#1d4a48" },
} as const;

export type Landscape = keyof typeof landscapes;
