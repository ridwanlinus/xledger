(function () {
  'use strict';

  var ERP = window.ERP;
  var D = ERP.data;
  var S = ERP.state;
  var esc = ERP.esc, fmt = ERP.fmt, btn = ERP.btn, card = ERP.card, th = ERP.th;

  var MNAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function val(id, fb) { var el = document.getElementById(id); return el ? el.value : (fb || ''); }
  function isLeaf(kode) {
    kode = String(kode || '');
    if (!kode) return false;
    var list = D.coaOptions || [];
    for (var i = 0; i < list.length; i++) {
      var k = String(list[i].kode || '');
      if (k !== kode && k.indexOf(kode) === 0) return false;
    }
    return true;
  }
  function coaName(code) {
    var a = (D.coaOptions || []).filter(function (x) { return x.kode === code; })[0];
    return a ? a.nama : '';
  }
  function tbRow(code) {
    return (D.tb || []).filter(function (r) { return r.kode === code; })[0] || null;
  }
  function pad2(n) { return String(n).length < 2 ? '0' + n : String(n); }
  function periodeEnd() {
    var p = D.periode;
    return new Date(Date.UTC(p.numthn, p.numbln, 0)).toISOString().slice(0, 10);
  }
  function ymKey() {
    var p = D.periode;
    return p.numthn + '-' + pad2(p.numbln);
  }
  function dmyToIso(s) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s || ''));
    return m ? m[3] + '-' + m[2] + '-' + m[1] : String(s || '').slice(0, 10);
  }

  // =========================================================
  // DASHBOARD
  // =========================================================
  function dashboardData() {
    var rows = D.is.summary.rows;
    var revenue = 0, otherInc = 0, expenses = 0;
    rows.forEach(function (r) {
      var v = Number(r.total) || 0;
      if (/pendapatan lain/i.test(r.name)) otherInc += v;
      else if (/pendapatan/i.test(r.name)) revenue += v;
      else if (/profit|loss/i.test(r.name)) { /* skip summary row */ }
      else expenses += v;
    });
    var profit = revenue + otherInc - expenses;
    var kas = 0, piutang = 0, hutang = 0;
    (D.tb || []).forEach(function (r) {
      if (!isLeaf(r.kode)) return;
      if (/^11(01|02)/.test(r.kode)) kas += Number(r.akhir) || 0;
      else if (/hutang (dagang|usaha)/i.test(r.nama)) hutang += Number(r.akhir) || 0;
    });
    // Piutang: pakai baris agregat (paling pendek) agar tidak dobel hitung anak akun.
    var piu = (D.tb || []).filter(function (r) { return /piutang usaha/i.test(r.nama); });
    piu.filter(function (r) {
      return !piu.some(function (o) { return o !== r && String(r.kode).indexOf(String(o.kode)) === 0; });
    }).forEach(function (r) { piutang += Number(r.akhir) || 0; });
    // (baris dipilih yang paling pendek = agregat, contoh 112001 Piutang Usaha)
    // Chart per bulan.
    var revRow = rows.filter(function (r) { return /^pendapatan$/i.test(r.name.trim()); })[0];
    var expRows = rows.filter(function (r) { return !/pendapatan|profit|loss/i.test(r.name); });
    var months = MNAMES.map(function (m, i) {
      var rv = revRow && revRow.vals[i] ? Number(revRow.vals[i]) || 0 : 0;
      var ex = 0;
      expRows.forEach(function (r) { ex += Number(r.vals[i]) || 0; });
      return { label: m, rev: rv, exp: ex };
    });
    // Proyek: pendapatan (kredit-debit akun 4xx) vs biaya (debit-kredit 5xx-8xx).
    var pm = {};
    S.buku.forEach(function (r) {
      var d = ERP.wibDate(r.tanggal);
      if (!d) return;
      var key = String(r.proj || '').trim() || 'Tanpa Project';
      if (!pm[key]) pm[key] = { name: key, rev: 0, cost: 0 };
      var acc = String(r.kodeacc || '');
      var dr = Number(r.debit) || 0, cr = Number(r.credit) || 0;
      if (acc.charAt(0) === '4') pm[key].rev += cr - dr;
      else if (/^[5678]/.test(acc)) pm[key].cost += dr - cr;
    });
    var projects = Object.keys(pm).map(function (k) { return pm[k]; });
    projects.sort(function (a, b) { return (b.rev - b.cost) - (a.rev - a.cost); });
    return { revenue: revenue, otherInc: otherInc, expenses: expenses, profit: profit, kas: kas, piutang: piutang, hutang: hutang, months: months, projects: projects };
  }

  function kpi(label, value, cls) {
    return '<div class="kpi-card"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-val ' + (cls || '') + '">' + fmt(value) + '</div></div>';
  }

  ERP.routes['dashboard'] = {
    render: function () {
      var dd = dashboardData();
      var actions = btn('btn-primary', 'fa-refresh', 'Reload', 'dash-reload') + btn('btn-primary', 'fa-print', 'Print', 'print') +
        btn('btn-danger', 'fa-times', 'Close', 'close');
      var maxVal = 0;
      dd.months.forEach(function (m) { maxVal = Math.max(maxVal, m.rev, m.exp); });
      var chart = dd.months.map(function (m) {
        var hr = maxVal ? Math.round(m.rev / maxVal * 110) : 0;
        var he = maxVal ? Math.round(m.exp / maxVal * 110) : 0;
        return '<div class="chart-col" title="' + m.label + ': Pendapatan ' + fmt(m.rev) + ' / Beban ' + fmt(m.exp) + '">' +
          '<div class="chart-bars"><div class="bar rev" style="height:' + Math.max(2, hr) + 'px"></div>' +
          '<div class="bar exp" style="height:' + Math.max(2, he) + 'px"></div></div>' +
          '<div class="chart-lbl">' + m.label + '</div></div>';
      }).join('');
      var projRows = dd.projects.slice(0, 8).map(function (p) {
        var pr = p.rev - p.cost;
        return '<tr><td>' + esc(p.name) + '</td><td class="right">' + fmt(p.rev) + '</td><td class="right">' + fmt(p.cost) + '</td>' +
          '<td class="right" style="color:' + (pr < 0 ? '#b94a42' : '#2f7d32') + '">' + fmt(pr) + '</td></tr>';
      }).join('') || '<tr><td colspan="4" class="empty-cell">There are no records to show</td></tr>';
      var recent = S.buku.slice(0, 8).map(function (r) {
        return '<tr><td>' + esc(ERP.fmtDateLong(r.tanggal)) + '</td><td>' + esc(r.nomor) + '</td>' +
          '<td>' + esc(r.uraian) + '</td><td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="empty-cell">There are no records to show</td></tr>';

      var body = '<div class="kpi-grid">' +
        kpi('Pendapatan', dd.revenue, 'pos') + kpi('Beban', dd.expenses, 'neg') +
        kpi('Laba / (Rugi) Bersih', dd.profit, dd.profit < 0 ? 'neg' : 'pos') +
        kpi('Kas & Bank', dd.kas) + kpi('Piutang Usaha', dd.piutang) + kpi('Hutang Usaha', dd.hutang) +
        '</div>' +
        '<div class="section-title">Pendapatan vs Beban per Bulan (2026) — <span class="chart-dot rev"></span> Pendapatan <span class="chart-dot exp"></span> Beban</div>' +
        '<div class="chart">' + chart + '</div>' +
        '<div class="two-col" style="margin-top:16px">' +
          '<div><div class="section-title">Laba per Project</div><div class="table-wrap"><table class="grid"><thead><tr>' +
          th('Project', false, false) + th('Pendapatan', true, false) + th('Biaya', true, false) + th('Laba/(Rugi)', true, false) +
          '</tr></thead><tbody>' + projRows + '</tbody></table></div></div>' +
          '<div><div class="section-title">Jurnal Terbaru</div><div class="table-wrap"><table class="grid"><thead><tr>' +
          th('Date', false, false) + th('JV Number', false, false) + th('Description', false, false) + th('Debit', true, false) + th('Credit', true, false) +
          '</tr></thead><tbody>' + recent + '</tbody></table></div></div>' +
        '</div>' +
        '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<a class="btn btn-light" href="#/accounting/cash-bank"><i class="fa fa-bank"></i> Buku Kas &amp; Bank</a>' +
          '<a class="btn btn-light" href="#/accounting/ar-ap"><i class="fa fa-clock-o"></i> Aging Piutang &amp; Hutang</a>' +
          '<a class="btn btn-light" href="#/accounting/income-statement"><i class="fa fa-line-chart"></i> Income Statement</a>' +
          '<a class="btn btn-light" href="#/accounting/trial-balance"><i class="fa fa-balance-scale"></i> Trial Balance</a>' +
        '</div>';
      return card('Dashboard Accounting — ' + esc(D.periode.charbln + ' ' + D.periode.charthn), actions, body, { tight: true });
    }
  };
  ERP.actions['dash-reload'] = function () { ERP.rerender(); };

  // =========================================================
  // BUKU KAS & BANK
  // =========================================================
  function bankAccounts() {
    return (D.tb || []).filter(function (r) { return /^11(01|02)/.test(r.kode) && r.kode.length >= 6 && isLeaf(r.kode); });
  }
  function cashMutations(acct) {
    var st = S.cash;
    var tbr = tbRow(acct) || { awal: 0 };
    var opening = Number(tbr.awal) || 0;
    var muts = [];
    S.buku.forEach(function (r, i) {
      if (String(r.kodeacc) !== acct) return;
      var d = ERP.wibDate(r.tanggal);
      if (!d) return;
      var dr = Number(r.debit) || 0, cr = Number(r.credit) || 0;
      if (st.from && d < st.from) { opening += dr - cr; return; }
      if (st.to && d > st.to) return;
      muts.push({ idx: i, date: d, nomor: r.nomor, uraian: r.uraian, reff: r.reff, debit: dr, credit: cr });
    });
    muts.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return a.idx - b.idx;
    });
    var bal = opening, td = 0, tc = 0;
    muts.forEach(function (m) { bal += m.debit - m.credit; m.balance = bal; td += m.debit; tc += m.credit; });
    return { rows: muts, opening: opening, debit: td, credit: tc, closing: bal };
  }
  ERP.routes['cash-bank'] = {
    render: function () {
      var st = S.cash;
      var accounts = bankAccounts();
      var actions = btn('btn-primary', 'fa-file-excel-o', 'Export', 'cb-export') + btn('btn-primary', 'fa-print', 'Print', 'print') +
        btn('btn-danger', 'fa-times', 'Close', 'close');
      var acctOpts = '<option value="">-- Semua Akun --</option>' + accounts.map(function (a) {
        return '<option value="' + esc(a.kode) + '"' + (a.kode === st.acct ? ' selected' : '') + '>' + esc(a.kode + ' | ' + a.nama) + '</option>';
      }).join('');
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Account</span><select class="form-control" style="width:290px" id="cb-acc">' + acctOpts + '</select></label>' +
        '<label class="fld"><span class="lbl">Trx. Date</span><input type="date" class="form-control sm" id="cb-from" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input type="date" class="form-control sm" id="cb-to" value="' + esc(st.to) + '">' +
        btn('btn-primary btn-sm', 'fa-check', 'Apply Filter', 'cb-apply') + btn('btn-light btn-sm', 'fa-eraser', 'Clear Filter', 'cb-clear') + '</div>';

      var rec = st.rec || [];
      var summaryRows = accounts.map(function (a) {
        var m = cashMutations(a.kode);
        var recon = m.rows.filter(function (x) { return rec.indexOf(String(x.idx)) >= 0; }).length;
        return '<tr class="clickable-row" data-act="cb-pick" data-kode="' + esc(a.kode) + '"' + (a.kode === st.acct ? ' style="background:#e8f1fa;font-weight:700"' : '') + '>' +
          '<td>' + esc(a.kode) + '</td><td>' + esc(a.nama) + '</td>' +
          '<td class="right">' + fmt(m.opening) + '</td><td class="right">' + fmt(m.debit) + '</td><td class="right">' + fmt(m.credit) + '</td>' +
          '<td class="right" style="font-weight:700' + (m.closing < 0 ? ';color:#b94a42' : '') + '">' + fmt(m.closing) + '</td>' +
          '<td class="center">' + recon + ' / ' + m.rows.length + '</td></tr>';
      }).join('');
      if (!summaryRows) summaryRows = '<tr><td colspan="7" class="empty-cell">There are no records to show</td></tr>';
      var tbKas = 0, tbBank = 0;
      accounts.forEach(function (a) { if (a.kode.indexOf('1101') === 0) tbKas += Number(a.akhir) || 0; else tbBank += Number(a.akhir) || 0; });
      var summary = '<div class="section-title">Saldo Rekening Kas &amp; Bank (klik baris untuk melihat mutasi)</div>' +
        '<div class="table-wrap"><table class="grid"><thead><tr>' +
        th('Account Code', false, false) + th('Account Name', false, false) + th('Saldo Awal', true, false) + th('Debit', true, false) +
        th('Kredit', true, false) + th('Saldo Akhir', true, false) + th('Rekonsiliasi', false, true) +
        '</tr></thead><tbody>' + summaryRows + '</tbody></table></div>' +
        '<div class="small-muted" style="margin:6px 0 4px">Total Kas: ' + fmt(tbKas) + ' &nbsp;|&nbsp; Total Bank: ' + fmt(tbBank) + ' &nbsp;|&nbsp; Saldo akhir mengikuti Trial Balance periode ini.</div>';

      var detail = '';
      if (st.acct) {
        var acc = accounts.filter(function (a) { return a.kode === st.acct; })[0] || { kode: st.acct, nama: coaName(st.acct), akhir: 0 };
        var m2 = cashMutations(st.acct);
        var mutRows = m2.rows.map(function (x) {
          var on = rec.indexOf(String(x.idx)) >= 0;
          return '<tr' + (on ? ' style="background:#eef8ee"' : '') + '>' +
            '<td class="center"><input type="checkbox" data-act="cb-recon-save" data-key="' + x.idx + '"' + (on ? ' checked' : '') + '></td>' +
            '<td>' + esc(x.date) + '</td><td>' + esc(x.nomor) + '</td><td>' + esc(x.uraian) + '</td><td>' + esc(x.reff) + '</td>' +
            '<td class="right">' + fmt(x.debit) + '</td><td class="right">' + fmt(x.credit) + '</td><td class="right">' + fmt(x.balance) + '</td></tr>';
        }).join('');
        if (!mutRows) mutRows = '<tr><td colspan="8" class="empty-cell">There are no transactions in this period.</td></tr>';
        detail = '<div class="section-title" style="margin-top:16px">Mutasi Rekening: ' + esc(acc.kode + ' | ' + acc.nama) + '</div>' +
          '<div class="table-wrap"><table class="grid"><thead><tr>' +
          th('Recon', false, false) + th('Trx. Date', false, false) + th('JV Number', false, false) + th('Description', false, false) +
          th('Reference', false, false) + th('Debit', true, false) + th('Credit', true, false) + th('Balance', true, false) +
          '</tr></thead><tbody>' + mutRows + '</tbody></table></div>' +
          '<div class="table-footer"><span>Saldo awal ' + fmt(m2.opening) + ' &nbsp;|&nbsp; Debit ' + fmt(m2.debit) + ' &nbsp;|&nbsp; Kredit ' + fmt(m2.credit) +
          ' &nbsp;|&nbsp; Saldo akhir buku ' + fmt(m2.closing) + ' &nbsp;|&nbsp; TB ' + fmt(acc.akhir || 0) + '</span><span></span></div>';
      }
      return card('Buku Kas & Bank', actions, filters + summary + detail, { tight: true });
    }
  };
  ERP.actions['cb-apply'] = function () {
    S.cash.acct = val('cb-acc', S.cash.acct);
    S.cash.from = val('cb-from', S.cash.from);
    S.cash.to = val('cb-to', S.cash.to);
    ERP.rerender();
  };
  ERP.actions['cb-clear'] = function () {
    S.cash.acct = ''; S.cash.from = '2026-01-01'; S.cash.to = '2026-01-31';
    ERP.rerender();
  };
  ERP.actions['cb-pick'] = function (el) {
    S.cash.acct = el.getAttribute('data-kode') || '';
    ERP.rerender();
  };
  ERP.actions['cb-recon-save'] = function (el) {
    var k = String(el.getAttribute('data-key'));
    var rec = S.cash.rec || (S.cash.rec = []);
    var at = rec.indexOf(k);
    if (at >= 0) rec.splice(at, 1); else rec.push(k);
    ERP.rerender();
  };
  ERP.actions['cb-export'] = function () {
    if (S.cash.acct) {
      var m = cashMutations(S.cash.acct);
      var accName = coaName(S.cash.acct);
      ERP.exportXlsx('buku_kas_' + S.cash.acct + '.xlsx', 'Buku Kas', ['Account', 'Date', 'JV Number', 'Description', 'Reference', 'Debit', 'Credit', 'Balance', 'Reconciled'],
        m.rows.map(function (x) {
          return [S.cash.acct + ' | ' + accName, x.date, x.nomor, x.uraian, x.reff, x.debit, x.credit, x.balance, (S.cash.rec || []).indexOf(String(x.idx)) >= 0 ? 'Y' : 'N'];
        }));
    } else {
      ERP.exportXlsx('saldo_kas_bank.xlsx', 'Kas & Bank', ['Account Code', 'Account Name', 'Saldo Awal', 'Debit', 'Kredit', 'Saldo Akhir'],
        bankAccounts().map(function (a) {
          var m = cashMutations(a.kode);
          return [a.kode, a.nama, m.opening, m.debit, m.credit, m.closing];
        }));
    }
  };

  // =========================================================
  // PIUTANG & HUTANG (AGING)
  // =========================================================
  function arapAccounts(type) {
    var re = type === 'ar' ? /piutang/i : /hutang (dagang|usaha)/i;
    var codes = {};
    (D.coaOptions || []).forEach(function (a) { if (re.test(a.nama) && isLeaf(a.kode)) codes[a.kode] = true; });
    var tbBal = {};
    (D.tb || []).forEach(function (r) { if (codes[r.kode]) tbBal[r.kode] = Number(r.akhir) || 0; });
    var used = {};
    S.buku.forEach(function (r) { if (codes[String(r.kodeacc)]) used[String(r.kodeacc)] = true; });
    return Object.keys(codes).filter(function (k) { return Math.abs(tbBal[k] || 0) >= 0.005 || used[k]; }).map(function (k) {
      return { kode: k, nama: coaName(k) };
    });
  }
  function arapTbBalance(type) {
    var re = type === 'ar' ? /piutang usaha/i : /hutang (dagang|usaha)/i;
    var rows = (D.tb || []).filter(function (r) { return re.test(r.nama); });
    return rows.filter(function (r) {
      return !rows.some(function (o) { return o !== r && String(r.kode).indexOf(String(o.kode)) === 0; });
    }).reduce(function (a, r) { return a + (Number(r.akhir) || 0); }, 0);
  }
  function agingBucket(age) {
    if (age <= 0) return 'Current';
    if (age <= 30) return '1-30';
    if (age <= 60) return '31-60';
    if (age <= 90) return '61-90';
    return '>90';
  }
  function agingItems(type, ref) {
    var codes = {};
    arapAccounts(type).forEach(function (a) { codes[a.kode] = true; });
    var rows = [];
    S.buku.forEach(function (r, i) {
      if (!codes[String(r.kodeacc)]) return;
      var d = ERP.wibDate(r.tanggal);
      if (!d || d > ref) return;
      rows.push({ r: r, i: i, d: d });
    });
    rows.sort(function (a, b) { return a.d === b.d ? a.i - b.i : (a.d < b.d ? -1 : 1); });
    var open = [];
    rows.forEach(function (x) {
      var r = x.r, dr = Number(r.debit) || 0, cr = Number(r.credit) || 0;
      var inv = type === 'ar' ? dr : cr;
      var pay = type === 'ar' ? cr : dr;
      if (inv > 0) open.push({ date: x.d, nomor: r.nomor, uraian: r.uraian, kode: r.kodeacc, nama: r.namaacc, amount: inv, rem: inv });
      if (pay > 0) {
        var left = pay;
        for (var k = 0; k < open.length && left > 0.005; k++) {
          if (open[k].rem <= 0.005) continue;
          var used = Math.min(open[k].rem, left);
          open[k].rem -= used;
          left -= used;
        }
      }
    });
    var refMs = Date.parse(ref + 'T00:00:00Z');
    return open.filter(function (o) { return o.rem > 0.005; }).map(function (o) {
      var age = Math.round((refMs - Date.parse(o.date + 'T00:00:00Z')) / 86400000);
      return { date: o.date, nomor: o.nomor, uraian: o.uraian, kode: o.kode, nama: o.nama, amount: o.amount, paid: o.amount - o.rem, rem: o.rem, age: age, bucket: agingBucket(age) };
    });
  }
  ERP.routes['ar-ap'] = {
    render: function () {
      var st = S.arap;
      var type = st.type === 'ap' ? 'ap' : 'ar';
      var ref = st.ref || '2026-01-31';
      var items = agingItems(type, ref);
      var buckets = ['Current', '1-30', '31-60', '61-90', '>90'];
      var totals = {};
      buckets.forEach(function (b) { totals[b] = 0; });
      items.forEach(function (o) { totals[o.bucket] += o.rem; });
      var total = items.reduce(function (a, o) { return a + o.rem; }, 0);
      var actions = btn('btn-primary', 'fa-file-excel-o', 'Export', 'arap-export') + btn('btn-primary', 'fa-print', 'Print', 'print') +
        btn('btn-danger', 'fa-times', 'Close', 'close');
      var tabs = '<div class="tabs">' +
        '<button type="button" class="tab-btn ' + (type === 'ar' ? 'active' : '') + '" data-act="arap-tab" data-type="ar">Piutang Usaha (AR)</button>' +
        '<button type="button" class="tab-btn ' + (type === 'ap' ? 'active' : '') + '" data-act="arap-tab" data-type="ap">Hutang Usaha (AP)</button></div>';
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Aging per Date</span><input type="date" class="form-control sm" id="arap-ref" value="' + esc(ref) + '"></label>' +
        btn('btn-primary btn-sm', 'fa-check', 'Apply Filter', 'arap-apply') + btn('btn-light btn-sm', 'fa-eraser', 'Reset Periode', 'arap-reset') +
        '<span class="small-muted">Umur dihitung dari tanggal transaksi (FIFO: pelunasan mengurangi tagihan tertua).</span></div>';
      var kpis = '<div class="kpi-grid">' + buckets.map(function (b) {
        return '<div class="kpi-card"><div class="kpi-label">' + b + '</div><div class="kpi-val' + (b === '>90' && totals[b] ? ' neg' : '') + '">' + fmt(totals[b]) + '</div></div>';
      }).join('') + '<div class="kpi-card"><div class="kpi-label">Total Outstanding</div><div class="kpi-val">' + fmt(total) + '</div></div></div>';
      var pg = ERP.paginate(items, st);
      var rows = pg.rows.map(function (o) {
        return '<tr><td>' + esc(o.kode) + '</td><td>' + esc(o.nama) + '</td><td>' + esc(o.nomor) + '</td><td>' + esc(o.date) + '</td>' +
          '<td>' + esc(o.uraian) + '</td><td class="right">' + fmt(o.amount) + '</td><td class="right">' + fmt(o.paid) + '</td>' +
          '<td class="right" style="font-weight:700">' + fmt(o.rem) + '</td><td class="right">' + o.age + '</td>' +
          '<td>' + esc(o.bucket) + '</td></tr>';
      }).join('');
      if (!rows) rows = '<tr><td colspan="10" class="empty-cell">There are no outstanding items.</td></tr>';
      var body = tabs + filters + kpis +
        '<div class="table-wrap"><table class="grid"><thead><tr>' +
        th('Account#', false, false) + th('Account Name', false, false) + th('JV Number', false, false) + th('Trx. Date', false, false) +
        th('Description', false, false) + th('Amount', true, false) + th('Paid', true, false) + th('Outstanding', true, false) +
        th('Age (days)', true, false) + th('Bucket', false, false) +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total +
        ' items &nbsp;|&nbsp; Saldo TB ' + (type === 'ar' ? 'Piutang Usaha' : 'Hutang Usaha') + ': ' + fmt(arapTbBalance(type)) + '</span>' +
        ERP.pager('arap', pg.page, pg.pages) + '</div>';
      return card('Piutang & Hutang — Aging', actions, body, { tight: true });
    }
  };
  ERP.actions['arap-tab'] = function (el) { S.arap.type = el.getAttribute('data-type') || 'ar'; S.arap.page = 1; ERP.rerender(); };
  ERP.actions['arap-apply'] = function () { S.arap.ref = val('arap-ref', '2026-01-31'); S.arap.page = 1; ERP.rerender(); };
  ERP.actions['arap-reset'] = function () { S.arap.ref = periodeEnd(); S.arap.page = 1; ERP.rerender(); };
  ERP.actions['arap-export'] = function () {
    var type = S.arap.type === 'ap' ? 'ap' : 'ar';
    var items = agingItems(type, S.arap.ref || '2026-01-31');
    ERP.exportXlsx(type === 'ar' ? 'aging_piutang.xlsx' : 'aging_hutang.xlsx', 'Aging',
      ['Account#', 'Account Name', 'JV Number', 'Trx. Date', 'Description', 'Amount', 'Paid', 'Outstanding', 'Age (days)', 'Bucket'],
      items.map(function (o) { return [o.kode, o.nama, o.nomor, o.date, o.uraian, o.amount, o.paid, o.rem, o.age, o.bucket]; }));
  };

  // =========================================================
  // ASET TETAP
  // =========================================================
  function monthsElapsed(dateIso, refIso) {
    var d = String(dateIso || '').slice(0, 10);
    if (!d || d > refIso) return 0;
    var p = d.split('-'), r = refIso.split('-');
    if (p.length !== 3) return 0;
    return Math.max(0, (Number(r[0]) - Number(p[0])) * 12 + (Number(r[1]) - Number(p[1])) + 1);
  }
  function assetCalc(a) {
    var cost = Number(a.cost) || 0, salvage = Number(a.salvage) || 0, life = Number(a.life) || 0;
    var monthly = life > 0 ? (cost - salvage) / life : 0;
    var months = monthsElapsed(a.date, periodeEnd());
    var accum = Math.min(cost - salvage, monthly * months);
    if (accum < 0) accum = 0;
    return { monthly: monthly, months: months, accum: accum, book: cost - accum };
  }
  function assetModal(a, idx) {
    var isEdit = idx != null;
    ERP.openModal((isEdit ? 'Edit' : 'Add') + ' Aset Tetap',
      '<div class="form-grid">' +
      '<label>Asset Code</label><input class="form-control" id="as-code" value="' + esc(a.code || '') + '">' +
      '<label>Asset Name</label><input class="form-control" id="as-name" value="' + esc(a.name || '') + '">' +
      '<label>Purchase Date</label><input class="form-control green" type="date" id="as-date" value="' + esc(String(a.date || '').slice(0, 10)) + '">' +
      '<label>Cost</label><input class="form-control" type="number" step="0.01" id="as-cost" value="' + (a.cost != null ? a.cost : 0) + '">' +
      '<label>Salvage Value</label><input class="form-control" type="number" step="0.01" id="as-salvage" value="' + (a.salvage != null ? a.salvage : 0) + '">' +
      '<label>Life (months)</label><input class="form-control" type="number" id="as-life" value="' + (a.life != null ? a.life : 60) + '">' +
      '<label>Asset Account</label><input class="form-control" id="as-acc" placeholder="kode, mis. 1201101" value="' + esc(a.acc || '') + '">' +
      '<label>Accum. Depreciation</label><input class="form-control" id="as-accum" placeholder="kode, mis. 1201201" value="' + esc(a.accum || '') + '">' +
      '<label>Depreciation Expense</label><input class="form-control" id="as-exp" placeholder="kode, mis. 6411" value="' + esc(a.exp || '') + '">' +
      '<label>Active</label><label style="font-weight:400"><input type="checkbox" id="as-active"' + (a.active !== false ? ' checked' : '') + '> Aktif dihitung penyusutan</label>' +
      '</div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'asset-save', isEdit ? 'data-key="' + idx + '"' : ''));
  }
  ERP.routes['fixed-assets'] = {
    render: function () {
      var rows = S.assets.rows;
      var ref = periodeEnd(), ym = ymKey();
      var actions = btn('btn-primary', '', 'Add', 'asset-add') + btn('btn-primary', 'fa-calculator', 'Post Depreciation ' + ym, 'asset-post') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'asset-export') + btn('btn-primary', 'fa-print', 'Print', 'print') +
        btn('btn-danger', 'fa-times', 'Close', 'close');
      var bodyRows = rows.map(function (a, i) {
        var c = assetCalc(a);
        var posted = a.active !== false && c.monthly > 0 && (a.posted || []).indexOf(ym) >= 0;
        return '<tr><td>' + esc(a.code) + '</td><td>' + esc(a.name) + '</td><td>' + esc(String(a.date || '').slice(0, 10)) + '</td>' +
          '<td class="right">' + fmt(a.cost) + '</td><td class="right">' + fmt(a.salvage) + '</td><td class="right">' + (Number(a.life) || 0) + '</td>' +
          '<td class="right">' + fmt(c.monthly) + '</td><td class="right">' + fmt(c.accum) + '</td><td class="right" style="font-weight:700">' + fmt(c.book) + '</td>' +
          '<td>' + (a.active !== false ? 'Aktif' : 'Nonaktif') + '</td>' +
          '<td>' + (posted ? '<span class="rappel" style="background:#e3f2e3">Sudah ' + ym + '</span>' : '<span class="rappel">Belum ' + ym + '</span>') + '</td>' +
          '<td class="center"><i class="fa fa-pencil icon-act" data-act="asset-edit" data-key="' + i + '"></i>| ' +
          '<i class="fa fa-trash icon-act danger" data-act="asset-delete" data-key="' + i + '"></i></td></tr>';
      }).join('');
      if (!bodyRows) bodyRows = '<tr><td colspan="12" class="empty-cell">There are no records to show</td></tr>';
      var totalCost = 0, totalAccum = 0, totalBook = 0, totalMonthly = 0;
      rows.forEach(function (a) { var c = assetCalc(a); totalCost += Number(a.cost) || 0; totalAccum += c.accum; totalBook += c.book; totalMonthly += a.active !== false ? c.monthly : 0; });
      var body = '<div class="filter-row" style="margin-bottom:8px"><span class="small-muted">Periode ' + esc(D.periode.charbln + ' ' + D.periode.charthn) +
        ' — penyusutan garis lurus per bulan, per tanggal ' + ref + '. Post Depreciation membuat jurnal otomatis (grup DEPRESIASI).</span></div>' +
        '<div class="table-wrap"><table class="grid"><thead><tr>' +
        th('Code', false, false) + th('Asset Name', false, false) + th('Purchase Date', false, false) + th('Cost', true, false) + th('Salvage', true, false) +
        th('Life (bln)', true, false) + th('Monthly Dep.', true, false) + th('Accumulated', true, false) + th('Book Value', true, false) +
        th('Status', false, false) + th('Posted', false, false) + th('Action', false, false) +
        '</tr></thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Cost ' + fmt(totalCost) + ' &nbsp;|&nbsp; Accumulated ' + fmt(totalAccum) + ' &nbsp;|&nbsp; Book Value ' + fmt(totalBook) +
        ' &nbsp;|&nbsp; Penyusutan / bulan ' + fmt(totalMonthly) + '</span><span></span></div>';
      return card('Aset Tetap & Penyusutan', actions, body, { tight: true });
    }
  };
  ERP.actions['asset-add'] = function () {
    S._assetEdit = null;
    assetModal({ date: periodeEnd(), life: 60, cost: 0, salvage: 0, active: true }, null);
  };
  ERP.actions['asset-edit'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var a = S.assets.rows[idx];
    if (!a) return;
    S._assetEdit = idx;
    assetModal(a, idx);
  };
  ERP.actions['asset-save'] = function (el) {
    var code = String(val('as-code', '')).trim();
    var name = String(val('as-name', '')).trim();
    if (!code || !name) { ERP.toast('Asset Code dan Asset Name wajib diisi.', 'error'); return; }
    var data = {
      code: code, name: name, date: String(val('as-date', periodeEnd())).slice(0, 10),
      cost: Number(val('as-cost', '0')) || 0, salvage: Number(val('as-salvage', '0')) || 0,
      life: parseInt(val('as-life', '0'), 10) || 0,
      acc: String(val('as-acc', '')).trim(), accum: String(val('as-accum', '')).trim(), exp: String(val('as-exp', '')).trim(),
      active: !!(document.getElementById('as-active') || {}).checked
    };
    if (!data.acc || !data.accum || !data.exp) { ERP.toast('Isi kode akun Asset, Accum. Depreciation, dan Depreciation Expense.', 'error'); return; }
    var keyAttr = el.getAttribute('data-key');
    if (keyAttr != null && keyAttr !== '') {
      var idx = parseInt(keyAttr, 10);
      var old = S.assets.rows[idx] || {};
      data.posted = old.posted || [];
      S.assets.rows[idx] = data;
      ERP.toast('Aset tetap diupdate.', 'success');
    } else {
      data.posted = [];
      S.assets.rows.unshift(data);
      ERP.toast('Aset tetap disimpan.', 'success');
    }
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['asset-delete'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var a = S.assets.rows[idx];
    if (!a) return;
    ERP.openModal('Delete Aset Tetap', '<p style="margin:0">Hapus aset <b>' + esc(a.code + ' | ' + a.name) + '</b>?</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-danger', 'fa-trash', 'Delete', 'asset-delete-do', 'data-key="' + idx + '"'));
  };
  ERP.actions['asset-delete-do'] = function (el) {
    S.assets.rows.splice(parseInt(el.getAttribute('data-key'), 10), 1);
    ERP.closeModal(); ERP.toast('Aset tetap dihapus.', 'success'); ERP.rerender();
  };
  ERP.actions['asset-post'] = function () {
    var ym = ymKey(), ref = periodeEnd();
    var count = 0, total = 0;
    S.assets.rows.forEach(function (a) {
      if (a.active === false) return;
      var c = assetCalc(a);
      if (c.monthly <= 0.005) return;
      a.posted = a.posted || [];
      if (a.posted.indexOf(ym) >= 0) return;
      var nomor = 'DEP/' + ym + '/' + a.code;
      if (S.buku.some(function (r) { return r.nomor === nomor; })) { a.posted.push(ym); return; }
      if (!a.exp || !a.accum) return;
      var uraian = 'Penyusutan ' + a.name + ' ' + ym;
      S.buku.unshift({
        nomor: nomor, tanggal: ref + 'T00:00:00.000Z', kodeacc: a.accum, namaacc: coaName(a.accum) || a.accum,
        uraian: uraian, reff: a.code, debit: 0, credit: c.monthly, kodejurnal: 'DEPRESIASI',
        createby: ERP.user.username, proj: '', budget: '', dept: ''
      });
      S.buku.unshift({
        nomor: nomor, tanggal: ref + 'T00:00:00.000Z', kodeacc: a.exp, namaacc: coaName(a.exp) || a.exp,
        uraian: uraian, reff: a.code, debit: c.monthly, credit: 0, kodejurnal: 'DEPRESIASI',
        createby: ERP.user.username, proj: '', budget: '', dept: ''
      });
      a.posted.push(ym);
      count++; total += c.monthly;
    });
    if (!count) { ERP.toast('Tidak ada penyusutan baru untuk diposting di periode ' + ym + '.', 'error'); return; }
    ERP.toast(count + ' aset diposting. Total penyusutan ' + fmt(total) + ' (grup DEPRESIASI).', 'success');
    ERP.rerender();
  };
  ERP.actions['asset-export'] = function () {
    var ref = periodeEnd(), ym = ymKey();
    ERP.exportXlsx('aset_tetap.xlsx', 'Aset Tetap',
      ['Code', 'Asset Name', 'Purchase Date', 'Cost', 'Salvage', 'Life (months)', 'Monthly Dep.', 'Accumulated', 'Book Value', 'Status', 'Posted ' + ym],
      S.assets.rows.map(function (a) {
        var c = assetCalc(a);
        return [a.code, a.name, String(a.date || '').slice(0, 10), Number(a.cost) || 0, Number(a.salvage) || 0, Number(a.life) || 0, c.monthly, c.accum, c.book,
          a.active !== false ? 'Aktif' : 'Nonaktif', (a.posted || []).indexOf(ym) >= 0 ? 'Y' : 'N'];
      }));
    return ref;
  };

  // =========================================================
  // REKAP PAJAK (PPN)
  // =========================================================
  function taxMonths() {
    var year = String(D.periode.numthn);
    var out = MNAMES.map(function (m) { return { label: m + ' ' + year, masuk: 0, keluar: 0 }; });
    S.buku.forEach(function (r) {
      var d = ERP.wibDate(r.tanggal);
      if (!d || d.slice(0, 4) !== year) return;
      var m = parseInt(d.slice(5, 7), 10);
      if (!m || m < 1 || m > 12) return;
      var code = String(r.kodeacc || '');
      if (/^1160/.test(code)) out[m - 1].masuk += (Number(r.debit) || 0) - (Number(r.credit) || 0);
      else if (/^212001/.test(code)) out[m - 1].keluar += (Number(r.credit) || 0) - (Number(r.debit) || 0);
    });
    return out;
  }
  function taxTrx() {
    var list = [];
    S.buku.forEach(function (r) {
      var code = String(r.kodeacc || '');
      if (/^1160/.test(code) || /^212001/.test(code)) list.push(r);
    });
    return list;
  }
  ERP.routes['tax'] = {
    render: function () {
      var months = taxMonths();
      var masukTb = tbRow('116002') || { akhir: 0 };
      var keluarTb = tbRow('212001') || { akhir: 0 };
      var selisih = (Number(keluarTb.akhir) || 0) - (Number(masukTb.akhir) || 0);
      var actions = btn('btn-primary', 'fa-file-excel-o', 'Export', 'tax-export') + btn('btn-primary', 'fa-print', 'Print', 'print') +
        btn('btn-danger', 'fa-times', 'Close', 'close');
      var totIn = 0, totOut = 0;
      var monthRows = months.map(function (m) {
        var net = m.keluar - m.masuk;
        totIn += m.masuk; totOut += m.keluar;
        var status = Math.abs(net) < 0.005 ? '-' : (net < 0 ? 'Lebih bayar' : 'Kurang bayar');
        return '<tr><td>' + esc(m.label) + '</td><td class="right">' + fmt(m.masuk) + '</td><td class="right">' + fmt(m.keluar) + '</td>' +
          '<td class="right">' + fmt(net) + '</td><td>' + status + '</td></tr>';
      }).join('');
      monthRows += '<tr class="total-row"><td class="right">TOTAL</td><td class="right">' + fmt(totIn) + '</td><td class="right">' + fmt(totOut) + '</td>' +
        '<td class="right">' + fmt(totOut - totIn) + '</td><td></td></tr>';
      var trxRows = taxTrx().map(function (r) {
        return '<tr><td>' + esc(ERP.fmtDateLong(r.tanggal)) + '</td><td>' + esc(r.nomor) + '</td><td>' + esc(r.kodeacc + ' | ' + r.namaacc) + '</td>' +
          '<td>' + esc(r.uraian) + '</td><td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td></tr>';
      }).join('') || '<tr><td colspan="6" class="empty-cell">There are no PPN transactions in the journal.</td></tr>';
      var body = '<div class="kpi-grid">' +
        '<div class="kpi-card"><div class="kpi-label">PPN Masukan (Saldo)</div><div class="kpi-val">' + fmt(masukTb.akhir) + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">PPN Keluaran (Saldo)</div><div class="kpi-val">' + fmt(keluarTb.akhir) + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Kurang / (Lebih) Bayar</div><div class="kpi-val ' + (selisih > 0 ? 'neg' : 'pos') + '">' + fmt(selisih) + '</div></div>' +
        '</div>' +
        '<div class="section-title">Rekap PPN per Bulan (dari Jurnal Efective ' + esc(D.periode.charthn) + ')</div>' +
        '<div class="table-wrap"><table class="grid"><thead><tr>' + th('Bulan', false, false) + th('PPN Masukan', true, false) +
        th('PPN Keluaran', true, false) + th('Keluaran - Masukan', true, false) + th('Status', false, false) +
        '</tr></thead><tbody>' + monthRows + '</tbody></table></div>' +
        '<div class="small-muted" style="margin:6px 0 2px">Akun PPN Masukan: 1160xx (mis. 116002). Akun PPN Keluaran: 212001.</div>' +
        '<div class="section-title" style="margin-top:14px">Transaksi PPN di Jurnal (' + taxTrx().length + ')</div>' +
        '<div class="table-wrap"><table class="grid"><thead><tr>' + th('Trx. Date', false, false) + th('JV Number', false, false) +
        th('Account', false, false) + th('Description', false, false) + th('Debit', true, false) + th('Credit', true, false) +
        '</tr></thead><tbody>' + trxRows + '</tbody></table></div>';
      return card('Rekap Pajak — PPN Masukan & Keluaran', actions, body, { tight: true });
    }
  };
  ERP.actions['tax-export'] = function () {
    var months = taxMonths();
    ERP.exportXlsx('rekap_ppn.xlsx', 'Rekap PPN', ['Bulan', 'PPN Masukan', 'PPN Keluaran', 'Keluaran - Masukan', 'Status'],
      months.map(function (m) {
        var net = m.keluar - m.masuk;
        return [m.label, m.masuk, m.keluar, net, Math.abs(net) < 0.005 ? '-' : (net < 0 ? 'Lebih bayar' : 'Kurang bayar')];
      }));
  };

  // =========================================================
  // ANGGARAN VS REALISASI
  // =========================================================
  function budgetAccounts() {
    var q = String(S.budget.q || '').trim().toLowerCase();
    return (D.tb || []).filter(function (r) {
      if (!isLeaf(r.kode) || !/^[45678]/.test(r.kode)) return false;
      if (!(Number(r.debet) || Number(r.kredit))) return false;
      if (q && (r.kode + ' ' + r.nama).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).map(function (r) {
      var isRev = /KREDIT|CREDIT/i.test(r.type || '');
      return { kode: r.kode, nama: r.nama, type: r.type, real: isRev ? (Number(r.kredit) || 0) : (Number(r.debet) || 0) };
    });
  }
  function budgetVal(kode) {
    var v = S.budget.rows[kode];
    return v == null || v === '' ? 0 : Number(v) || 0;
  }
  ERP.routes['budget'] = {
    render: function () {
      var st = S.budget;
      var all = budgetAccounts();
      var pg = ERP.paginate(all, st);
      var actions = btn('btn-primary', 'fa-save', 'Save Anggaran', 'budget-save') + btn('btn-primary', 'fa-file-excel-o', 'Export', 'budget-export') +
        btn('btn-primary', 'fa-print', 'Print', 'print') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Account</span><input class="form-control sm" style="width:240px" id="budget-q" placeholder="kode / nama akun" value="' + esc(st.q || '') + '"></label>' +
        btn('btn-primary btn-sm', 'fa-filter', 'Apply Filter', 'budget-filter') + btn('btn-light btn-sm', 'fa-eraser', 'Clear', 'budget-clear-filter') +
        '<span class="small-muted">Isi kolom Anggaran (boleh dikosongkan). Realisasi diambil dari Trial Balance periode ini.</span></div>';
      var rows = pg.rows.map(function (a) {
        var real = a.real, bud = budgetVal(a.kode);
        var sel = bud - real;
        var pct = bud ? real / bud * 100 : 0;
        var status = !bud ? '<span class="rappel">Belum dianggarkan</span>' : (real > bud ? '<span class="rappel" style="background:#fbe3e1;color:#8c2f27">Over budget</span>' : '<span class="rappel" style="background:#e3f2e3">Dalam anggaran</span>');
        return '<tr><td>' + esc(a.kode) + '</td><td>' + esc(a.nama) + '</td><td>' + esc(a.type) + '</td>' +
          '<td class="right"><input class="form-control sm budget-input" style="width:130px;text-align:right" type="number" step="0.01" data-kode="' + esc(a.kode) + '" value="' + (bud || '') + '"></td>' +
          '<td class="right">' + fmt(real) + '</td><td class="right">' + fmt(sel) + '</td><td class="right">' + (bud ? pct.toFixed(2) : '0.00') + '</td><td>' + status + '</td></tr>';
      }).join('');
      if (!rows) rows = '<tr><td colspan="8" class="empty-cell">There are no records to show</td></tr>';
      var tBud = 0, tReal = 0;
      all.forEach(function (a) { tBud += budgetVal(a.kode); tReal += a.real; });
      var body = filters + '<div class="table-wrap"><table class="grid"><thead><tr>' +
        th('Account Code', false, false) + th('Account Name', false, false) + th('Type', false, false) + th('Anggaran', true, false) +
        th('Realisasi', true, false) + th('Selisih', true, false) + th('Realisasi %', true, false) + th('Status', false, false) +
        '</tr></thead><tbody>' + rows +
        '<tr class="total-row"><td colspan="3" class="right">TOTAL</td><td class="right">' + fmt(tBud) + '</td><td class="right">' + fmt(tReal) + '</td>' +
        '<td class="right">' + fmt(tBud - tReal) + '</td><td class="right">' + (tBud ? (tReal / tBud * 100).toFixed(2) : '0.00') + '</td><td></td></tr>' +
        '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        ERP.pager('budget', pg.page, pg.pages) + '</div>';
      return card('Anggaran vs Realisasi (Akun Pendapatan & Beban)', actions, body, { tight: true });
    },
    mount: function () {
      Array.prototype.forEach.call(document.querySelectorAll('.budget-input'), function (inp) {
        inp.addEventListener('change', function () {
          var k = this.getAttribute('data-kode');
          var v = this.value.trim();
          if (v === '') delete S.budget.rows[k]; else S.budget.rows[k] = Number(v) || 0;
        });
      });
    }
  };
  ERP.actions['budget-filter'] = function () { S.budget.q = val('budget-q', ''); S.budget.page = 1; ERP.rerender(); };
  ERP.actions['budget-clear-filter'] = function () { S.budget.q = ''; S.budget.page = 1; ERP.rerender(); };
  ERP.actions['budget-save'] = function () {
    Array.prototype.forEach.call(document.querySelectorAll('.budget-input'), function (inp) {
      var k = inp.getAttribute('data-kode');
      var v = inp.value.trim();
      if (v === '') delete S.budget.rows[k]; else S.budget.rows[k] = Number(v) || 0;
    });
    ERP.toast('Anggaran disimpan.', 'success');
    ERP.rerender();
  };
  ERP.actions['budget-export'] = function () {
    ERP.exportXlsx('anggaran_vs_realisasi.xlsx', 'Anggaran', ['Account Code', 'Account Name', 'Type', 'Anggaran', 'Realisasi', 'Selisih', 'Realisasi %', 'Status'],
      budgetAccounts().map(function (a) {
        var bud = budgetVal(a.kode), real = a.real;
        return [a.kode, a.nama, a.type, bud, real, bud - real, bud ? Number((real / bud * 100).toFixed(2)) : 0,
          !bud ? 'Belum dianggarkan' : (real > bud ? 'Over budget' : 'Dalam anggaran')];
      }));
  };

  // =========================================================
  // USER & ACCESS
  // =========================================================
  function userModal(u, idx) {
    var isEdit = idx != null;
    ERP.openModal((isEdit ? 'Edit' : 'Add') + ' User',
      '<div class="form-grid">' +
      '<label>Username</label><input class="form-control" id="ux-username" value="' + esc(u.username || '') + '"' + (isEdit ? ' disabled' : '') + '>' +
      '<label>Full Name</label><input class="form-control" id="ux-fullname" value="' + esc(u.full_name || '') + '">' +
      '<label>Password</label><input class="form-control" id="ux-password" value="' + esc(u.password || '') + '">' +
      '<label>Role</label><select class="form-control" id="ux-role">' +
        ['admin', 'editor', 'viewer'].map(function (r) { return '<option' + ((u.role || 'editor') === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') +
      '</select>' +
      '<label>Active</label><label style="font-weight:400"><input type="checkbox" id="ux-active"' + (u.active !== false ? ' checked' : '') + '> Bisa login</label>' +
      '</div><div class="small-muted" style="margin-top:10px;line-height:1.6">admin: kelola user + semua aksi. editor: semua transaksi & master. viewer: hanya lihat (read-only).</div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'user-save', isEdit ? 'data-key="' + idx + '"' : ''));
  }
  ERP.routes['users'] = {
    render: function () {
      var actions = btn('btn-primary', '', 'Add', 'user-add') + btn('btn-danger', 'fa-times', 'Close', 'close');
      if (ERP.role !== 'admin') {
        return card('User & Access', actions, '<p style="margin:0">Hanya user dengan role <b>admin</b> yang bisa mengelola user. Role kamu sekarang: <b>' + esc(ERP.role) + '</b>.</p>');
      }
      var rows = (S.users || []).map(function (u, i) {
        var self = u.username === ERP.user.username;
        return '<tr><td>' + esc(u.username) + (self ? ' <span class="rappel">(kamu)</span>' : '') + '</td><td>' + esc(u.full_name) + '</td>' +
          '<td>' + esc(u.role) + '</td><td>' + (u.active !== false ? 'Aktif' : 'Nonaktif') + '</td>' +
          '<td class="center"><i class="fa fa-pencil icon-act" data-act="user-edit" data-key="' + i + '"></i>| ' +
          (self ? '' : '<i class="fa fa-trash icon-act danger" data-act="user-delete" data-key="' + i + '"></i>') + '</td></tr>';
      }).join('');
      var body = '<div class="small-muted" style="margin-bottom:8px">Login contoh: pandji / 123456 (admin), dewiutari / 123456 (editor), viewer / 123456 (read-only). Data user disimpan di browser ini.</div>' +
        '<div class="table-wrap"><table class="grid"><thead><tr>' +
        th('Username', false, false) + th('Full Name', false, false) + th('Role', false, false) + th('Status', false, false) + th('Action', false, false) +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>';
      return card('User & Access', actions, body, { tight: true });
    }
  };
  ERP.actions['user-add'] = function () { userModal({ role: 'editor', active: true }, null); };
  ERP.actions['user-edit'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var u = S.users[idx];
    if (u) userModal(u, idx);
  };
  ERP.actions['user-save'] = function (el) {
    var key = el.getAttribute('data-key');
    var isEdit = key != null && key !== '';
    var username = isEdit ? S.users[parseInt(key, 10)].username : String(val('ux-username', '')).trim();
    var fullname = String(val('ux-fullname', '')).trim();
    var password = String(val('ux-password', ''));
    var role = val('ux-role', 'editor');
    var active = !!(document.getElementById('ux-active') || {}).checked;
    if (!username || !fullname || !password) { ERP.toast('Username, Full Name, dan Password wajib diisi.', 'error'); return; }
    if (!isEdit && S.users.some(function (x) { return x.username === username; })) { ERP.toast('Username sudah dipakai.', 'error'); return; }
    var data = { username: username, full_name: fullname, password: password, role: role, active: active };
    if (isEdit) {
      var idx = parseInt(key, 10);
      S.users[idx] = Object.assign({}, S.users[idx], data);
      ERP.toast('User diupdate.', 'success');
    } else {
      S.users.push(data);
      ERP.toast('User ditambahkan.', 'success');
    }
    ERP.closeModal();
    ERP.syncUser();
    ERP.rerender();
  };
  ERP.actions['user-delete'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var u = S.users[idx];
    if (!u) return;
    if (u.username === ERP.user.username) { ERP.toast('Tidak bisa menghapus user yang sedang login.', 'error'); return; }
    ERP.openModal('Delete User', '<p style="margin:0">Hapus user <b>' + esc(u.username) + '</b>?</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-danger', 'fa-trash', 'Delete', 'user-delete-do', 'data-key="' + idx + '"'));
  };
  ERP.actions['user-delete-do'] = function (el) {
    S.users.splice(parseInt(el.getAttribute('data-key'), 10), 1);
    ERP.closeModal(); ERP.toast('User dihapus.', 'success'); ERP.rerender();
  };

  // =========================================================
  // BACKUP, RESTORE & AUDIT TRAIL
  // =========================================================
  function wibDateTime(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) return String(iso || '');
    return new Date(t + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  }
  ERP.routes['backup'] = {
    render: function () {
      var actions = btn('btn-danger', 'fa-times', 'Close', 'close');
      var audit = (S.audit || []).slice(0, 150);
      var auditRows = audit.map(function (a) {
        return '<tr><td>' + esc(wibDateTime(a.t)) + '</td><td>' + esc(a.u) + '</td><td>' + esc(a.p) + '</td><td>' + esc(a.a) + '</td></tr>';
      }).join('');
      if (!auditRows) auditRows = '<tr><td colspan="4" class="empty-cell">There are no records to show</td></tr>';
      var body = '<div class="section-title">Backup &amp; Restore Data</div>' +
        '<p class="small-muted" style="margin:0 0 10px;line-height:1.6">Semua data Accounting di clone ini tersimpan di localStorage browser. Unduh file JSON sebagai cadangan, lalu Restore di browser/perangkat lain. Reset menghapus data lokal dan kembali ke data demo awal.</p>' +
        '<div class="filter-row" style="margin-bottom:14px">' +
        btn('btn-primary', 'fa-download', 'Download Backup (JSON)', 'backup-download') +
        '<input type="file" id="backup-file" accept=".json,application/json" class="form-control" style="width:270px;height:auto;padding:5px">' +
        btn('btn-success', 'fa-upload', 'Restore', 'backup-restore-do') +
        btn('btn-danger', 'fa-undo', 'Reset Demo Data', 'backup-reset') +
        '</div>' +
        '<div class="section-title">Audit Trail (' + (S.audit || []).length + ' aksi terakhir, max 300)</div>' +
        '<div class="table-wrap"><table class="grid"><thead><tr>' +
        th('Waktu (WIB)', false, false) + th('User', false, false) + th('Halaman', false, false) + th('Aksi', false, false) +
        '</tr></thead><tbody>' + auditRows + '</tbody></table></div>';
      return card('Backup, Restore & Audit Trail', actions, body, { tight: true });
    }
  };
  ERP.actions['backup-download'] = function () {
    var txt = ERP.backupJson();
    var blob = new Blob([txt], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'finara_backup_' + periodeEnd() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    ERP.toast('Backup diunduh.', 'success');
  };
  ERP.actions['backup-restore-do'] = function () {
    var f = document.getElementById('backup-file');
    if (!f || !f.files || !f.files.length) { ERP.toast('Pilih file backup .json dulu.', 'error'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      try {
        ERP.restoreFromJson(String(rd.result || ''));
        ERP.toast('Backup berhasil direstore.', 'success');
        ERP.rerender();
      } catch (e) {
        ERP.toast('Gagal restore: ' + e.message, 'error');
      }
    };
    rd.onerror = function () { ERP.toast('Gagal membaca file backup.', 'error'); };
    rd.readAsText(f.files[0]);
  };
  ERP.actions['backup-reset'] = function () {
    ERP.openModal('Reset Demo Data', '<p style="margin:0">Hapus semua perubahan lokal (jurnal, master, user, anggaran, audit) dan kembali ke data demo awal?</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-danger', 'fa-undo', 'Reset', 'backup-reset-do'));
  };
  ERP.actions['backup-reset-do'] = function () {
    ERP.resetDemo();
    ERP.closeModal();
    location.reload();
  };
})();
