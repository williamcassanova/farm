"use client";
import { useEffect, useState } from "react";
export function Splash() {
  const [visible, setVisible] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => setVisible(false), 2000); return () => window.clearTimeout(timer); }, []);
  if (!visible) return null;
  return <div className="lf-splash" role="status" aria-label="Memuat LIAM FARM"><img src="/icons/brand.svg" alt="" width={96} height={96}/><strong>LIAM FARM</strong><p>Kelola hari ini, tumbuhkan esok.</p><div className="lf-progress"><i /></div><small>Kalimantan Selatan · Indonesia</small></div>;
}
export function AboutFarm() {
  const [photo, setPhoto] = useState(true);
  return <div className="lf-about"><img src="/icons/brand.svg" alt="Logo LIAM FARM" width={64} height={64}/><h2>LIAM FARM</h2><small>Manajemen pertanian · V1.1</small><p>LIAM FARM membantu petani mencatat kegiatan budidaya, mengatur jadwal kerja, dan memantau biaya serta hasil panen dalam satu tempat.</p><p>Dikembangkan di Kalimantan Selatan untuk mendukung pencatatan usaha tani yang praktis, baik di kebun maupun di rumah.</p><hr/><h3>Pengembang</h3><div className="lf-developer">{photo ? <img src="/icons/developer.jpg" alt="Jimi Saputra" width={72} height={72} onError={() => setPhoto(false)}/> : <span className="lf-initials">JS</span>}<div><strong>Jimi Saputra</strong><small>Pengembang LIAM FARM</small><small>Kalimantan Selatan, Indonesia</small></div></div><p>© 2026 LIAM FARM · Dibuat oleh Jimi Saputra.</p></div>;
}
