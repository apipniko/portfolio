# Portfolio Afif Niko Sarputra

Kode situs [afifniko.my.id](https://afifniko.my.id): satu halaman bertema balok brick, dengan laptop 3D di bagian pembuka.

## Isi

| Lokasi | Isi |
| --- | --- |
| `index.html` | Seluruh halaman: teks, tampilan, dan interaksi |
| `src/scene.js` | Adegan laptop 3D (Three.js) |
| `src/skills.js` | Balok keahlian yang bisa ditarik dan dilempar (Matter.js) |
| `assets/` | Font, gambar, ikon, dan hasil build dari `src/` |

## Mengubah isi

Daftar proyek dan keahlian ada di `PROJECTS` dan `SKILLS` di dalam `index.html`. Angka di bawah hero dihitung dari keduanya.

## Menjalankan di komputer

```bash
python -m http.server 8000
```

Lalu buka `http://localhost:8000`.

## Membangun ulang adegan 3D

Hanya perlu setelah mengubah file di `src/`.

```bash
cd src
npm install
npm run build
```

## Publikasi

Setiap push ke `main` dipublikasikan otomatis oleh Cloudflare.
