/**
 * Featured speakers of Since AI Hackathon 2026, shown on the homepage and /hackathon. One source for
 * components/sections/hackathon/FeaturedSpeakers.tsx and its Astro port
 * (astro/src/components/FeaturedSpeakers.astro).
 */

export interface Talk {
  type: "Keynote" | "Tech Talk";
  title: string;
  description: string;
}

export interface Speaker {
  name: string;
  title: string;
  company: string;
  companyLogo?: string;
  bio: string;
  image: string;
  talks: Talk[];
  socials: {
    linkedin?: string;
    twitter?: string;
    github?: string;
    youtube?: string;
    discord?: string;
  };
}

export const speakers: Speaker[] = [
  {
    name: "Jason Mayes",
    title: "Web AI Lead",
    company: "Google",
    companyLogo: "/assets/speakers/GoogleLogo.png",
    bio: "Google's Web AI lead for client side AI with 15+ years at the company. Creator of the world's first Web AI Summit and author of Google's Web AI course enabling 100K+ developers. Represents teams including LiteRT.js, DeepMind (Gemma web models), Chrome, and TensorFlow.js.",
    image: "/assets/speakers/JasonMayes.png",
    talks: [
      {
        type: "Keynote",
        title: "Client side Web AI Agents for the agentic internet of the future",
        description:
          "See how to use the latest generative AI models from Google that run entirely client side (no cloud) to perform agentic behaviors on any website — bringing privacy, low latency, offline capability, and zero inference costs.",
      },
      {
        type: "Tech Talk",
        title: "Vibing with Antigravity as a Senior Engineer for custom solutions",
        description:
          "Learn how seasoned engineers can use Antigravity and Gemini 3 to reach 100x productivity. Jason demonstrates Web AI solutions using LiteRT.js to create RAG systems with minimal effort while maintaining control.",
      },
    ],
    socials: {
      linkedin: "https://www.linkedin.com/in/WebAI/",
      twitter: "https://twitter.com/jason_mayes",
      github: "https://github.com/jasonmayes",
      youtube: "https://www.youtube.com/jasonmayes",
    },
  },
];
