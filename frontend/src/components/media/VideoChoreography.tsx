import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Film, ShieldCheck } from 'lucide-react';

export type VideoSlotId =
  | 'hero-auth'
  | 'global-intel'
  | 'human-protection'
  | 'intel-tech'
  | 'aegis-experience';

interface SlotConfig {
  title: string;
  caption: string;
  poster: string;
  envUrl?: string;
}

const SLOT_CONFIG: Record<VideoSlotId, SlotConfig> = {
  'hero-auth': {
    title: 'Passive Cross-Lingual Screening',
    caption: 'Zero-trust entry with SHA-256 hashing, EXIF stripping & face redaction.',
    poster: '/assets/hero-obsidian.jpg',
    envUrl: (import.meta.env.VITE_VIDEO_HERO_URL as string | undefined) || 'https://assets.mixkit.co/videos/14540/14540-720.mp4',
  },
  'global-intel': {
    title: 'Global Corridor Intelligence',
    caption: 'Monitoring PK-GULF, PK-EU, PK-SEA & domestic recruitment patterns.',
    poster: '/assets/network-corridor.jpg',
    envUrl: (import.meta.env.VITE_VIDEO_GLOBAL_URL as string | undefined) || 'https://assets.mixkit.co/videos/32941/32941-720.mp4',
  },
  'human-protection': {
    title: 'Human Protection First',
    caption: 'Victim-centered safe referrals & non-punitive verification guidance.',
    poster: '/assets/hero-obsidian.jpg',
    envUrl: (import.meta.env.VITE_VIDEO_PROTECTION_URL as string | undefined) || 'https://assets.mixkit.co/videos/34045/34045-720.mp4',
  },
  'intel-tech': {
    title: 'Multimodal Forensics Pipeline',
    caption: 'Multilingual NLP, ConvNeXt forgery detection, Grad-CAM & perceptual hashing.',
    poster: '/assets/network-corridor.jpg',
    envUrl: (import.meta.env.VITE_VIDEO_TECH_URL as string | undefined) || 'https://assets.mixkit.co/videos/35540/35540-720.mp4',
  },
  'aegis-experience': {
    title: 'Aegis Experience Choreography',
    caption: 'Interactive 3D intelligence telemetry & corridor synthesis.',
    poster: '/assets/hero-obsidian.jpg',
    envUrl: (import.meta.env.VITE_VIDEO_EXPERIENCE_URL as string | undefined) || 'https://assets.mixkit.co/videos/17999/17999-720.mp4',
  },
};

export function VideoChoreographySlot({
  slot,
  className = 'relative overflow-hidden rounded-3xl',
  showOverlayLabel = true,
}: {
  slot: VideoSlotId;
  className?: string;
  showOverlayLabel?: boolean;
}) {
  const cfg = SLOT_CONFIG[slot];
  const [videoFailed, setVideoFailed] = useState(false);
  const hasVideoSource = Boolean(cfg.envUrl && !videoFailed);

  return (
    <div className={className} style={{ background: 'var(--bg-elevated)' }}>
      {hasVideoSource ? (
        <video
          src={cfg.envUrl}
          poster={cfg.poster}
          autoPlay
          loop
          muted
          playsInline
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-65"
        />
      ) : (
        <motion.img
          src={cfg.poster}
          alt={cfg.title}
          initial={{ scale: 1.04 }}
          animate={{ scale: 1.08 }}
          transition={{ duration: 16, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
      )}

      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,7,11,0.22) 0%, rgba(5,7,11,0.68) 68%, rgba(5,7,11,0.92) 100%)',
        }}
      />

      {showOverlayLabel && (
        <div className="relative z-10 h-full flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.16em]"
              style={{
                background: 'rgba(5,7,11,0.65)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--accent-strong)',
              }}
            >
              {hasVideoSource ? <Film className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
              {hasVideoSource ? 'Live Video Feed' : 'Poster Visual Fallback'}
            </span>
          </div>
          <div>
            <div className="font-display text-base font-semibold text-white">{cfg.title}</div>
            <div className="text-xs text-slate-300 mt-0.5">{cfg.caption}</div>
          </div>
        </div>
      )}
    </div>
  );
}
