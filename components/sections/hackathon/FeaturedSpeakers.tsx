import React from "react";
import Image from "next/image";
import { Linkedin, Twitter, Github, Youtube } from "lucide-react";
import { speakers, type Speaker } from "@/lib/speakers";

function SocialLink({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: typeof Linkedin;
  label: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex h-11 w-11 items-center justify-center text-white/55 hover:text-white transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
    >
      <Icon size={18} strokeWidth={1.5} />
    </a>
  );
}

function SpeakerCard({ speaker }: { speaker: Speaker }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
      {/* Image Column */}
      <div className="lg:col-span-4 flex flex-col items-center lg:items-start">
        <div className="relative w-48 h-48 sm:w-56 sm:h-56 lg:w-full lg:h-auto lg:aspect-square max-w-[280px]">
          <Image
            src={speaker.image}
            alt={`${speaker.name} headshot`}
            fill
            className="object-cover grayscale"
            sizes="(max-width: 768px) 192px, (max-width: 1024px) 224px, 280px"
          />
        </div>

        <div className="mt-4 flex items-center gap-1 lg:-ml-3">
          {speaker.socials.linkedin && (
            <SocialLink href={speaker.socials.linkedin} icon={Linkedin} label="LinkedIn" />
          )}
          {speaker.socials.twitter && (
            <SocialLink href={speaker.socials.twitter} icon={Twitter} label="X (Twitter)" />
          )}
          {speaker.socials.github && (
            <SocialLink href={speaker.socials.github} icon={Github} label="GitHub" />
          )}
          {speaker.socials.youtube && (
            <SocialLink href={speaker.socials.youtube} icon={Youtube} label="YouTube" />
          )}
        </div>
      </div>

      {/* Content Column */}
      <div className="lg:col-span-8">
        <div className="mb-6">
          <h3 className="text-3xl font-bold tracking-tight text-white">
            {speaker.name}
          </h3>
          <div className="flex items-center gap-2 mt-2">
            <p className="text-sm text-neutral-400">
              {speaker.title}
            </p>

            {speaker.companyLogo && (
              <Image
                src={speaker.companyLogo}
                alt={`${speaker.company} logo`}
                width={45}
                height={18}
                className="object-contain"
              />
            )}
          </div>
        </div>

        <p className="text-sm text-neutral-400 leading-relaxed mb-8">
          {speaker.bio}
        </p>

        <div className="space-y-6">
          {speaker.talks.map((talk, index) => (
            <div key={index} className="border-l border-white/10 pl-6">
              <p className="text-xs font-mono uppercase tracking-widest text-white/55 mb-2">
                {"// "}{talk.type}
              </p>
              <h4 className="text-base font-bold text-white mb-2 leading-snug">
                {talk.title}
              </h4>
              <p className="text-sm text-neutral-400 leading-relaxed">
                {talk.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FeaturedSpeakers() {
  return (
    <section className="py-24 px-6 border-t border-white/10">
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-mono uppercase tracking-widest text-white/55 mb-3">
          {"// featured speakers"}
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-white mb-10">
          Learn from the best in AI.
        </h2>

        <div className="space-y-16">
          {speakers.map((speaker) => (
            <SpeakerCard key={speaker.name} speaker={speaker} />
          ))}
        </div>
      </div>
    </section>
  );
}
