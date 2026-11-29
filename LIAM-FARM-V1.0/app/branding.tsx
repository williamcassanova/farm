"use client";
import { useEffect, useState } from "react";
export function Splash() {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => setVisible(false), 2000); return () => window.clearTimeout(timer); }, []);
  if (!visible) return null;
  return <div className="lf-splash" role="status" aria-label="Memuat BANUATANI"><img src="/icons/brand.svg" alt="" width={96} height={96}/><strong>BANUATANI</strong><p>Kelola lahan, tumbuhkan hasil.</p><div className="lf-progress"><i /></div><small>Kalimantan Selatan · Indonesia</small></div>;
}
export function AboutFarm() {
  const [photo, setPhoto] = useState(true);
  return <div className="lf-about"><img src="/icons/brand.svg" alt="Logo BANUATANI" width={64} height={64}/><h2>BANUATANI</h2><small>Manajemen pertanian · V1.1</small><p>BANUATANI adalah aplikasi pengelolaan usaha tani untuk mencatat kegiatan budidaya, mengatur jadwal kerja, serta memantau biaya dan hasil panen.</p><p>Dikembangkan di Kalimantan Selatan untuk membantu petani mengelola kegiatan dan administrasi kebun secara teratur dalam satu aplikasi.</p><hr/><h3>Pengembang</h3><div className="lf-developer">{photo ? <img src="/icons/developer.jpg.jpeg" alt="Jimi Saputra" width={72} height={72} onError={() => setPhoto(false)}/> : <span className="lf-initials">JS</span>}<div><strong>Jimi Saputra</strong><small>Founder &amp; Developer</small><small>Kalimantan Selatan, Indonesia</small></div></div><p>© 2026 BANUATANI · Dibuat oleh Jimi Saputra.</p></div>;
}
