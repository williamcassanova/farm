import Link from "next/link";

export default function TidakDitemukan() {
  return (
    <div className="app" style={{ display: "block" }}>
      <main>
        <h1>Halaman tidak ditemukan</h1>
        <p>Periksa alamat halaman atau kembali ke beranda LIAM FARM.</p>
        <Link className="primary" href="/">
          Kembali ke beranda
        </Link>
      </main>
    </div>
  );
}
