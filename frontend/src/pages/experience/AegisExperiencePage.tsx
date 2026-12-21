import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Shield, Lock, Share2, Cpu } from 'lucide-react';

function IntelligenceSphereCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !mountRef.current) {
      setFallback(true);
      return;
    }

    const container = mountRef.current;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 560;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.z = 5.4;

    // Core intelligence sphere (wireframe icosahedron)
    const geo = new THREE.IcosahedronGeometry(1.65, 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const sphere = new THREE.Mesh(geo, mat);
    scene.add(sphere);

    // Inner protective shield core
    const coreGeo = new THREE.OctahedronGeometry(0.78, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    scene.add(core);

    // Orbital rings
    const ringGeo = new THREE.TorusGeometry(2.25, 0.012, 16, 120);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    ring1.rotation.x = Math.PI / 2.6;
    scene.add(ring1);

    const ring2 = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.2 }));
    ring2.rotation.x = -Math.PI / 3.1;
    ring2.rotation.y = Math.PI / 5;
    scene.add(ring2);

    // Particle constellation
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 2.4 + Math.random() * 2.4;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.032, transparent: true, opacity: 0.65 });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    let mx = 0;
    let my = 0;
    const onMove = (e: MouseEvent) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 0.5;
      my = (e.clientY / window.innerHeight - 0.5) * 0.35;
    };
    window.addEventListener('mousemove', onMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      sphere.rotation.y += 0.0028;
      sphere.rotation.x += 0.0009;
      core.rotation.y -= 0.005;
      core.rotation.z += 0.002;
      ring1.rotation.z += 0.002;
      ring2.rotation.z -= 0.0014;
      particles.rotation.y += 0.0006;
      camera.position.x += (mx - camera.position.x) * 0.03;
      camera.position.y += (-my - camera.position.y) * 0.03;
      camera.lookAt(scene.position);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  if (fallback) {
    return (
      <img
        src="/assets/hero-obsidian.jpg"
        alt="AegisRoute 3D Intelligence"
        className="w-full h-full object-cover opacity-55"
      />
    );
  }
  return <div ref={mountRef} className="w-full h-full" />;
}

export function AegisExperiencePage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#05070c] text-slate-100">
      {/* Top Floating Nav */}
      <header className="fixed top-0 left-0 right-0 z-30 h-16 px-6 flex items-center justify-between bg-[#05070c]/60 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-sky-400/15 border border-sky-400/35">
            <Shield className="w-4 h-4 text-sky-400" />
          </div>
          <span className="font-display font-semibold tracking-wider text-sm">AEGISROUTE</span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/precheck')} className="text-xs px-3.5 py-1.5 rounded-xl border border-white/15 hover:bg-white/5 transition">
            Pre-Check
          </button>
          <button onClick={() => navigate('/')} className="text-xs px-4 py-1.5 rounded-xl bg-sky-400 text-slate-950 font-semibold hover:bg-sky-300 transition">
            Enter Workspace
          </button>
        </div>
      </header>

      {/* Hero Section with Interactive Three.js Sphere */}
      <section className="relative h-[92vh] min-h-[600px] flex items-center overflow-hidden pt-16">
        <div className="absolute inset-0 opacity-85">
          <IntelligenceSphereCanvas />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#05070c]/20 to-[#05070c] pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-6 md:px-10 w-full">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="max-w-3xl space-y-6"
          >
            <div className="text-xs font-mono uppercase tracking-[0.24em] text-sky-400">
              AegisRoute Cinematic Experience • Nexus Sentinel Evolution
            </div>
            <h1 className="font-display text-5xl md:text-7xl font-semibold leading-[1.03] tracking-tight text-white">
              Cross-lingual intelligence against deceptive recruitment.
            </h1>
            <p className="text-base md:text-lg text-slate-300/90 max-w-xl leading-relaxed">
              Privacy-first passive OSINT protecting vulnerable job seekers across Pakistan and outward migration corridors — before harm occurs.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => navigate('/')}
                className="px-6 py-3 rounded-xl bg-sky-400 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 hover:bg-sky-300 transition"
              >
                Open Intelligence Dashboard <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigate('/entities')}
                className="px-6 py-3 rounded-xl border border-white/20 text-white text-sm hover:bg-white/5 transition"
              >
                Explore Link Graph
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Editorial 3-Stage Architecture Section */}
      <section className="max-w-6xl mx-auto px-6 md:px-10 py-20 space-y-12">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: Lock, stage: 'STAGE 01', title: 'Input & Privacy Gate', text: 'SHA-256 hashing, EXIF metadata stripping, face-region blur, and automated PII redaction before anything persists.' },
            { icon: Cpu, stage: 'STAGE 02', title: 'AI Screening Engine', text: 'English, Urdu, and Roman Urdu coercion scoring, perceptual dHash matching, forgery ELA + Grad-CAM, and risk fusion ML.' },
            { icon: Share2, stage: 'STAGE 03', title: 'Entity Link Graph', text: 'Neo4j-compatible masked relationship graph linking shared phones, handles, payment tags, flyers, and hostel clusters.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.stage} className="rounded-3xl p-7 bg-white/[0.03] border border-white/10 backdrop-blur-xl space-y-3">
                <Icon className="w-6 h-6 text-sky-400" />
                <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-slate-400">{item.stage}</div>
                <h3 className="font-display text-xl font-semibold text-white">{item.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{item.text}</p>
              </div>
            );
          })}
        </div>

        {/* Visual Showcase */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="relative rounded-3xl overflow-hidden h-72 border border-white/10">
            <img src="/assets/hero-obsidian.jpg" alt="AegisRoute Shield Architecture" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#05070c] via-transparent to-transparent flex items-end p-6">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-sky-400">Zero Raw PII</div>
                <div className="font-display text-xl font-semibold">Privacy-Preserving Artifact Pipeline</div>
              </div>
            </div>
          </div>
          <div className="relative rounded-3xl overflow-hidden h-72 border border-white/10">
            <img src="/assets/network-corridor.jpg" alt="Pakistan to Gulf Corridor Intelligence" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#05070c] via-transparent to-transparent flex items-end p-6">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-sky-400">Pakistan-First & Portable</div>
                <div className="font-display text-xl font-semibold">Modular Corridor Intelligence</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
