(function () {
  'use strict';

  var ERP = window.ERP;
  var D = ERP.data;
  var S = ERP.state;
  var esc = ERP.esc, fmt = ERP.fmt, btn = ERP.btn, card = ERP.card, th = ERP.th;

  function val(id, fallback) {
    var el = document.getElementById(id);
    return el ? el.value : (fallback || '');
  }
  function checked(id, fallback) {
    var el = document.getElementById(id);
    return el ? el.checked : fallback;
  }
  function periodInputs(prefix, st) {
    return '<label class="fld"><span class="lbl">Periode Date</span>' +
      '<input class="form-control green" style="width:130px" id="' + prefix + '-from" value="' + esc(st.from) + '"></label>' +
      '<span class="lbl">until</span>' +
      '<input class="form-control green" style="width:130px" id="' + prefix + '-to" value="' + esc(st.to) + '"></label>';
  }
  function layoutSelect(id, options, current, placehold) {
    var opts = (options || []).map(function (o) {
      var v = typeof o === 'string' ? o : (o.text || o.value);
      return '<option value="' + esc(v) + '"' + (v === current ? ' selected' : '') + '>' + esc(v) + '</option>';
    }).join('');
    return '<select class="form-control green" style="width:220px" id="' + id + '">' + opts + '</select>';
  }

  // Generic account picker. cb receives "code | name".
  function pickAccountModal(cb) {
    var opts = D.coaOptions.map(function (a) {
      return '<div class="acct-opt" data-val="' + esc(a.kode + ' | ' + a.nama) + '" data-search="' + esc((a.kode + ' ' + a.nama).toLowerCase()) + '" style="padding:6px 10px;cursor:pointer;border-bottom:1px solid #eee;font-size:12.5px"><b>' + esc(a.kode) + '</b> &nbsp; ' + esc(a.nama) + '</div>';
    }).join('');
    ERP.openModal('Select Account',
      '<input class="form-control" id="acct-search" placeholder="Search account..." style="margin-bottom:10px">' +
      '<div id="acct-list" style="max-height:340px;overflow-y:auto;border:1px solid #e1e4e8">' + opts + '</div>', '');
    var list = document.getElementById('acct-list');
    document.getElementById('acct-search').addEventListener('input', function () {
      var q = this.value.toLowerCase();
      Array.prototype.forEach.call(list.children, function (d) {
        d.style.display = d.getAttribute('data-search').indexOf(q) >= 0 ? '' : 'none';
      });
    });
    list.addEventListener('click', function (e) {
      var opt = e.target.closest('.acct-opt');
      if (!opt) return;
      cb(opt.getAttribute('data-val'));
      ERP.closeModal();
    });
  }
  function bindAccountPickers(map) {
    Object.keys(map).forEach(function (act) {
      ERP.actions[act] = function () {
        pickAccountModal(function (v) {
          var el = document.getElementById(map[act]);
          if (el) el.value = v;
        });
      };
    });
  }
  bindAccountPickers({
    'gl-pick-acc': 'gl-acc',
    'gl-pick-acc-to': 'gl-acc-to',
    'tb-pick-acc': 'tb-acc-from',
    'tb-pick-acc-to': 'tb-acc-to',
    'dimd-pick-acc': 'dimd-acc',
    'pnld-pick-dimval': 'pnld-dimval'
  });

  // ---------------- General Ledger ----------------
  ERP.routes['general-ledger'] = {
    render: function () {
      var st = S.gl;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'gl-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'gl-export') + btn('btn-danger', 'fa-times', 'Close', 'close');

      var rows = [];
      if (st.processed) {
        rows = D.gl.map(function (r, i) { return Object.assign({}, r, { _i: i }); }).filter(function (r) {
          if (st.account) {
            var code = st.account.split('|')[0].trim();
            if (r.kode.indexOf(code) !== 0) return false;
          }
          if (st.accTo) {
            var to = st.accTo.split('|')[0].trim();
            if (r.kode > to) return false;
          }
          if (st.noZero && r.debit === 0 && r.credit === 0) return false;
          var exList = String(st.excludeAccText || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return !!x; });
          for (var e = 0; e < exList.length; e++) { if (String(r.kode).indexOf(exList[e]) === 0) return false; }
          return true;
        });
      }
      var pg = ERP.paginate(rows, st);

      var filters = '<div class="filter-row" style="margin-bottom:6px">' + periodInputs('gl', st) +
        '<label class="fld"><span class="lbl">Account</span><input class="form-control" style="width:255px;background:#e9ecef" id="gl-acc" value="' + esc(st.account) + '">' +
        '<button type="button" class="btn btn-secondary" data-act="gl-pick-acc" style="border-radius:0 3px 3px 0;margin-left:-1px"><i class="fa fa-search"></i></button></label>' +
        '<span class="lbl">until</span><input class="form-control" style="width:150px;background:#e9ecef" id="gl-acc-to" value="' + esc(st.accTo) + '">' +
        '<button type="button" class="btn btn-secondary" data-act="gl-pick-acc-to"><i class="fa fa-search"></i></button>' +
        '<label class="fld"><input type="checkbox" id="gl-withdim"' + (st.withDim ? ' checked' : '') + '> With Dimension</label>' +
        '</div><div class="filter-row" style="margin-bottom:6px;padding-left:430px">' +
        '<label class="fld"><span class="lbl">Exclude Account</span><input class="form-control" style="width:190px" id="gl-exclude" placeholder="mis. 1101, 6501" value="' + esc(st.excludeAccText || '') + '"></label>' +
        '<label class="fld"><input type="checkbox" id="gl-nozero"' + (st.noZero ? ' checked' : '') + '> No Balance &amp; No Transaction</label></div>';

      var head = '<tr>' + th('Trx. Date', false) + th('Trx. Number', false) + th('Description', false, false) + th('Create By', false) +
        th('Debit (LCY)', false) + th('Credit (LCY)', false) + th('End Balance (LCY)', false) + th('Project', false) + th('Budget Item', false) + th('Departement', false) + '</tr>';
      var bodyRows = pg.rows.map(function (r) {
        return '<tr class="clickable-row" data-act="gl-row" data-key="' + r._i + '" title="Click to open transaction detail">' +
          '<td>' + esc(r.tgl) + '</td><td><a href="javascript:void(0)" class="jv-link" data-act="gl-preview" data-key="' + r._i + '" title="Preview JV as PDF">' + esc(r.jv) + '</a></td><td>' + esc(r.uraian) + '</td><td>' + esc(r.createby) + '</td>' +
          '<td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td><td class="right">' + fmt(r.akhir) + '</td>' +
          '<td>' + esc(r.proj) + '</td><td>' + esc(r.budget) + '</td><td>' + esc(r.dept) + '</td></tr>';
      }).join('');

      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="filter-toggle"><button type="button" class="btn btn-sm btn-outline" style="border-radius:12px" data-act="gl-toggle-filter">' +
        '<i class="fa fa-toggle-' + (st.showFilter ? 'on' : 'off') + '"></i> Show Filter</button>' +
        '<div style="margin-left:auto;display:flex;align-items:center;gap:10px;flex-wrap:wrap">Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total +
        ', limit per page : <input class="form-control sm" style="width:64px" value="' + st.limit + '" id="gl-limit">' + ERP.pager('gl', pg.page, pg.pages) + '</div></div>';
      return card('Report General Ledger', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('gl-limit');
      if (lim) lim.addEventListener('change', function () { var v = parseInt(this.value, 10); if (v > 0) { S.gl.limit = v; S.gl.page = 1; ERP.rerender(); } });
    }
  };
  ERP.actions['gl-process'] = function () {
    var st = S.gl;
    st.from = val('gl-from', st.from); st.to = val('gl-to', st.to);
    st.account = val('gl-acc', st.account); st.accTo = val('gl-acc-to', st.accTo);
    st.withDim = checked('gl-withdim', st.withDim); st.noZero = checked('gl-nozero', st.noZero);
    st.excludeAccText = val('gl-exclude', st.excludeAccText || '');
    st.processed = true; st.page = 1; ERP.rerender();
  };
  ERP.actions['gl-toggle-filter'] = function () { S.gl.showFilter = !S.gl.showFilter; ERP.rerender(); };
  function findBookRow(row) {
    if (!row || !row.jv) return null;
    for (var i = 0; i < S.buku.length; i++) {
      var r = S.buku[i];
      if (r.nomor === row.jv && r.kodeacc === row.kode &&
        Math.abs((Number(r.debit) || 0) - (Number(row.debit) || 0)) < 0.005 &&
        Math.abs((Number(r.credit) || 0) - (Number(row.credit) || 0)) < 0.005) return r;
    }
    return null;
  }
  ERP.actions['gl-preview'] = function (el, e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var row = D.gl[parseInt(el.getAttribute('data-key'), 10)];
    if (!row) return;
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(row.tgl || ''));
    var iso = m ? m[3] + '-' + m[2] + '-' + m[1] : '';
    ERP.openJvPreview(row.jv, iso);
  };
  ERP.actions['gl-row'] = function (el) {
    var glIdx = parseInt(el.getAttribute('data-key'), 10);
    var row = D.gl[glIdx];
    if (!row) return;
    var dm = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(row.tgl || ''));
    var iso = dm ? dm[3] + '-' + dm[2] + '-' + dm[1] : '';
    var html = '<div class="form-grid">' +
      '<label>Trx. Date</label><div>' + esc(row.tgl) + '</div>' +
      '<label>Trx. Number</label><div><a href="javascript:void(0)" class="jv-link" data-act="gl-detail-preview" data-jv="' + esc(row.jv) + '" data-date="' + esc(iso) + '" title="Preview JV as PDF">' + esc(row.jv) + '</a></div>' +
      '<label>Account</label><div>' + esc(row.kode + ' | ' + row.nama) + '</div>' +
      '<label>Description</label><div>' + esc(row.uraian) + '</div>' +
      '<label>Reference</label><div>' + esc(row.reff) + '</div>' +
      '<label>Create By</label><div>' + esc(row.createby) + '</div>' +
      '<label>Debit (LCY)</label><div class="right">' + fmt(row.debit) + '</div>' +
      '<label>Credit (LCY)</label><div>' + fmt(row.credit) + '</div>' +
      '<label>End Balance (LCY)</label><div>' + fmt(row.akhir) + '</div>' +
      '<label>Project</label><div>' + esc(row.proj) + (row.projname ? ' - ' + esc(row.projname) : '') + '</div>' +
      '<label>Budget Item</label><div>' + esc(row.budget) + (row.budgetname ? ' - ' + esc(row.budgetname) : '') + '</div>' +
      '<label>Departement</label><div>' + esc(row.dept) + (row.deptname ? ' - ' + esc(row.deptname) : '') + '</div>' +
      '</div>';
    var hasBook = !!findBookRow(row);
    ERP.openModal('General Ledger Detail - ' + esc(row.jv), html,
      btn('btn-light', 'fa-times', 'Close', 'modal-cancel') +
      (hasBook ? btn('btn-primary', 'fa-book', 'Open in Jurnal Efective', 'gl-open-journal', 'data-jv="' + esc(row.jv) + '" data-gl="' + glIdx + '"') : ''));
  };
  ERP.actions['gl-detail-preview'] = function (el) {
    ERP.openJvPreview(el.getAttribute('data-jv') || '', el.getAttribute('data-date') || '');
  };
  ERP.actions['gl-open-journal'] = function (el) {
    var jv = el.getAttribute('data-jv') || '';
    var row = D.gl[parseInt(el.getAttribute('data-gl'), 10)] || {};
    ERP.closeModal();
    var st = S.book;
    // Tampilkan semua transaksi journal (filter default), lalu arahkan ke baris target.
    st.desc = ''; st.nomor = ''; st.group = '-- All Source -'; st.dim = 'Departement'; st.dimval = '';
    st.from = '2026-01-01'; st.to = '2026-01-31'; st.reff = '';
    st.accFrom = ''; st.accTo = '';
    st.sort = null; st.sortDir = 'asc'; st.expanded = null; st.selected = null; st.focusIdx = null;
    st.filterOpen = false; st.page = 1;
    var rows = ERP.bookRows ? ERP.bookRows() : [];
    var hit = null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r.nomor === jv && r.kodeacc === row.kode &&
        Math.abs((Number(r.debit) || 0) - (Number(row.debit) || 0)) < 0.005 &&
        Math.abs((Number(r.credit) || 0) - (Number(row.credit) || 0)) < 0.005) { hit = rows[i]; break; }
    }
    if (hit) {
      st.selected = hit._idx;
      st.focusIdx = hit._idx;
      st.page = Math.floor(rows.indexOf(hit) / st.limit) + 1;
    }
    location.hash = '#/accounting/book';
  };
  ERP.actions['gl-export'] = function () {
    ERP.downloadExport('GeneralLedger_2026-01-31.xlsx', 'GeneralLedger_2026-01-31.xlsx');
  };

  // ---------------- Trial Balance ----------------
  ERP.routes['trial-balance'] = {
    render: function () {
      var st = S.tb;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'tb-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'tb-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var rows = [];
      if (st.processed) {
        rows = D.tb.map(function (r, i) { return Object.assign({}, r, { _i: i }); }).filter(function (r) {
          if (st.accFrom && r.kode < st.accFrom) return false;
          if (st.accTo && r.kode > st.accTo) return false;
          if (!st.headerAccount && r.nama === r.nama.toUpperCase() && r.nama.length < 40 && !/[0-9]/.test(r.kode) === false) return false;
          if (st.noZero && r.awal === 0 && r.debet === 0 && r.kredit === 0 && r.akhir === 0) return false;
          if (st.excludeAcc && Math.abs(Number(r.akhir) || 0) < 0.005) return false;
          return true;
        });
      }
      var pg = ERP.paginate(rows, st);
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Periode Date</span><input class="form-control green" style="width:190px" id="tb-from" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:190px" id="tb-to" value="' + esc(st.to) + '">' +
        '<label class="fld" style="margin-left:26px"><span class="lbl">Account</span><input class="form-control" style="width:285px;background:#e9ecef;border-radius:3px 0 0 3px" id="tb-acc-from" value="' + esc(st.accFrom) + '">' +
        '<button type="button" class="btn btn-secondary" data-act="tb-pick-acc" style="padding:5px 10px;border-radius:0 3px 3px 0;margin-left:-1px"><i class="fa fa-search"></i></button></label>' +
        '<span class="lbl">until</span><input class="form-control" style="width:285px;background:#e9ecef;border-radius:3px 0 0 3px" id="tb-acc-to" value="' + esc(st.accTo) + '">' +
        '<button type="button" class="btn btn-secondary" data-act="tb-pick-acc-to" style="padding:5px 10px;border-radius:0 3px 3px 0;margin-left:-1px"><i class="fa fa-search"></i></button></div>' +
        '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Exclude Account</span><input type="checkbox" id="tb-exclude" style="margin-left:8px"' + (st.excludeAcc ? ' checked' : '') + '></label>' +
        '<label class="fld"><span class="lbl">Header Account</span><input type="checkbox" id="tb-header" style="margin-left:8px"' + (st.headerAccount ? ' checked' : '') + '></label>' +
        '<label class="fld"><span class="lbl">No Balance &amp; No Transaction</span><input type="checkbox" id="tb-nozero" style="margin-left:8px"' + (st.noZero ? ' checked' : '') + '></label></div>';
      var head = '<tr>' + th('Account Code', false) + th('Account Name', false, false) + th('Begining Bal.', false) +
        th('Debit', false) + th('Credit', false) + th('Ending Balance', false) + '</tr>';
      var bodyRows = '';
      var tAwal = 0, tDeb = 0, tKre = 0, tAkhir = 0;
      pg.rows.forEach(function (r) {
        tAwal += r.awal; tDeb += r.debet; tKre += r.kredit; tAkhir += r.akhir;
        bodyRows += '<tr class="clickable-row" data-act="tb-row" data-key="' + esc(r.kode) + '" data-nama="' + esc(r.nama) + '" title="Click to open General Ledger for this account">' +
          '<td>' + esc(r.kode) + '</td><td>' + esc(r.nama) + '</td><td class="right">' + fmt(r.awal) + '</td>' +
          '<td class="right">' + fmt(r.debet) + '</td><td class="right">' + fmt(r.kredit) + '</td><td class="right">' + fmt(r.akhir) + '</td></tr>';
      });
      if (pg.total) {
        bodyRows += '<tr class="total-row"><td colspan="2" class="right">TOTAL</td><td class="right">' + fmt(tAwal) + '</td><td class="right">' + fmt(tDeb) + '</td><td class="right">' + fmt(tKre) + '</td><td class="right">' + fmt(tAkhir) + '</td></tr>';
      } else {
        bodyRows = '<tr><td colspan="6" style="height:38px">&nbsp;</td></tr>';
      }
      var footer = pg.total ? '<div class="table-footer"><span>Showing ' + (pg.start + 1) + ' to ' + (pg.start + pg.rows.length) + ' of ' + pg.total +
        ' , limit per page : ' + st.limit + '</span>' + ERP.pager('tb', pg.page, pg.pages) + '</div>' : '';
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' + footer;
      return card('Report Trial Balance', actions, body, { tight: true });
    }
  };
  ERP.actions['tb-process'] = function () {
    var st = S.tb;
    st.from = val('tb-from', st.from); st.to = val('tb-to', st.to);
    st.accFrom = (val('tb-acc-from', '').split('|')[0] || '').trim();
    st.accTo = (val('tb-acc-to', '').split('|')[0] || '').trim();
    st.excludeAcc = checked('tb-exclude', false); st.headerAccount = checked('tb-header', false); st.noZero = checked('tb-nozero', false);
    st.processed = true; st.page = 1; ERP.rerender();
  };
  ERP.actions['tb-row'] = function (el) {
    var kode = el.getAttribute('data-key') || '';
    var nama = el.getAttribute('data-nama') || '';
    if (!kode) return;
    S.gl.account = kode + ' | ' + nama;
    S.gl.accTo = '';
    S.gl.processed = true;
    S.gl.page = 1;
    location.hash = '#/accounting/general-ledger';
  };
  ERP.actions['tb-export'] = function () {
    ERP.downloadExport('Trialbalance_2026-01-31.xlsx', 'Trialbalance_2026-01-31.xlsx');
  };

  // ---------------- Balance Sheet ----------------
  ERP.routes['balance-sheet'] = {
    render: function () {
      var st = S.bs;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'bs-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'bs-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('bs-layout', ['BS'], st.layout) + '</label>' + periodInputs('bs', st) + '</div>';
      var head = '<tr>' + th('AKTIVA', false, false) + th('Jan2026', true, false) + th('Dec 2025', true, false) +
        th('PASIVA', false, false).replace('<th', '<th style="padding-left:26px"') + th('Jan2026', true, false) + th('Dec 2025', true, false) + '</tr>';
      var rows = '';
      if (st.processed) {
        D.bs.rows.forEach(function (r) {
          rows += '<tr><td>' + esc(r.left) + '</td><td class="right">' + fmt(r.l1) + '</td><td class="right">' + fmt(r.l2) + '</td>' +
            '<td>' + esc(r.right) + '</td><td class="right">' + fmt(r.r1) + '</td><td class="right">' + fmt(r.r2) + '</td></tr>';
        });
      } else {
        rows = '<tr><td colspan="6" style="height:38px">&nbsp;</td></tr>';
      }
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
      return card('Report Balance Sheet', actions, body, { tight: true });
    }
  };
  ERP.actions['bs-process'] = function () {
    var st = S.bs; st.layout = val('bs-layout', st.layout); st.from = val('bs-from', st.from); st.to = val('bs-to', st.to);
    st.processed = true; ERP.rerender();
  };
  ERP.actions['bs-export'] = function () {
    ERP.downloadExport('Balance_sheet_2026-01-31.xlsx', 'Balance_sheet_2026-01-31.xlsx');
  };

  // ---------------- Financial Position 12 Months ----------------
  ERP.routes['financial-position-12months'] = {
    render: function () {
      var st = S.fp12;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'fp12-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'fp12-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('fp12-layout', ['ALL ACCOUNT', 'NPTAW'], st.layout) + '</label>' +
        '<label class="fld"><span class="lbl">Periode Date</span><input class="form-control green" style="width:130px" id="fp12-from" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:130px" id="fp12-to" value="' + esc(st.to) + '"></label>' +
        '</div>';
      var headers = D.fp12.header.slice(0, D.fp12.header.length - 1);
      headers[0] = 'Description';
      var head = '<tr>' + headers.map(function (h, i) { return th(h, i > 0, false); }).join('') + '</tr>';
      var rows = '';
      if (st.processed) {
        var data = D.fp12.rows;
        if (st.layout === 'NPTAW') data = data.filter(function (r) { return r.kode.length <= 4; });
        data.forEach(function (r) {
          rows += '<tr><td style="white-space:nowrap;padding-left:' + (8 + (r.kode.length ? Math.max(0, 6 - r.kode.length) * 8 : 0)) + 'px">' + esc(r.name) + '</td>';
          r.vals.forEach(function (v) { rows += '<td class="right">' + fmt(v) + '</td>'; });
          rows += '</tr>';
        });
      }
      var body = filters + '<div class="table-wrap" style="max-height:600px;overflow:auto"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="table-footer"><span>' + (st.processed ? D.fp12.rows.length + ' rows' : '') + '</span><span></span></div>';
      return card('Report Financial Position', actions, body, { tight: true });
    }
  };
  ERP.actions['fp12-process'] = function () {
    var st = S.fp12; st.layout = val('fp12-layout', st.layout); st.from = val('fp12-from', st.from); st.to = val('fp12-to', st.to);
    st.processed = true; ERP.rerender();
  };
  ERP.actions['fp12-export'] = function () {
    var nptaw = (document.getElementById('fp12-layout') || {}).value === 'NPTAW' || S.fp12.layout === 'NPTAW';
    ERP.downloadExport(nptaw ? 'Financial_position_12Months_NPTAW_2026-01-31.xlsx' : 'Financial_position_12Months_2026-01-31.xlsx', 'Financial_position_12Months_2026-01-31.xlsx');
  };

  // ---------------- Financial Position ----------------
  ERP.routes['financial-position'] = {
    render: function () {
      var st = S.fp;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'fp-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'fp-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('fp-layout', ['NPTAW'], st.layout) + '</label>' +
        '<label class="fld"><span class="lbl">Periode Date</span><input class="form-control green" style="width:130px" id="fp-from" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:130px" id="fp-to" value="' + esc(st.to) + '"></label></div>';
      var head = '<tr>' + th('Src.Code', false, false) + th('Description', false, false) + th('Dec 2025', true, false) + th('Jan 2026', true, false) + th('Dec 2025', true, false) + '</tr>';
      var rows = '';
      if (st.processed) {
        D.fp.forEach(function (r) {
          rows += '<tr><td></td><td>' + esc(r.desc) + '</td><td class="right">' + fmt(r.d1) + '</td><td class="right">' + fmt(r.d2) + '</td><td class="right">' + fmt(r.d3) + '</td></tr>';
        });
      } else {
        rows = '<tr><td colspan="5" style="height:38px">&nbsp;</td></tr>';
      }
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
      return card('Report Financial Position', actions, body, { tight: true });
    }
  };
  ERP.actions['fp-process'] = function () {
    var st = S.fp; st.layout = val('fp-layout', st.layout); st.from = val('fp-from', st.from); st.to = val('fp-to', st.to);
    st.processed = true; ERP.rerender();
  };
  ERP.actions['fp-export'] = function () {
    ERP.downloadExport('Financial_position_2026-01-31.xlsx', 'Financial_position_2026-01-31.xlsx');
  };

  // ---------------- Income Statement ----------------
  function isTables(st, tab) {
    var rows = '', head = '';
    if (tab === 'summary') {
      head = '<tr>' + th('Description', false, false) + D.is.summary.header.map(function (h) { return th(h, true, false); }).join('') + '</tr>';
      if (st.processed) {
        D.is.summary.rows.forEach(function (r) {
          rows += '<tr><td>' + esc(r.name) + '</td>' + r.vals.map(function (v) { return '<td class="right">' + fmt(v) + '</td>'; }).join('') +
            '<td class="right">' + fmt(r.total) + '</td></tr>';
        });
      }
    } else {
      var mnames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      var tp = String(st.to || '').split('/');
      var mm = parseInt(tp[0], 10), yy = tp[2] || '2026';
      var mlabel = (mm >= 1 && mm <= 12 ? mnames[mm - 1] : 'Jan') + ' ' + yy;
      head = '<tr>' + th('Description', false, false) + th(mlabel, true, false) + th('%', true, false) + th('As of ' + mlabel, true, false) + th('%', true, false) + '</tr>';
      if (st.processed) {
        D.is.month.rows.forEach(function (r) {
          var cur = r.vals[0] || 0, asof = r.vals[2] || 0;
          rows += '<tr><td>' + esc(r.name) + '</td><td class="right">' + fmt(cur) + '</td><td class="right">' + ERP.pct(cur, asof) + '</td>' +
            '<td class="right">' + fmt(asof) + '</td><td class="right">' + (asof ? '100.00' : '0.00') + '</td></tr>';
        });
      }
    }
    if (!rows) rows = '<tr><td colspan="16" style="height:38px">&nbsp;</td></tr>';
    return '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
  }

  ERP.routes['income-statement'] = {
    render: function () {
      var st = S.is;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'is-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'is-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var filters = '<div class="filter-row" style="margin-bottom:10px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('is-layout', D.isfmt, st.layout) + '</label>' +
        '<label class="fld"><span class="lbl">Periode Date</span><input class="form-control" style="width:130px;background:#e9ecef" id="is-from" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:130px" id="is-to" value="' + esc(st.to) + '"></label>' +
        '<label class="fld"><input type="checkbox" id="is-zero"' + (st.excludeZero ? ' checked' : '') + '> Exclude Zero Balance</label></div>';
      var body = filters + '<div class="tabs"><button type="button" class="tab-btn ' + (st.tab === 'summary' ? 'active' : '') + '" data-act="is-tab" data-tab="summary">Summary 12 Months</button>' +
        '<button type="button" class="tab-btn ' + (st.tab === 'current' ? 'active' : '') + '" data-act="is-tab" data-tab="current">Current Month &amp; Month To Date</button></div>' +
        isTables(st, st.tab);
      return card('Report Income Statement (Profil/(Loss))', actions, body, { tight: true });
    }
  };
  ERP.actions['is-tab'] = function (el) { S.is.tab = el.getAttribute('data-tab'); ERP.rerender(); };
  ERP.actions['is-process'] = function () {
    var st = S.is; st.layout = val('is-layout', st.layout); st.from = val('is-from', st.from); st.to = val('is-to', st.to);
    st.excludeZero = checked('is-zero', false); st.processed = true; ERP.rerender();
  };
  ERP.actions['is-export'] = function () {
    ERP.downloadExport('income_statement_2026-12-22.xlsx', 'income_statement_2026-12-22.xlsx');
  };

  // ---------------- P&L per Dimension ----------------
  ERP.routes['pnl-dimension'] = {
    render: function () {
      var st = S.pnlDim;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'pnld-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'pnld-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var dims = ['Project', 'Budget Item', 'Departement'];
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('pnld-layout', D.isfmt, st.layout) + '</label>' +
        '<label class="fld"><span class="lbl">Dimension</span><select class="form-control green" style="width:170px" id="pnld-dim">' +
        dims.map(function (d) { return '<option' + (d === st.dim ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span class="lbl">Dimension Value</span><input class="form-control" style="width:170px" id="pnld-dimval" placeholder="Dimension Value" value="' + esc(st.dimval) + '">' +
        '<button type="button" class="btn btn-light" data-act="pnld-pick-dimval" style="margin-left:-1px"><i class="fa fa-search"></i></button></label>' +
        '<label class="fld"><span class="lbl">Periode Date</span><input class="form-control green" style="width:120px" id="pnld-from" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:120px" id="pnld-to" value="' + esc(st.to) + '"></label></div>';
      var body = filters + '<div class="tabs"><button type="button" class="tab-btn ' + (st.tab === 'summary' ? 'active' : '') + '" data-act="pnld-tab" data-tab="summary">Summary 12 Months</button>' +
        '<button type="button" class="tab-btn ' + (st.tab === 'current' ? 'active' : '') + '" data-act="pnld-tab" data-tab="current">Current Month &amp; Month To Date</button></div>' +
        isTables(st, st.tab);
      return card('Report Income Statement (Profil/(Loss)) per Dimension', actions, body, { tight: true });
    }
  };
  ERP.actions['pnld-tab'] = function (el) { S.pnlDim.tab = el.getAttribute('data-tab'); ERP.rerender(); };
  ERP.actions['pnld-process'] = function () {
    var st = S.pnlDim; st.layout = val('pnld-layout', st.layout); st.dim = val('pnld-dim', st.dim); st.dimval = val('pnld-dimval', st.dimval);
    st.from = val('pnld-from', st.from); st.to = val('pnld-to', st.to); st.processed = true; ERP.rerender();
  };
  ERP.actions['pnld-export'] = function () {
    ERP.exportXlsx('pnl_dimension.xlsx', 'Income Statement', ['Description'].concat(D.is.summary.header),
      D.is.summary.rows.map(function (r) { return [r.name].concat(r.vals, [r.total]); }));
  };

  // ---------------- P&L Best 10 Dimension ----------------
  ERP.routes['pnl-dimension-all'] = {
    render: function () {
      var st = S.pnlAll;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'pnla-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'pnla-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var dims = ['Project', 'Budget Item', 'Departement'];
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('pnla-layout', D.isfmt, st.layout) + '</label>' +
        '<label class="fld"><span class="lbl">Dimmension</span><select class="form-control green" style="width:150px" id="pnla-dim">' +
        dims.map(function (d) { return '<option' + (d === st.dim ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span class="lbl">Date Range</span><input class="form-control green" style="width:120px" id="pnla-from" placeholder="from date" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:120px" id="pnla-to" placeholder="until date" value="' + esc(st.to) + '"></label></div>' +
        '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Max. Dimension Col.</span><input type="number" class="form-control" style="width:80px" id="pnla-max" value="' + st.maxCol + '"></label>' +
        '<label class="fld"><span class="lbl">Sort By</span><select class="form-control" style="width:130px" id="pnla-sort"><option' + (st.sort === 'REVENUE' ? ' selected' : '') + '>REVENUE</option><option' + (st.sort === 'COST' ? ' selected' : '') + '>COST</option></select></label></div>';
      var head = '<tr>' + th('Description', false, false) + th('Total', true, false) + '</tr>';
      var rows = '';
      if (st.processed) {
        var list = S.dimvalRows.filter(function (r) { return r.DimColDesc === st.dim; });
        list.slice(0, st.maxCol).forEach(function (r, i) {
          var total = i === 0 ? 4703584000 : 0;
          rows += '<tr><td>' + esc(r.kode + ' | ' + r.nama) + '</td><td class="right">' + fmt(total) + '</td></tr>';
        });
        if (!rows) rows = '<tr><td colspan="2" class="empty-cell">There are no records to show</td></tr>';
      }
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
      return card('Report Income Statement Dimension All(Best 10)', actions, body, { tight: true });
    }
  };
  ERP.actions['pnla-process'] = function () {
    var st = S.pnlAll; st.layout = val('pnla-layout', st.layout); st.dim = val('pnla-dim', st.dim);
    st.from = val('pnla-from', st.from); st.to = val('pnla-to', st.to);
    st.maxCol = parseInt(val('pnla-max', '10'), 10) || 10; st.sort = val('pnla-sort', 'REVENUE');
    st.processed = true; ERP.rerender();
  };
  ERP.actions['pnla-export'] = function () {
    ERP.exportXlsx('pnl_dimension_best10.xlsx', 'Best 10 Dimension', ['Description', 'Total'],
      S.dimvalRows.filter(function (r) { return r.DimColDesc === S.pnlAll.dim; }).map(function (r, i) { return [r.kode + ' | ' + r.nama, i === 0 ? 4703584000 : 0]; }));
  };

  // ---------------- P&L Analysis by Dimension ----------------
  ERP.routes['pnl-dimension-analysis'] = {
    render: function () {
      var st = S.pnlAnalysis;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'pnlan-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'pnlan-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var dims = ['Project', 'Budget Item', 'Departement', 'Periode'];
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('pnlan-layout', D.isfmt, st.layout) + '</label>' +
        '<label class="fld"><span class="lbl">Dimension as Row</span><select class="form-control green" style="width:150px" id="pnlan-row">' +
        dims.map(function (d) { return '<option' + (d === st.dimRow ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span class="lbl">Dimension as Coloum</span><select class="form-control green" style="width:150px" id="pnlan-col">' +
        dims.map(function (d) { return '<option' + (d === st.dimCol ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span class="lbl">Periode Date</span><input class="form-control green" style="width:120px" id="pnlan-from" placeholder="from date" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:120px" id="pnlan-to" placeholder="until date" value="' + esc(st.to) + '"></label></div>';
      var head = '<tr>' + th('Description', false, false) + th('Total', true, false) + '</tr>';
      var rows = '';
      if (st.processed) {
        var list = S.dimvalRows.filter(function (r) { return r.DimColDesc === st.dimRow; });
        list.forEach(function (r, i) {
          rows += '<tr><td>' + esc(r.kode + ' | ' + r.nama) + '</td><td class="right">' + fmt(i === 0 ? 4703584000 : 0) + '</td></tr>';
        });
        if (!rows) rows = '<tr><td colspan="2" class="empty-cell">There are no records to show</td></tr>';
      }
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
      return card('Report Income Statement Analysis By Dimension', actions, body, { tight: true });
    }
  };
  ERP.actions['pnlan-process'] = function () {
    var st = S.pnlAnalysis; st.layout = val('pnlan-layout', st.layout); st.dimRow = val('pnlan-row', st.dimRow);
    st.dimCol = val('pnlan-col', st.dimCol); st.from = val('pnlan-from', st.from); st.to = val('pnlan-to', st.to);
    st.processed = true; ERP.rerender();
  };
  ERP.actions['pnlan-export'] = function () {
    ERP.exportXlsx('pnl_dimension_analysis.xlsx', 'Dimension Analysis', ['Description', 'Total'],
      S.dimvalRows.filter(function (r) { return r.DimColDesc === S.pnlAnalysis.dimRow; }).map(function (r, i) { return [r.kode + ' | ' + r.nama, i === 0 ? 4703584000 : 0]; }));
  };

  // ---------------- Cash Flow (indirect) ----------------
  ERP.routes['cashflow-indirect'] = {
    render: function () {
      var st = S.cashflow;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'cf-process') + btn('btn-primary', 'fa-print', 'print', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'cf-export') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Line Layout</span>' + layoutSelect('cf-layout', ['2020 FP'], st.layout) + '</label>' +
        '<label class="fld"><span class="lbl">Periode Date</span><input class="form-control green" style="width:120px" id="cf-from" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:120px" id="cf-to" value="' + esc(st.to) + '"></label></div>' +
        '<div class="filter-row" style="margin-bottom:8px;padding-left:430px">' +
        '<label class="fld"><input type="radio" name="cf-mode" value="month"' + (st.mode === 'month' ? ' checked' : '') + '> This Month Jan 2026</label>' +
        '<label class="fld"><input type="radio" name="cf-mode" value="mtd"' + (st.mode === 'mtd' ? ' checked' : '') + '> Month-to-date</label></div>';
      var head = '<tr>' + th('Src.Code', false, false) + th('Src.Field', false, false) + th('Description', false, false) + th('Jan 2026', true, false) + '</tr>';
      var rows = '';
      if (st.processed) {
        D.is.summary.rows.forEach(function (r) {
          rows += '<tr><td></td><td></td><td>' + esc(r.name) + '</td><td class="right">' + fmt(r.total) + '</td></tr>';
        });
      }
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
      return card('Financial Report - CASHFLOW(indirect), CHANGE IN EQUITY, etc.', actions, body, { tight: true });
    }
  };
  ERP.actions['cf-process'] = function () {
    var st = S.cashflow; st.layout = val('cf-layout', st.layout); st.from = val('cf-from', st.from); st.to = val('cf-to', st.to);
    var r = document.querySelector('input[name="cf-mode"]:checked');
    if (r) st.mode = r.value;
    st.processed = true; ERP.rerender();
  };
  ERP.actions['cf-export'] = function () {
    ERP.exportXlsx('cashflow_indirect.xlsx', 'Cashflow Indirect', ['Src.Code', 'Src.Field', 'Description', 'Jan 2026'],
      D.is.summary.rows.map(function (r) { return ['', '', r.name, r.total]; }));
  };

  // ---------------- Detail Transaction by Dimension ----------------
  ERP.routes['dim-detailtrx'] = {
    render: function () {
      var st = S.dimDetail;
      var actions = btn('btn-primary', 'fa-play', 'Process', 'dimd-process') + btn('btn-primary', 'fa-file-excel-o', 'Export', 'dimd-export') +
        btn('btn-danger', 'fa-times', 'Close', 'close');
      var dims = ['Project', 'Budget Item', 'Departement'];
      var rows = [];
      if (st.processed) {
        rows = D.gl.filter(function (r) {
          if (st.account) {
            var code = st.account.split('|')[0].trim();
            if (r.kode.indexOf(code) !== 0) return false;
          }
          if (st.dimval) {
            var v = st.dimval.toLowerCase();
            var fld = st.dim === 'Project' ? r.projname : (st.dim === 'Budget Item' ? r.budgetname : r.deptname);
            if ((fld || '').toLowerCase().indexOf(v) < 0) return false;
          }
          return true;
        });
      }
      var pg = ERP.paginate(rows, st);
      var filters = '<div class="filter-row" style="margin-bottom:8px">' +
        '<label class="fld"><span class="lbl">Dimension</span><select class="form-control green" style="width:170px" id="dimd-dim">' +
        dims.map(function (d) { return '<option' + (d === st.dim ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span class="lbl">Dimension Value</span><input class="form-control" style="width:180px" id="dimd-dimval" placeholder="Dimension Value" value="' + esc(st.dimval) + '">' +
        '<button type="button" class="btn btn-light" style="margin-left:-1px"><i class="fa fa-search"></i></button></label>' +
        '<label class="fld"><span class="lbl">Gl Account</span><input class="form-control" style="width:230px" id="dimd-acc" placeholder="Gl Account" value="' + esc(st.account) + '">' +
        '<button type="button" class="btn btn-light" data-act="dimd-pick-acc" style="margin-left:-1px"><i class="fa fa-search"></i></button></label>' +
        '<label class="fld"><span class="lbl">Trx. Date</span><input class="form-control green" style="width:120px" id="dimd-from" placeholder="from date" value="' + esc(st.from) + '"></label>' +
        '<span class="lbl">until</span><input class="form-control green" style="width:120px" id="dimd-to" placeholder="until date" value="' + esc(st.to) + '"></label></div>';
      var head = '<tr>' + th('Account#', false) + th('Account Name', false) + th('Trx. Date', false) + th('Trx. Number', false) +
        th('Description', false, false) + th('Create By', false) + th('Debit', false) + th('Credit', false) + '</tr>';
      var bodyRows = pg.rows.map(function (r) {
        return '<tr><td>' + esc(r.kode) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.tgl) + '</td><td>' + esc(r.jv) + '</td>' +
          '<td>' + esc(r.uraian) + '</td><td>' + esc(r.createby) + '</td><td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td></tr>';
      }).join('');
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total +
        ' , limit per page : <select class="form-control sm" style="width:70px" id="dimd-limit">' +
        [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90].map(function (n) { return '<option' + (st.limit === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
        '</select></span>' + ERP.pager('dimDetail', pg.page, pg.pages) + '</div>';
      return card('Detail Transaction GL by Dimension', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('dimd-limit');
      if (lim) lim.addEventListener('change', function () { S.dimDetail.limit = parseInt(this.value, 10) || 10; S.dimDetail.page = 1; ERP.rerender(); });
    }
  };
  ERP.actions['dimd-process'] = function () {
    var st = S.dimDetail; st.dim = val('dimd-dim', st.dim); st.dimval = val('dimd-dimval', st.dimval);
    st.account = val('dimd-acc', st.account); st.from = val('dimd-from', st.from); st.to = val('dimd-to', st.to);
    st.processed = true; st.page = 1; ERP.rerender();
  };
  ERP.actions['dimd-export'] = function () {
    ERP.exportXlsx('detail_transaction_dimension.xlsx', 'Detail by Dimension', ['Account#', 'Account Name', 'Trx. Date', 'Trx. Number', 'Description', 'Create By', 'Debit', 'Credit'],
      D.gl.map(function (r) { return [r.kode, r.nama, r.tgl, r.jv, r.uraian, r.createby, r.debit, r.credit]; }));
  };
})();
