export interface Stop {
  title: string;
  period: string;
  points: string[];
}

export const SITE = {
  name: "Nethan Bagasbas",
  fullName: "Nethan Gabriel B. Bagasbas",
  siteUrl: "https://nethangabrielb.dev",
  email: "contact@nethangabrielb.dev",
  githubUrl: "https://github.com/nethangabrielb",
  linkedinUrl: "https://www.linkedin.com/in/nethangabrielb",
  resumeUrl: "/bagasbas-resume.pdf",
  defaultTitle: "Nethan Bagasbas — Full-Stack Web Developer",
  defaultDescription:
    "Full-stack web developer working remotely from the Philippines. I build fast, reliable software with TypeScript, React, Next.js, Node.js, and PostgreSQL.",
  ogImage: "/portfolio-social.png",
} as const;

export const EXPERIENCE: Stop[] = [
  {
    title: "Junior Web Developer, Inventra",
    period: "October 2026 to now, remote contract",
    points: [
      "Brought a dashboard’s load time (95th percentile) down from 5.3 seconds to 0.28 by replacing 36 database calls with one GraphQL query.",
      "Merged 77 pull requests across four education apps built with Next.js, React and TypeScript.",
      "Set up the pipeline that runs more than 1,200 tests on our changes.",
      "Built the access rules that decide who can see and change what, and stopped duplicate and outdated saves.",
    ],
  },
  {
    title: "Freelance Web Developer",
    period: "September to December 2025",
    points: ["Designed and launched client sites that their owners can edit without calling me."],
  },
  {
    title: "Full-Stack Developer Intern, Syntactics",
    period: "June to August 2025",
    points: [
      "Replaced setup code copied across more than 20 modules with one shared hook, removing about 95% of it.",
      "Turned Figma designs into a shared React component library.",
      "Built Laravel APIs, and moved file storage off the main database servers.",
    ],
  },
  {
    title: "B.S. Computer Science, USTP",
    period: "Finished June 2026",
    points: ["Cum Laude, with the Best Thesis Award."],
  },
];

export const STACK = [
  {
    category: "Frontend",
    items: "TypeScript, JavaScript, React, Next.js, Astro, Tailwind CSS, TanStack Query",
    used: "React and Next.js at Inventra and Syntactics, and in Chirper",
  },
  {
    category: "Backend",
    items: "Node.js, NestJS, Express, REST, GraphQL, Socket.IO, Firebase, Laravel",
    used: "GraphQL and Firebase at Inventra, NestJS in DevLog, Express in Chirper, Laravel at Syntactics",
  },
  {
    category: "Data",
    items: "SQL, PostgreSQL, MongoDB, Firestore, Prisma, Redis, Supabase",
    used: "PostgreSQL in Calibrate AI and Chirper, MongoDB in DevLog",
  },
  {
    category: "Testing and delivery",
    items: "Jest, Playwright, GitHub Actions, Docker, Vercel, DigitalOcean, Cloudflare R2, Git, Linux",
    used: "Jest, Playwright and GitHub Actions at Inventra, Docker and DigitalOcean in Chirper",
  },
  {
    category: "AI and systems",
    items: "Python, C++, CUDA, llama.cpp",
    used: "C++ and CUDA in the AI model on my laptop",
  },
];
