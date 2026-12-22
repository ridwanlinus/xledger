(function () {
  'use strict';

  var ERP = window.ERP;
  var D = ERP.data;
  var S = ERP.state;
  var esc = ERP.esc, fmt = ERP.fmt, btn = ERP.btn, card = ERP.card, th = ERP.th;

  var MNAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

  function biData() {
    var rows = D.is.summary.rows;
    var revenue = 0, otherInc = 0, expenses = 0;
    rows.forEach(function (r) {
      var v = Number(r.total) || 0;
      if (/pendapatan lain/i.test(r.name)) otherInc += v;
      else if (/pendapatan/i.test(r.name)) revenue += v;
      else if (/profit|loss/i.test(r.name)) { /* skip */ }
      else expenses += v;
    });
    var profit = revenue + otherInc - expenses;

    var kas = 0, piutang = 0, hutang = 0, aset = 0, liab = 0, ekuitas = 0;
    var bankRows = [], bebanMap = {};
    (D.tb || []).forEach(function (r) {
      if (!isLeaf(r.kode)) return;
      var v = Number(r.akhir) || 0;
      var cls = String(r.kode).charAt(0);
      if (cls === '1') aset += v;
      else if (cls === '2') liab += v;
      else if (cls === '3') ekuitas += v;
      if (/^11(01|02)/.test(r.kode)) { kas += v; bankRows.push({ kode: r.kode, nama: r.nama, val: v }); }
      if (/^[5678]/.test(String(r.kode)) && Math.abs(v) > 0) {
        bebanMap[r.kode] = { kode: r.kode, nama: r.nama, val: Math.abs(v) };
      }
    });
    var piu = (D.tb || []).filter(function (r) { return /piutang usaha/i.test(r.nama); });
    piu.filter(function (r) {
      return !piu.some(function (o) { return o !== r && String(r.kode).indexOf(String(o.kode)) === 0; });
    }).forEach(function (r) { piutang += Number(r.akhir) || 0; });
    (D.tb || []).forEach(function (r) {
      if (/hutang (dagang|usaha)/i.test(r.nama) && isLeaf(r.kode)) hutang += Number(r.akhir) || 0;
    });
    var beban = Object.keys(bebanMap).map(function (k) { return bebanMap[k]; });
    beban.sort(function (a, b) { return b.val - a.val; });
    bankRows.sort(function (a, b) { return b.val - a.val; });

    var revRow = rows.filter(function (r) { return /^pendapatan$/i.test(r.name.trim()); })[0];
    var expRows = rows.filter(function (r) { return !/pendapatan|profit|loss/i.test(r.name); });
    var months = MNAMES.map(function (m, i) {
      var rv = revRow && revRow.vals[i] ? Number(revRow.vals[i]) || 0 : 0;
      var ex = 0;
      expRows.forEach(function (r) { ex += Number(r.vals[i]) || 0; });
      return { label: m, rev: rv, exp: ex };
    });

    var pm = {};
    S.buku.forEach(function (r) {
      if (!ERP.wibDate(r.tanggal)) return;
      var key = String(r.proj || '').trim() || 'Tanpa Project';
      if (!pm[key]) pm[key] = { name: key, rev: 0, cost: 0 };
      var acc = String(r.kodeacc || '');
      var dr = Number(r.debit) || 0, cr = Number(r.credit) || 0;
      if (acc.charAt(0) === '4') pm[key].rev += cr - dr;
      else if (/^[5678]/.test(acc)) pm[key].cost += dr - cr;
    });
    var projects = Object.keys(pm).map(function (k) { return pm[k]; });
    projects.sort(function (a, b) { return (b.rev - b.cost) - (a.rev - a.cost); });

    return {
      revenue: revenue, otherInc: otherInc, expenses: expenses, profit: profit,
      kas: kas, piutang: piutang, hutang: hutang, aset: aset, liab: liab, ekuitas: ekuitas,
      bank: bankRows, beban: beban, months: months, projects: projects
    };
  }

  function kpi(label, value, cls) {
    return '<div class="kpi-card"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-val ' + (cls || '') + '">' + fmt(value) + '</div></div>';
  }

  function hbar(label, value, max, extra) {
    var pct = max ? Math.max(1, Math.round(value / max * 100)) : 0;
    return '<div class="bi-bar-row"><div class="bi-bar-head"><span>' + esc(label) + '</span><strong>' + fmt(value) + '</strong></div>' +
      '<div class="bi-bar-track"><div class="bi-bar-fill" style="width:' + pct + '%"></div></div>' +
      (extra ? '<div class="bi-bar-sub">' + esc(extra) + '</div>' : '') + '</div>';
  }

  ERP.routes['bi'] = {
    render: function () {
      var d = biData();
      var actions = btn('btn-light', 'fa-refresh', 'Reload', 'dash-reload') + btn('btn-light', 'fa-print', 'Print', 'print');
      var maxVal = 0;
      d.months.forEach(function (m) { maxVal = Math.max(maxVal, m.rev, m.exp); });
      var chart = d.months.map(function (m) {
        var hr = maxVal ? Math.round(m.rev / maxVal * 110) : 0;
        var he = maxVal ? Math.round(m.exp / maxVal * 110) : 0;
        return '<div class="chart-col" title="' + m.label + ': Pendapatan ' + fmt(m.rev) + ' / Beban ' + fmt(m.exp) + '">' +
          '<div class="chart-bars"><div class="bar rev" style="height:' + Math.max(2, hr) + 'px"></div>' +
          '<div class="bar exp" style="height:' + Math.max(2, he) + 'px"></div></div>' +
          '<div class="chart-lbl">' + m.label + '</div></div>';
      }).join('');

      var topBeban = d.beban.slice(0, 7);
      var maxBeban = topBeban.length ? topBeban[0].val : 0;
      var bebanHtml = topBeban.map(function (b) {
        var share = d.expenses ? (b.val / d.expenses * 100).toFixed(1) + '% dari beban' : '';
        return hbar(b.kode + ' · ' + b.nama, b.val, maxBeban, share);
      }).join('') || '<div class="small-muted">Tidak ada data beban.</div>';

      var projRows = d.projects.slice(0, 7).map(function (p) {
        var pr = p.rev - p.cost;
        return '<tr><td>' + esc(p.name) + '</td><td class="right">' + fmt(p.rev) + '</td><td class="right">' + fmt(p.cost) + '</td>' +
          '<td class="right" style="color:' + (pr < 0 ? 'var(--danger)' : 'var(--success)') + '">' + fmt(pr) + '</td></tr>';
      }).join('') || '<tr><td colspan="4" class="empty-cell">There are no records to show</td></tr>';

      var bankHtml = d.bank.slice(0, 6).map(function (b) {
        return '<tr><td>' + esc(b.kode) + '</td><td>' + esc(b.nama) + '</td><td class="right">' + fmt(b.val) + '</td></tr>';
      }).join('') || '<tr><td colspan="3" class="empty-cell">There are no records to show</td></tr>';

      var recent = S.buku.slice(0, 7).map(function (r) {
        return '<tr><td>' + esc(ERP.fmtDateLong(r.tanggal)) + '</td><td>' + esc(r.nomor) + '</td>' +
          '<td>' + esc(r.uraian) + '</td><td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="empty-cell">There are no records to show</td></tr>';

      var body = '<div class="kpi-grid">' +
        kpi('Pendapatan', d.revenue, 'pos') + kpi('Beban', d.expenses, 'neg') +
        kpi('Laba / (Rugi) Bersih', d.profit, d.profit < 0 ? 'neg' : 'pos') +
        kpi('Kas & Bank', d.kas) + kpi('Piutang Usaha', d.piutang) + kpi('Hutang Usaha', d.hutang) +
        '</div>' +
        '<div class="bi-row">' +
          '<div class="bi-tile bi-span2"><div class="bi-tile-title">Pendapatan vs Beban per Bulan (2026) <span class="bi-legend"><span class="chart-dot rev"></span> Pendapatan <span class="chart-dot exp"></span> Beban</span></div>' +
          '<div class="chart">' + chart + '</div></div>' +
        '</div>' +
        '<div class="bi-row">' +
          '<div class="bi-tile"><div class="bi-tile-title">Beban Terbesar</div>' + bebanHtml + '</div>' +
          '<div class="bi-tile"><div class="bi-tile-title">Posisi Keuangan</div>' +
            hbar('Total Aset', d.aset, Math.max(d.aset, d.liab + d.ekuitas, 1)) +
            hbar('Total Liabilitas', d.liab, Math.max(d.aset, d.liab + d.ekuitas, 1)) +
            hbar('Total Ekuitas', d.ekuitas, Math.max(d.aset, d.liab + d.ekuitas, 1)) +
          '</div>' +
        '</div>' +
        '<div class="bi-row">' +
          '<div class="bi-tile"><div class="bi-tile-title">Laba per Project</div><div class="table-wrap"><table class="grid"><thead><tr>' +
            th('Project', false, false) + th('Pendapatan', true, false) + th('Biaya', true, false) + th('Laba/(Rugi)', true, false) +
            '</tr></thead><tbody>' + projRows + '</tbody></table></div></div>' +
          '<div class="bi-tile"><div class="bi-tile-title">Saldo Kas &amp; Bank</div><div class="table-wrap"><table class="grid"><thead><tr>' +
            th('Account Code', false, false) + th('Account Name', false, false) + th('Saldo', true, false) +
            '</tr></thead><tbody>' + bankHtml + '</tbody></table></div></div>' +
        '</div>' +
        '<div class="bi-row">' +
          '<div class="bi-tile bi-span2"><div class="bi-tile-title">Jurnal Terbaru</div><div class="table-wrap"><table class="grid"><thead><tr>' +
            th('Date', false, false) + th('JV Number', false, false) + th('Description', false, false) + th('Debit', true, false) + th('Credit', true, false) +
            '</tr></thead><tbody>' + recent + '</tbody></table></div></div>' +
        '</div>' +
        '<div class="bi-links">' +
          '<a class="btn btn-light" href="#/accounting/cash-bank"><i class="fa fa-bank"></i> Buku Kas &amp; Bank</a>' +
          '<a class="btn btn-light" href="#/accounting/ar-ap"><i class="fa fa-clock-o"></i> Aging Piutang &amp; Hutang</a>' +
          '<a class="btn btn-light" href="#/accounting/income-statement"><i class="fa fa-line-chart"></i> Income Statement</a>' +
          '<a class="btn btn-light" href="#/accounting/trial-balance"><i class="fa fa-balance-scale"></i> Trial Balance</a>' +
        '</div>';
      return card('Report Summary — ' + esc(D.periode.charbln + ' ' + D.periode.charthn), actions,
        '<div class="bi-report">' + body + '</div>', { tight: true });
    }
  };
})();
