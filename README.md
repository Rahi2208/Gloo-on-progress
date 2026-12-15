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

## Kontrak sesi dan layanan AI

`src/shared/contracts.ts` berisi schema Zod yang dipakai proses lokal dan fixture. Proposal memakai nama tool yang terdaftar serta ID untuk file, artifact, akun, dan target chat. Dispatcher akan mencocokkan ID dengan cakupan sesi saat tool diintegrasikan.

`src/agent/ai-client.ts` mengirim JSON ke endpoint HTTPS `POST /v1/infer` dengan bearer token dari proses lokal. Request berbentuk `{ instruction }`. HTTP 200 berisi satu `clarification` atau `tool_proposal` dengan `session_id` yang sama. Lihat `fixtures/inference.json` untuk contoh tanpa kredensial.

| HTTP | `error.code` |
| --- | --- |
| 401 | `invalid_token` |
| 429 | `quota_exceeded` atau `rate_limited` |
| 502 | `provider_error` |
| 504 | `timeout` |

Body error berbentuk `{ "error": { "code": "..." } }`. Client memvalidasi request, response, dan sesi. Respons dibatasi 64 KiB. Batas tunggu default 20 detik dan pemanggil dapat membatalkan request melalui `AbortSignal`.

`src/storage/local-events.ts` menyimpan event JSONL dengan waktu, ID sesi, ID eksekusi jika ada, dan kode error jika relevan. Gunakan `publicError` untuk mengubah exception menjadi pesan yang aman ditampilkan. Pengujian client memakai fixture. Endpoint server dan demonstrasi dengan token nyata mengikuti pekerjaan U03.
