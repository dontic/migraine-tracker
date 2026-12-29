export const HEADACHE_REGION_OPTIONS = [
  { value: "frontal", label: "Frontal" },
  { value: "parietal", label: "Parietal" },
  { value: "temporal", label: "Temporal" },
  { value: "occipital", label: "Occipital" },
  { value: "vertex", label: "Vertex" },
  { value: "orbital", label: "Orbital" },
  { value: "retro_orbital", label: "Retro-orbital" }
] as const;

export type HeadacheRegion = (typeof HEADACHE_REGION_OPTIONS)[number]["value"];
