# Gloo

Fondasi aplikasi desktop Gloo memakai Electron, React, TypeScript, dan Vite.

Gunakan Node.js 20.19+ pada seri 20 atau 22.12 ke atas, serta sesi desktop yang mendukung Electron.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npm start
```

`npm run dev` membuka Electron dengan renderer Vite. Untuk mengganti port Vite, salin `.env.example` ke `.env.local`. Setelah mengubah kode main atau preload, jalankan ulang perintah dev. `npm run build` menghasilkan JavaScript Electron dan renderer produksi di `dist/`. `npm start` membuka hasil build tersebut.

Kode proses Electron ada di `src/main`, jembatan IPC di `src/preload`, dan UI di `src/renderer`. Window memakai context isolation dan sandbox Electron. Integrasi Node langsung dimatikan pada renderer.
