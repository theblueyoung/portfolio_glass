// Selected Works. Add, remove or reorder entries here; the infinite card grid cycles through
// them in order and the case study modal reads the rest.
//
// images:    two cover photos per project (4:3 or wider; cover-cropped). The grid alternates between
//            them so repeats never look identical. Currently Unsplash stand-ins loaded from their CDN;
//            swap in your own shots (e.g. "/projects/hanaram-1.jpg" under /public) when ready.
// credits:   photographer per image, shown in the case study.
// thumbnail: local image the case study falls back to if a photo fails; tiles paint a procedural
//            photo-like cover instead (preview with /?procedural).
// summary:   the one line printed on the tile, so keep it short.
// All on-screen copy is English. TODO(yooyoung): check the draft summaries/descriptions against the
// real projects and replace the stand-in photos, years and roles.

// Unsplash CDN, cropped to the 4:3 tile on their side
const u = (id: string) => `https://images.unsplash.com/photo-${id}?w=1280&h=960&fit=crop&q=80&auto=format`;
// files under /public, prefixed with the GitHub Pages base path when built for Pages
const local = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;

export type Project = {
  slug: string;
  title: string;
  category: string;
  year: string;
  role: string;
  summary: string;
  description: string[];
  tags: string[];
  images: string[];
  credits: string[];
  thumbnail: string;
  link?: string;
};

export const projects: Project[] = [
  {
    slug: "dankook-hospital",
    title: "Dan Hospital Renewal",
    category: "Web Renewal",
    year: "2025",
    role: "UX/UI Design · Interaction",
    summary: "Clearer paths through a university hospital website",
    description: [
      "A renewal of a university hospital website, reorganising departments, doctors and visitor information so people reach what they came for in fewer steps.",
      "A responsive, accessible component set keeps the experience consistent from desktop to mobile.",
    ],
    tags: ["Information Architecture", "Responsive Web", "Accessibility"],
    images: [u("1586773860418-d37222d8fce3"), u("1481114536533-b80e3d4eb1d4")],
    credits: ["National Cancer Institute", "Joel Filipe"],
    thumbnail: local("/projects/dankook-hospital.svg"),
  },
  {
    slug: "hanaram",
    title: "Hanaram Dining",
    category: "Brand Site",
    year: "2025",
    role: "UX/UI Design · Interaction",
    summary: "A warm, crafted brand site for a dining house",
    description: [
      "A brand site that brings the tableware, food and atmosphere of the restaurant onto the screen.",
      "Quiet motion and generous imagery let the craft speak before the copy does.",
    ],
    tags: ["Brand Experience", "Motion"],
    images: [u("1577576223085-3eb295cd414f"), u("1676125105332-608345abe20e")],
    credits: ["khloe arledge", "Alexandra Slo"],
    thumbnail: local("/projects/hanaram.svg"),
  },
  {
    slug: "modul",
    title: "Modul Studio",
    category: "Brand Site",
    year: "2024",
    role: "UX/UI Design · Interaction",
    summary: "Commerce and art direction for a furniture studio",
    description: [
      "A site for a furniture studio that pairs product commerce with an editorial, gallery-like presentation.",
      "Art direction and a modular layout system keep each piece the focus of the page.",
    ],
    tags: ["E-commerce", "Art Direction"],
    images: [u("1762755815418-914fd0250de5"), u("1710945260224-4621c15db3c4")],
    credits: ["Febri Adiawarja", "Ann Danilina"],
    thumbnail: local("/projects/modul.svg"),
  },
  {
    slug: "isadiday",
    title: "Move Day",
    category: "Service Design",
    year: "2024",
    role: "UX/UI Design · Interaction",
    summary: "A calmer way to plan a home move on mobile",
    description: [
      "A mobile service that turns the scattered tasks of moving house into one guided flow.",
      "User-flow mapping shaped a step-by-step experience from quote to moving day.",
    ],
    tags: ["Mobile App", "User Flow"],
    images: [u("1600725935160-f67ee4f6084a"), u("1758227365187-016878604d94")],
    credits: ["Michal Balog", "IGOR LOLATTO"],
    thumbnail: local("/projects/isadiday.svg"),
  },
  {
    slug: "betterwater",
    title: "Better Water",
    category: "Brand Site",
    year: "2024",
    role: "UX/UI Design · Interaction",
    summary: "A clean, fluid web presence for a water brand",
    description: [
      "A brand website built around clarity and flow, echoing the product itself.",
      "Light, layered visuals and restrained motion carry the brand from first glance to purchase.",
    ],
    tags: ["Brand Experience", "Web"],
    images: [u("1687726801038-1b6b7d749bd3"), u("1646683071748-37fb1db38478")],
    credits: ["Eric Prouzet", "Joshua Hoehne"],
    thumbnail: local("/projects/betterwater.svg"),
  },
];
