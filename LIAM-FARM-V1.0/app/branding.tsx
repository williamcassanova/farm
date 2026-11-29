
"use client";

import { useEffect, useState } from "react";

export function Splash() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 2000);

    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="lf-splash"
      role="status"
      aria-label="Memuat LIAM FARM"
    >
      <img
        src="/icons/brand.svg"
        alt=""
        width={96}
        height={96}
      />

      <strong>LIAM FARM</strong>
      <p>Sistem Manajemen Pertanian</p>

      <div className="lf-progress">
        <i />
      </div>

      <small>Kalimantan Selatan, Indonesia</small>
    </div>
  );
}

export function AboutFarm() {
  const [photo, setPhoto] = useState(true);

  return (
    <div className="lf-about">
      <img
        src="/icons/brand.svg"
        alt="Logo LIAM FARM"
        width={64}
        height={64}
      />

      <h2>LIAM FARM</h2>
      <small>Versi 1.1 · Manajemen Pertanian</small>

      <p>
        LIAM FARM merupakan aplikasi manajemen
        usaha tani yang dirancang untuk memudahkan
        pengelolaan lahan, pencatatan budidaya,
        penjadwalan kegiatan, serta administrasi
        keuangan pertanian.
      </p>

      <p>
        Dikembangkan di Kalimantan Selatan dengan
        tujuan mendukung pengelolaan pertanian
        yang lebih terencana, terukur, dan efisien
        melalui pemanfaatan teknologi digital.
      </p>

      <hr />

      <h3>Tentang Pengembang</h3>

      <div className="lf-developer">
        {photo ? (
          <img
            src="/public/icons/developer.jpeg"
            alt="Jimi Saputra"
            width={72}
            height={72}
            style={{
              borderRadius: "50%",
              objectFit: "cover",
              aspectRatio: "1 / 1"
            }}
            onError={() => setPhoto(false)}
          />
        ) : (
          <span className="lf-initials">JS</span>
        )}

        <div>
          <strong>Jimi Saputra</strong>
          <small>Founder & Developer</small>
          <small>Kalimantan Selatan, Indonesia</small>
        </div>
      </div>

      <p>
        LIAM FARM dikembangkan sebagai bagian dari
        upaya menghadirkan teknologi yang relevan
        dengan kebutuhan pengelolaan usaha tani
        sehari-hari.
      </p>

      <hr />

      <small>
        Designed & Developed by Jimi Saputra
      </small>

      <p>
        © 2026 LIAM FARM. All rights reserved.
      </p>
    </div>
  );
}
