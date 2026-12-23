export interface ExperienceItem {
  period: string;
  role: string;
  company?: string;
  location: string;
  description: string;
}

export interface EducationItem {
  period: string;
  title: string;
  institution?: string;
  description: string;
}

export interface StackRow {
  category: string;
  items: string;
}

export const SITE = {
  name: "Nethan Bagasbas",
  fullName: "Nethan Gabriel B. Bagasbas",
  siteUrl: "https://nethangabrielb.dev",
  email: "contact@nethangabrielb.dev",
  githubUrl: "https://github.com/nethangabrielb",
  linkedinUrl: "https://www.linkedin.com/in/nethangabrielb",
  resumeUrl: "/bagasbas-resume.pdf",
  defaultTitle: "Nethan Bagasbas — Full-Stack & Open-Source Developer",
  defaultDescription:
    "Full-stack developer based in the Philippines. I build web apps, open-source developer tools, and AI agent infrastructure, including pi-vctx and DiffRadius.",
  ogImage: "/portfolio-social.png",
} as const;

export const PORTRAIT = {
  src: "/hero-me-new-768.webp",
  srcSet:
    "/hero-me-new-540.webp 540w, /hero-me-new-768.webp 768w, /hero-me-new.webp 1086w",
  width: 768,
  height: 1024,
  alt: "Portrait of Nethan Gabriel Bagasbas",
} as const;

export const EXPERIENCE: ExperienceItem[] = [
  {
    period: "Oct 2026 — Present",
    role: "Junior Web Developer",
    company: "Inventra Inc.",
    location: "Remote · Contract",
    description:
      "Develop and maintain education platforms using React, Next.js, TypeScript, and Firebase. Work across frontend architecture, backend services, authentication, and data access. Improve application performance and production reliability, and contribute to shared components and development workflows.",
  },
  {
    period: "Sep 2025 — Dec 2025",
    role: "Freelance Web Developer",
    location: "Remote",
    description:
      "Designed and built client websites from initial requirements through deployment. Used Astro, React, Sanity, and Tailwind CSS to create responsive sites that clients could update themselves, with a focus on accessibility, performance, and SEO.",
  },
  {
    period: "Jun 2025 — Aug 2025",
    role: "Full-Stack Developer Intern",
    company: "Syntactics Inc.",
    location: "Cagayan de Oro, Philippines",
    description:
      "Contributed to enterprise web applications using React, Next.js, Laravel, and CodeIgniter. Built reusable interface components, refactored shared application logic, implemented REST APIs, and integrated cloud storage as part of an established engineering team.",
  },
];

export const EDUCATION: EducationItem[] = [
  {
    period: "2022 — 2026",
    title: "B.S. Computer Science",
    institution: "USTP-CDO",
    description:
      "Graduated Cum Laude in June 2026. Four-time Dean’s Lister.",
  },
  {
    period: "2023 — 2025",
    title: "The Odin Project",
    description:
      "Completed the Full Stack JavaScript curriculum by building applications with JavaScript, React, Node.js, relational databases, and authentication.",
  },
];

export const ABOUT = {
  paragraphs: [
    "I’m Nethan, a full-stack developer based in the Philippines.",
    "I studied Computer Science at USTP, where I graduated Cum Laude. Alongside university, I completed The Odin Project’s full-stack JavaScript curriculum.",
    "At Inventra, I build and maintain education software. Most days I work with TypeScript, React, and databases, looking for ways to make existing systems faster and more reliable.",
  ],
  stack: [
    { category: "Languages", items: "TypeScript, JavaScript, Python, C++, SQL, PHP" },
    { category: "Frontend", items: "React, Next.js, Astro, Tailwind CSS, TanStack Query" },
    { category: "Backend", items: "Node.js, NestJS, Express, Laravel, Firebase, GraphQL" },
    { category: "Data", items: "PostgreSQL, MongoDB, Redis, Prisma, Supabase" },
    { category: "Systems & AI", items: "CUDA, CMake, llama.cpp, TensorFlow, OpenCV, structured AI outputs" },
    { category: "Infrastructure", items: "Docker, GitHub Actions, Cloudflare R2, Vercel, Linux" },
  ] satisfies StackRow[],
  colophon:
    "Set in Geist and IBM Plex Mono. Built with Astro, MDX, and Tailwind CSS.",
} as const;
