import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { AegisShieldScene, GlobalIntelligenceScene, LaocoonLiquidMetalScene } from '../../components/three/AegisScenes';
import { VideoChoreographySlot } from '../../components/media/VideoChoreography';
import { ThemeSwitcher } from '../../components/shared/ThemeSwitcher';

gsap.registerPlugin(ScrollTrigger);

export function AegisExperiencePage() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches || !containerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.exp-panel').forEach((el) => {
        gsap.from(el, {
          opacity: 0,
          y: 36,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 82%',
            once: true,
          },
        });
      });
    }, containerRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="min-h-screen aegis-atmosphere">
      <header className="sticky top-0 z-40 px-6 py-4 flex items-center justify-between backdrop-blur-md border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <Link to="/" className="inline-flex items-center gap-2 text-xs font-mono aegis-btn-ghost px-3.5 py-2 rounded-xl">
          <ArrowLeft className="w-3.5 h-3.5" /> Return to Workspace
        </Link>
        <ThemeSwitcher compact />
      </header>

      <div className="max-w-6xl mx-auto px-6 py-12 space-y-16">
        <section className="exp-panel grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.24em]" style={{ color: 'var(--accent)' }}>
              AEGIS EXPERIENCE
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-tight">
              Privacy-First Counter-Trafficking Architecture
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Explore the three-stage AegisRoute pipeline: cryptographic privacy gating, multimodal cross-lingual risk fusion, and Neo4j-compatible masked entity linking.
            </p>
            <Link to="/precheck" className="inline-flex items-center gap-2 aegis-btn-primary px-5 py-3 rounded-xl text-xs">
              <ShieldCheck className="w-4 h-4" /> Launch Pre-Check
            </Link>
          </div>
          <div className="h-[380px] glass-panel rounded-3xl overflow-hidden">
            <LaocoonLiquidMetalScene scrollSync />
          </div>
        </section>

        <section className="exp-panel grid lg:grid-cols-2 gap-8 items-center">
          <div className="h-[360px] glass-panel rounded-3xl overflow-hidden order-2 lg:order-1">
            <AegisShieldScene />
          </div>
          <div className="space-y-4 order-1 lg:order-2">
            <div className="text-[11px] font-mono uppercase tracking-[0.24em]" style={{ color: 'var(--accent)' }}>
              CRYPTOGRAPHIC PRIVACY GATE
            </div>
            <h2 className="font-display text-3xl font-bold">Zero Raw PII Persistence</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Every uploaded flyer or hostel card undergoes EXIF stripping, automated face redaction, and SHA-256 hashing before any ML inference runs.
            </p>
            <VideoChoreographySlot slot="aegis-experience" className="relative overflow-hidden rounded-2xl h-44 glass-panel" />
          </div>
        </section>

        <section className="exp-panel grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <div className="text-[11px] font-mono uppercase tracking-[0.24em]" style={{ color: 'var(--accent)' }}>
              GLOBAL CORRIDORS
            </div>
            <h2 className="font-display text-3xl font-bold">Pakistan-Priority, Globally Portable</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Corridor priors span PK-GULF, PK-EU, PK-SEA, and domestic accommodation hubs with Urdu, Roman Urdu, and English coercion detection.
            </p>
          </div>
          <div className="h-[380px] glass-panel rounded-3xl overflow-hidden">
            <GlobalIntelligenceScene />
          </div>
        </section>
      </div>
    </div>
  );
}
