# ERP Accounting (klon modul Accounting EkosSystem)

Aplikasi web statis tanpa build step. Semua data Accounting sudah dibundel di
`js/data.js` dan aplikasi berjalan penuh di browser.

## Buka aplikasi

Jalankan server statis dari folder ini:

```bash
python3 -m http.server 8099 --bind 127.0.0.1
```

Lalu buka `http://127.0.0.1:8099/index.html` (atau buka `index.html` langsung di browser).

Login: username `pandji`, password `123456`.

## Cakupan

- Login dan halaman Modules (hanya modul Accounting).
- Halaman Accounting > Menus dengan 31 menu (Transaction, Reports, Master Files, Setings).
- Data nyata diambil dari API target saat studi: Chart of Account 2026/2025, Jurnal Efective,
  Company Profile, periode berjalan, Dimension Value, dan referensi jurnal.
- Data laporan diambil dari file Excel Accounting di folder induk: Trial Balance,
  General Ledger, Balance Sheet, Financial Position, Financial Position 12 Months,
  Income Statement.
- Tombol Process, Filter, Export, Print, tambah/edit/hapus lokal, dan simpan jurnal
  berfungsi di browser. Perubahan data (COA, jurnal, master, layout, periode) disimpan di
  `localStorage` sehingga tetap ada setelah halaman dimuat ulang.
- Jurnal Efective: filter lengkap (Description, Journal Number dengan `%`, Group,
  Dimension Name + value, GL Account from/until, Trx. Date, Reference dengan `%`),
  sorting kolom dengan klik header, serta menu Import Excel (Download Template dan Upload Excel).
- General Ledger: klik baris membuka detail transaksi dan tombol ke Jurnal Efective.
- Trial Balance: klik baris akun membuka General Ledger untuk akun tersebut.
- Income Statement default tab Summary 12 Months; Financial Position 12 Months
  memakai header Description tanpa kolom Total (sesuai web asli).
- Tombol Export di COA, Jurnal Efective, General Ledger, Trial Balance, Balance Sheet,
  Financial Position, Financial Position 12 Months (All Account/NPTAW), dan Income Statement
  mengunduh file `.xlsx` yang sama persis dengan file ekspor asli di folder induk
  (disimpan di `exports/`). Halaman lain tetap memakai CSV.

## Catatan

Ini hasil tiruan untuk kebutuhan internal. Data dan logo berasal dari target yang diberikan
pengguna. Beberapa halaman non-inti (misalnya template, layout, P&L per dimensi) memakai
data contoh/dimensions yang tersedia.
