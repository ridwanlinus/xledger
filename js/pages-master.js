(function () {
  'use strict';

  var ERP = window.ERP;
  var D = ERP.data;
  var S = ERP.state;
  var esc = ERP.esc, fmt = ERP.fmt, btn = ERP.btn, card = ERP.card, th = ERP.th;

  function val(id, fallback) { var el = document.getElementById(id); return el ? el.value : (fallback || ''); }

  // ---------------- Chart of Account ----------------
  function coaFiltered(st) {
    var list = S.coaByYear[String(st.year)] || [];
    var code = st.code.trim().toLowerCase(), name = st.name.trim().toLowerCase();
    var out = [];
    list.forEach(function (r, i) {
      if (code && r.kode.toLowerCase().indexOf(code) < 0) return;
      if (name && r.nama.toLowerCase().indexOf(name) < 0) return;
      var copy = Object.assign({}, r, { _i: i });
      out.push(copy);
    });
    return out;
  }

  ERP.routes['coa'] = {
    render: function () {
      var st = S.coa;
      var rows = coaFiltered(st);
      var pg = ERP.paginate(rows, st);
      var actions = btn('btn-primary', '', 'Add', 'coa-add') + btn('btn-primary', 'fa-refresh', 'Refresh Balance', 'coa-refresh') +
        btn('btn-primary', '', 'Print', 'print') + btn('btn-primary', '', 'Export', 'coa-export') + btn('btn-primary', '', 'Close', 'close');

      var filters = '<div class="filter-row" style="margin-bottom:10px">' +
        '<label class="fld"><span class="lbl">Year of</span><select class="form-control" style="width:95px" id="coa-year">' +
        D.years.map(function (y) { return '<option' + (y === st.year ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span class="lbl">Account Code</span><input class="form-control" style="width:120px" id="coa-code" value="' + esc(st.code) + '">' +
        '<span class="addon" style="border-left:0;border-right:1px solid #cfd3d8;border-radius:0 3px 3px 0">Name</span>' +
        '<input class="form-control" style="width:330px;border-radius:3px 0 0 3px" id="coa-name" value="' + esc(st.name) + '"></label>' +
        btn('btn-success', 'fa-check', 'Apply Filter', 'coa-apply') + btn('btn-secondary', 'fa-eraser', 'Clear Filter', 'coa-clear') + '</div>';

      var head = '<tr>' + th('Year', false, false) + th('Account Code', false, 'fa-sort-asc') + th('Account Name', false, false) + th('Type', false, false) +
        th('Begining Blc.', true, false) + th('Debit', true, false) + th('Credit', true, false) + th('Ending Blc.', true, false) + th('Action', false, false) + '</tr>';
      var bodyRows = '';
      if (!pg.rows.length) {
        bodyRows = '<tr><td colspan="9" class="empty-cell">There are no records to show</td></tr>';
      } else {
        pg.rows.forEach(function (r) {
          var bold = r.judul === 'Y' || (r.kode.length <= 4 && (!r.nama || r.nama === r.nama.toUpperCase()));
          bodyRows += '<tr><td>' + st.year + '</td><td>' + esc(r.kode) + '</td>' +
            '<td style="padding-left:' + (10 + Math.max(0, r.level - 1) * 16) + 'px' + (bold ? ';font-weight:700' : '') + '">' + esc(r.nama) + '</td>' +
            '<td>' + esc(r.type) + '</td><td class="right">' + fmt(r.awal) + '</td><td class="right">' + fmt(r.debet) + '</td>' +
            '<td class="right">' + fmt(r.kredit) + '</td><td class="right">' + fmt(r.akhir) + '</td>' +
            '<td style="white-space:nowrap"><i class="fa fa-pencil icon-act" data-act="coa-edit" data-key="' + r._i + '"></i>| ' +
            '<i class="fa fa-trash icon-act danger" data-act="coa-del" data-key="' + r._i + '"></i></td></tr>';
        });
      }
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <input class="form-control sm" style="width:64px" id="coa-limit" value="' + st.limit + '"></span>' +
        ERP.pager('coa', pg.page, pg.pages) + '</div>';
      return card('Chart of Account', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('coa-limit');
      if (lim) lim.addEventListener('change', function () { var v = parseInt(this.value, 10); if (v > 0) { S.coa.limit = v; S.coa.page = 1; ERP.rerender(); } });
      var yr = document.getElementById('coa-year');
      if (yr) yr.addEventListener('change', function () {
        S.coa.year = parseInt(this.value, 10); S.coa.page = 1; ERP.rerender();
      });
    }
  };
  ERP.actions['coa-apply'] = function () {
    S.coa.code = val('coa-code', ''); S.coa.name = val('coa-name', ''); S.coa.page = 1; ERP.rerender();
  };
  ERP.actions['coa-clear'] = function () { S.coa.code = ''; S.coa.name = ''; S.coa.page = 1; ERP.rerender(); };
  ERP.actions['coa-refresh'] = function () {
    (S.coaByYear[String(S.coa.year)] || []).forEach(function (r) { r.akhir = (Number(r.awal) || 0) + (Number(r.debet) || 0) - (Number(r.kredit) || 0); });
    ERP.toast('Balance refreshed.', 'success'); ERP.rerender();
  };
  ERP.actions['coa-add'] = function () {
    S._coaEditKey = null;
    ERP.openModal('Add Account',
      '<div class="form-grid"><label>Account Code</label><input class="form-control" id="cf-kode">' +
      '<label>Account Name</label><input class="form-control" id="cf-nama">' +
      '<label>Type</label><select class="form-control" id="cf-type"><option>DEBIT</option><option>KREDIT</option><option>CREDIT</option></select>' +
      '<label>Beginning Balance</label><input class="form-control" type="number" step="0.01" id="cf-awal" value="0">' +
      '<label>Debit</label><input class="form-control" type="number" step="0.01" id="cf-debet" value="0">' +
      '<label>Credit</label><input class="form-control" type="number" step="0.01" id="cf-kredit" value="0"></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'coa-save'));
  };
  ERP.actions['coa-edit'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    var r = (S.coaByYear[String(S.coa.year)] || [])[key];
    if (!r) return;
    S._coaEditKey = key;
    ERP.openModal('Edit Account - ' + esc(r.kode),
      '<div class="form-grid"><label>Account Code</label><input class="form-control" id="cf-kode" value="' + esc(r.kode) + '">' +
      '<label>Account Name</label><input class="form-control" id="cf-nama" value="' + esc(r.nama) + '">' +
      '<label>Type</label><select class="form-control" id="cf-type"><option' + (r.type === 'DEBIT' ? ' selected' : '') + '>DEBIT</option><option' + (r.type !== 'DEBIT' ? ' selected' : '') + '>KREDIT</option></select>' +
      '<label>Beginning Balance</label><input class="form-control" type="number" step="0.01" id="cf-awal" value="' + r.awal + '">' +
      '<label>Debit</label><input class="form-control" type="number" step="0.01" id="cf-debet" value="' + r.debet + '">' +
      '<label>Credit</label><input class="form-control" type="number" step="0.01" id="cf-kredit" value="' + r.kredit + '"></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'coa-save'));
  };
  ERP.actions['coa-save'] = function () {
    var kode = val('cf-kode').trim();
    if (!kode) { ERP.toast('Account Code is required.', 'error'); return; }
    var list = S.coaByYear[String(S.coa.year)];
    var awal = Number(val('cf-awal', '0')) || 0, debet = Number(val('cf-debet', '0')) || 0, kredit = Number(val('cf-kredit', '0')) || 0;
    var data = { kode: kode, nama: val('cf-nama').trim(), level: 1, type: val('cf-type', 'DEBIT'), awal: awal, debet: debet, kredit: kredit, akhir: awal + debet - kredit, judul: '' };
    if (S._coaEditKey != null && list[S._coaEditKey]) {
      Object.assign(list[S._coaEditKey], data);
      ERP.toast('Account updated.', 'success');
    } else {
      list.push(data);
      ERP.toast('Account added.', 'success');
    }
    S._coaEditKey = null;
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['coa-del'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    var list = S.coaByYear[String(S.coa.year)];
    if (!list[key]) return;
    ERP.openModal('Delete Account', '<p style="margin:0">Delete account <b>' + esc(list[key].kode) + ' ' + esc(list[key].nama) + '</b>?</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-danger', 'fa-trash', 'Delete', 'coa-del-do', 'data-key="' + key + '"'));
  };
  ERP.actions['coa-del-do'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    S.coaByYear[String(S.coa.year)].splice(key, 1);
    ERP.closeModal(); ERP.toast('Account deleted.', 'success'); ERP.rerender();
  };
  ERP.actions['coa-export'] = function () {
    var st = S.coa;
    if (st.year === 2026) {
      ERP.downloadExport('coa.xlsx', 'coa.xlsx');
      return;
    }
    ERP.exportXlsx('chart_of_account_' + st.year + '.xlsx', 'Chart of Account', ['Year', 'Account Code', 'Account Name', 'Type', 'Begining Blc.', 'Debit', 'Credit', 'Ending Blc.'],
      coaFiltered(st).map(function (r) { return [st.year, r.kode, r.nama, r.type, r.awal, r.debet, r.kredit, r.akhir]; }));
  };

  // ---------------- Dimension Value ----------------
  function dimvalFiltered(st) {
    return S.dimvalRows.filter(function (r) {
      if (st.dim && r.DimColDesc !== st.dim) return false;
      if (st.code && String(r.kode).toLowerCase().indexOf(st.code.toLowerCase()) < 0) return false;
      if (st.name && String(r.nama).toLowerCase().indexOf(st.name.toLowerCase()) < 0) return false;
      if (st.active !== '' && String(r.aktif) !== String(st.active)) return false;
      return true;
    });
  }

  ERP.routes['dimval'] = {
    render: function () {
      var st = S.dimval;
      var rows = dimvalFiltered(st);
      var pg = ERP.paginate(rows, st);
      var actions = btn('btn-primary', 'fa-refresh', 'Refresh', 'dv-refresh') + btn('btn-primary', '', 'Add', 'dv-add') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'dv-export') + btn('btn-primary', '', 'Close', 'close');
      var dims = ['Project', 'Budget Item', 'Departement'];
      var filters = '<div class="filter-row" style="margin-bottom:10px">' +
        '<label class="fld"><span class="lbl">Dimension Name</span><select class="form-control green" style="width:175px" id="dv-dim">' +
        dims.map(function (d) { return '<option' + (d === st.dim ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span class="lbl">Dimension<br>Value</span><input class="form-control" style="width:88px" id="dv-code" placeholder="code" value="' + esc(st.code) + '">' +
        '<input class="form-control" style="width:190px" id="dv-name" placeholder="name" value="' + esc(st.name) + '"></label>' +
        '<label class="fld"><span class="lbl">Dim. Value Active</span><select class="form-control green" style="width:185px" id="dv-active">' +
        '<option value="1"' + (st.active === '1' ? ' selected' : '') + '>Yes</option><option value="0"' + (st.active === '0' ? ' selected' : '') + '>No</option><option value=""' + (st.active === '' ? ' selected' : '') + '>All</option></select></label></div>';
      var head = '<tr>' + th('Dimension Code', false, false) + th('Dimension Name', false, 'fa-sort-asc') + th('Value Code', false, 'fa-sort-asc') +
        th('Value Name', false, 'fa-sort-asc') + th('Active?', false, false) + th('Action', false, false) + '</tr>';
      var bodyRows = '';
      if (!pg.rows.length) {
        bodyRows = '<tr><td colspan="6" class="empty-cell">There are no records to show</td></tr>';
      } else {
        pg.rows.forEach(function (r) {
          bodyRows += '<tr><td>' + esc(r.DimColName) + '</td><td>' + esc(r.DimColDesc) + '</td><td>' + esc(r.kode) + '</td><td>' + esc(r.nama) + '</td>' +
            '<td class="right">' + esc(r.aktif) + '</td><td class="center">' +
            '<i class="fa fa-pencil icon-act" data-act="dv-edit" data-key="' + esc(r.idrowunik) + '"></i>| ' +
            '<i class="fa fa-trash icon-act danger" data-act="dv-del" data-key="' + esc(r.idrowunik) + '"></i></td></tr>';
        });
      }
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <select class="form-control sm" style="width:70px" id="dv-limit">' +
        [10, 20, 30, 50, 70, 90, 120].map(function (n) { return '<option' + (st.limit === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></span>' +
        ERP.pager('dimval', pg.page, pg.pages) + '</div>';
      return card('Dimension Value', actions, body, { tight: true });
    },
    mount: function () {
      ['dv-dim', 'dv-code', 'dv-name', 'dv-active'].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        var ev = (id === 'dv-code' || id === 'dv-name') ? 'input' : 'change';
        el.addEventListener(ev, function () {
          S.dimval.dim = val('dv-dim', S.dimval.dim);
          S.dimval.code = val('dv-code', '');
          S.dimval.name = val('dv-name', '');
          S.dimval.active = val('dv-active', '');
          S.dimval.page = 1;
          // Update table without losing input focus: rerender is fine on change; for input, filter rows live.
          clearTimeout(ERP._dvTimer);
          ERP._dvTimer = setTimeout(function () { ERP.rerender(); }, ev === 'input' ? 450 : 0);
        });
      });
      var lim = document.getElementById('dv-limit');
      if (lim) lim.addEventListener('change', function () { S.dimval.limit = parseInt(this.value, 10) || 10; S.dimval.page = 1; ERP.rerender(); });
    }
  };
  ERP.actions['dv-refresh'] = function () { ERP.toast('Refreshed.'); ERP.rerender(); };
  ERP.actions['dv-add'] = function () {
    S._dvEditKey = null;
    ERP.openModal('Add Dimension Value',
      '<div class="form-grid"><label>Dimension Name</label><select class="form-control" id="dvf-dim"><option>Departement</option><option>Project</option><option>Budget Item</option></select>' +
      '<label>Value Code</label><input class="form-control" id="dvf-code">' +
      '<label>Value Name</label><input class="form-control" id="dvf-name">' +
      '<label>Active</label><select class="form-control" id="dvf-active"><option value="1">Yes</option><option value="0">No</option></select></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'dv-save'));
  };
  ERP.actions['dv-edit'] = function (el) {
    var key = el.getAttribute('data-key');
    var r = S.dimvalRows.find(function (x) { return x.idrowunik === key; });
    if (!r) return;
    S._dvEditKey = key;
    var dims = ['Departement', 'Project', 'Budget Item'];
    ERP.openModal('Edit Dimension Value',
      '<div class="form-grid"><label>Dimension Name</label><select class="form-control" id="dvf-dim">' +
      dims.map(function (d) { return '<option' + (d === r.DimColDesc ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select>' +
      '<label>Value Code</label><input class="form-control" id="dvf-code" value="' + esc(r.kode) + '">' +
      '<label>Value Name</label><input class="form-control" id="dvf-name" value="' + esc(r.nama) + '">' +
      '<label>Active</label><select class="form-control" id="dvf-active"><option value="1"' + (String(r.aktif) === '1' ? ' selected' : '') + '>Yes</option><option value="0"' + (String(r.aktif) === '0' ? ' selected' : '') + '>No</option></select></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'dv-save'));
  };
  ERP.actions['dv-save'] = function () {
    var code = val('dvf-code').trim();
    if (!code) { ERP.toast('Value Code is required.', 'error'); return; }
    var dimName = val('dvf-dim', 'Departement');
    var dimCode = { 'Departement': 'Dim1', 'Project': 'Dim2', 'Budget Item': 'Dim3' }[dimName] || 'Dim1';
    var data = { DimColName: dimCode, DimColDesc: dimName, kode: code, nama: val('dvf-name').trim(), aktif: parseInt(val('dvf-active', '1'), 10) };
    if (S._dvEditKey) {
      var r = S.dimvalRows.find(function (x) { return x.idrowunik === S._dvEditKey; });
      if (r) Object.assign(r, data);
      ERP.toast('Dimension value updated.', 'success');
    } else {
      data.idrowunik = 'dv-' + Date.now();
      S.dimvalRows.push(data);
      ERP.toast('Dimension value added.', 'success');
    }
    S._dvEditKey = null;
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['dv-del'] = function (el) {
    var key = el.getAttribute('data-key');
    S.dimvalRows = S.dimvalRows.filter(function (x) { return x.idrowunik !== key; });
    ERP.toast('Dimension value deleted.', 'success'); ERP.rerender();
  };
  ERP.actions['dv-export'] = function () {
    ERP.exportXlsx('dimension_value.xlsx', 'Dimension Value', ['Dimension Code', 'Dimension Name', 'Value Code', 'Value Name', 'Active?'],
      dimvalFiltered(S.dimval).map(function (r) { return [r.DimColName, r.DimColDesc, r.kode, r.nama, r.aktif]; }));
  };

  // ---------------- Group Account ----------------
  function gaFiltered(st) {
    var q = String(st.q || '').trim().toLowerCase();
    var out = [];
    st.rows.forEach(function (r, i) {
      if (q && (String(r.group || '') + ' ' + String(r.acc || '') + ' ' + String(r.accname || '')).toLowerCase().indexOf(q) < 0) return;
      out.push(Object.assign({}, r, { _i: i }));
    });
    return out;
  }
  ERP.routes['group-account'] = {
    render: function () {
      var st = S.groupAccount;
      var pg = ERP.paginate(gaFiltered(st), st);
      var actions = btn('btn-primary', '', 'Add', 'ga-add') + btn('btn-primary', 'fa-filter', 'Filter', 'ga-toggle-filter') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'ga-export') + btn('btn-primary', '', 'Close', 'close');
      var filterHtml = '';
      if (st.filterOpen) {
        filterHtml = '<div class="filter-row"><label class="fld"><span class="lbl">Group Name</span><input class="form-control sm" style="width:220px" id="ga-q" value="' + esc(st.q) + '"></label>' +
          btn('btn-primary btn-sm', '', 'Apply Filter', 'ga-apply') + btn('btn-light btn-sm', 'fa-eraser', 'Clear Filter', 'ga-clear') + '</div>';
      }
      var head = '<tr>' + th('No.', false, false) + th('Group Name', false, 'fa-sort-desc') + th('Account#', false, 'fa-sort-asc') + th('Account Name', false, 'fa-sort-asc') + th('Action', false, false) + '</tr>';
      var bodyRows = pg.rows.length ? pg.rows.map(function (r, i) {
        return '<tr><td>' + (pg.start + i + 1) + '</td><td>' + esc(r.group) + '</td><td>' + esc(r.acc) + '</td><td>' + esc(r.accname) + '</td>' +
          '<td class="center"><i class="fa fa-pencil icon-act" data-act="ga-edit" data-key="' + r._i + '"></i>| <i class="fa fa-trash icon-act danger" data-act="ga-del" data-key="' + r._i + '"></i></td></tr>';
      }).join('') : '<tr><td colspan="5" class="empty-cell">There are no records to show</td></tr>';
      var body = filterHtml + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <select class="form-control sm" style="width:70px" id="ga-limit">' +
        [10, 20, 30, 50, 70, 90, 120].map(function (n) { return '<option' + (st.limit === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></span>' +
        ERP.pager('groupAccount', pg.page, pg.pages) + '</div>';
      return card('Group Account', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('ga-limit');
      if (lim) lim.addEventListener('change', function () { S.groupAccount.limit = parseInt(this.value, 10) || 10; S.groupAccount.page = 1; ERP.rerender(); });
    }
  };
  ERP.actions['ga-toggle-filter'] = function () { S.groupAccount.filterOpen = !S.groupAccount.filterOpen; ERP.rerender(); };
  ERP.actions['ga-apply'] = function () { S.groupAccount.q = val('ga-q', ''); S.groupAccount.page = 1; ERP.rerender(); };
  ERP.actions['ga-clear'] = function () { S.groupAccount.q = ''; S.groupAccount.page = 1; ERP.rerender(); };
  ERP.actions['ga-add'] = function () {
    S._gaEditKey = null;
    ERP.openModal('Add Group Account',
      '<div class="form-grid"><label>Group Name</label><input class="form-control" id="gaf-group">' +
      '<label>Account#</label><input class="form-control" id="gaf-acc">' +
      '<label>Account Name</label><input class="form-control" id="gaf-accname"></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'ga-save'));
  };
  ERP.actions['ga-edit'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    var r = S.groupAccount.rows[key];
    if (!r) return;
    S._gaEditKey = key;
    ERP.openModal('Edit Group Account',
      '<div class="form-grid"><label>Group Name</label><input class="form-control" id="gaf-group" value="' + esc(r.group) + '">' +
      '<label>Account#</label><input class="form-control" id="gaf-acc" value="' + esc(r.acc) + '">' +
      '<label>Account Name</label><input class="form-control" id="gaf-accname" value="' + esc(r.accname) + '"></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'ga-save'));
  };
  ERP.actions['ga-save'] = function () {
    var g = val('gaf-group').trim();
    if (!g) { ERP.toast('Group Name is required.', 'error'); return; }
    var data = { group: g, acc: val('gaf-acc').trim(), accname: val('gaf-accname').trim() };
    if (S._gaEditKey != null && S.groupAccount.rows[S._gaEditKey]) {
      Object.assign(S.groupAccount.rows[S._gaEditKey], data);
      ERP.toast('Group account updated.', 'success');
    } else {
      S.groupAccount.rows.unshift(data);
      ERP.toast('Group account saved.', 'success');
    }
    S._gaEditKey = null;
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['ga-del'] = function (el) {
    S.groupAccount.rows.splice(parseInt(el.getAttribute('data-key'), 10), 1); ERP.rerender();
  };
  ERP.actions['ga-export'] = function () {
    ERP.exportXlsx('group_account.xlsx', 'Group Account', ['No.', 'Group Name', 'Account#', 'Account Name'],
      S.groupAccount.rows.map(function (r, i) { return [i + 1, r.group, r.acc, r.accname]; }));
  };

  // ---------------- Dimension Setup ----------------
  ERP.routes['dimsetup'] = {
    render: function () {
      var st = S.dimsetupRows;
      var actions = btn('btn-primary', 'fa-refresh', 'Refresh', 'ds-refresh') + btn('btn-primary', '', 'Close', 'close');
      var head = '<tr>' + th('Account #', false, false) + th('Account Name', false, 'fa-sort-asc') + th('Entry Caption', false, false) + th('Filter Caption', false, false) +
        th('Sequence', false, false) + th('Used ?', false, false) + th('Action', false, false) + '</tr>';
      var rows = st.map(function (r, i) {
        return '<tr><td>' + esc(r.kode) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.entry) + '</td><td>' + esc(r.filter) + '</td>' +
          '<td>' + r.seq + '</td><td>' + r.used + '</td><td class="center"><i class="fa fa-pencil icon-act" data-act="ds-edit" data-key="' + i + '"></i></td></tr>';
      }).join('');
      var body = '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing 1 to ' + st.length + ' of ' + st.length + ' entries</span><span></span>' + ERP.pager('dimsetupRows', 1, 1) + '</div>';
      return card('Dimension Account', actions, body, { tight: true });
    }
  };
  ERP.actions['ds-refresh'] = function () { ERP.toast('Refreshed.'); ERP.rerender(); };
  ERP.actions['ds-edit'] = function (el) {
    var i = parseInt(el.getAttribute('data-key'), 10);
    var r = S.dimsetupRows[i];
    if (!r) return;
    ERP.openModal('Edit Dimension - ' + esc(r.kode),
      '<div class="form-grid"><label>Account Name</label><input class="form-control" id="dsf-nama" value="' + esc(r.nama) + '">' +
      '<label>Entry Caption</label><input class="form-control" id="dsf-entry" value="' + esc(r.entry) + '">' +
      '<label>Filter Caption</label><input class="form-control" id="dsf-filter" value="' + esc(r.filter) + '">' +
      '<label>Sequence</label><input class="form-control" type="number" id="dsf-seq" value="' + r.seq + '">' +
      '<label>Used ?</label><select class="form-control" id="dsf-used"><option value="1"' + (r.used === 1 ? ' selected' : '') + '>1</option><option value="0"' + (r.used === 0 ? ' selected' : '') + '>0</option></select></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'ds-save', 'data-key="' + i + '"'));
  };
  ERP.actions['ds-save'] = function (el) {
    var i = parseInt(el.getAttribute('data-key'), 10);
    var r = S.dimsetupRows[i];
    if (r) {
      r.nama = val('dsf-nama', r.nama); r.entry = val('dsf-entry', r.entry); r.filter = val('dsf-filter', r.filter);
      r.seq = parseInt(val('dsf-seq', String(r.seq)), 10) || r.seq; r.used = parseInt(val('dsf-used', String(r.used)), 10);
    }
    ERP.closeModal(); ERP.toast('Dimension updated.', 'success'); ERP.rerender();
  };

  // ---------------- Accrued Template ----------------
  function atFiltered(st) {
    var dv = String(st.dimval || '').trim().toLowerCase();
    var ac = String(st.acccode || '').trim().toLowerCase();
    var an = String(st.accname || '').trim().toLowerCase();
    var vn = String(st.vendor || '').trim().toLowerCase();
    var dimField = st.dim === 'Project' ? 'proj' : st.dim === 'Budget Item' ? 'budget' : 'dept';
    var out = [];
    st.rows.forEach(function (r, i) {
      if (dv && String(r[dimField] || '').toLowerCase().indexOf(dv) < 0) return;
      if (ac && String(r.dbacc || '').toLowerCase().indexOf(ac) < 0 && String(r.cracc || '').toLowerCase().indexOf(ac) < 0) return;
      if (an && String(r.dbname || '').toLowerCase().indexOf(an) < 0 && String(r.crname || '').toLowerCase().indexOf(an) < 0) return;
      if (vn && String(r.vendor || '').toLowerCase().indexOf(vn) < 0) return;
      out.push(Object.assign({}, r, { _i: i }));
    });
    return out;
  }
  ERP.routes['accrued-template'] = {
    render: function () {
      var st = S.accrued;
      var pg = ERP.paginate(atFiltered(st), st);
      var actions = btn('btn-primary', '', 'Add', 'at-add') + btn('btn-primary', 'fa-filter', 'Filter', 'at-toggle-filter') + btn('btn-primary', '', 'Close', 'close');
      var filterHtml = '';
      if (st.filterOpen) {
        filterHtml = '<div class="filter-row">' +
          '<label class="fld"><span class="lbl">Dimension</span><select class="form-control green" style="width:150px" id="at-dim">' +
          ['Project', 'Budget Item', 'Departement'].map(function (d) { return '<option' + (d === st.dim ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label>' +
          '<label class="fld"><span class="lbl">Dimension Value</span><input class="form-control" style="width:180px" placeholder="Dimension Value" id="at-dimval" value="' + esc(st.dimval) + '"></label>' +
          '<label class="fld"><span class="lbl">Account Code</span><input class="form-control" style="width:130px" placeholder="Account Code" id="at-acccode" value="' + esc(st.acccode) + '"></label>' +
          '<label class="fld"><span class="lbl">Account Name</span><input class="form-control" style="width:200px" placeholder="Account Name" id="at-accname" value="' + esc(st.accname) + '"></label>' +
          '<label class="fld"><span class="lbl">Vendor/Supplier</span><input class="form-control" style="width:160px" placeholder="Vendor/Supplier" id="at-vendor" value="' + esc(st.vendor) + '"></label>' +
          btn('btn-primary btn-sm', '', 'Apply Filter', 'at-apply') + btn('btn-light btn-sm', '', 'Clear Filter', 'at-clear') + '</div>';
      }
      var head = '<tr>' + th('Nomor', false, false) + th('DB Account#', false, 'fa-sort-asc') + th('DB Account Name', false, 'fa-sort-asc') + th('Description', false, 'fa-sort-asc') +
        th('Supplier/Vendor', false, 'fa-sort-asc') + th('Value per Month', false, 'fa-sort-asc') + th('CR Account#', false, 'fa-sort-asc') + th('CR Account Name', false, 'fa-sort-asc') +
        th('Project', false, 'fa-sort-asc') + th('Budget Item', false, 'fa-sort-asc') + th('Departement', false, 'fa-sort-asc') + th('Action', false, false) + '</tr>';
      var rows = pg.rows.length ? pg.rows.map(function (r, i) {
        return '<tr><td>' + esc(r.nomor) + '</td><td>' + esc(r.dbacc) + '</td><td>' + esc(r.dbname) + '</td><td>' + esc(r.desc) + '</td><td>' + esc(r.vendor) + '</td>' +
          '<td class="right">' + fmt(r.value) + '</td><td>' + esc(r.cracc) + '</td><td>' + esc(r.crname) + '</td><td>' + esc(r.proj) + '</td><td>' + esc(r.budget) + '</td><td>' + esc(r.dept) + '</td>' +
          '<td class="center"><i class="fa fa-pencil icon-act" data-act="at-edit" data-key="' + r._i + '"></i>| <i class="fa fa-trash icon-act danger" data-act="at-del" data-key="' + r._i + '"></i></td></tr>';
      }).join('') : '<tr><td colspan="12" class="empty-cell">There are no records to show</td></tr>';
      var body = filterHtml + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <select class="form-control sm" style="width:70px" id="at-limit">' +
        [10, 20, 30, 50, 70, 90, 120].map(function (n) { return '<option' + (st.limit === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></span>' +
        ERP.pager('accrued', pg.page, pg.pages) + '</div>';
      return card('Accrued Template - Reguler Cost', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('at-limit');
      if (lim) lim.addEventListener('change', function () { S.accrued.limit = parseInt(this.value, 10) || 10; S.accrued.page = 1; ERP.rerender(); });
    }
  };
  ERP.actions['at-toggle-filter'] = function () { S.accrued.filterOpen = !S.accrued.filterOpen; ERP.rerender(); };
  ERP.actions['at-apply'] = function () {
    S.accrued.dim = val('at-dim', 'Project');
    S.accrued.dimval = val('at-dimval', '');
    S.accrued.acccode = val('at-acccode', '');
    S.accrued.accname = val('at-accname', '');
    S.accrued.vendor = val('at-vendor', '');
    S.accrued.page = 1;
    ERP.rerender();
  };
  ERP.actions['at-clear'] = function () {
    S.accrued.dimval = ''; S.accrued.acccode = ''; S.accrued.accname = ''; S.accrued.vendor = ''; S.accrued.page = 1;
    ERP.rerender();
  };
  function accruedModal(r) {
    var v = function (x) { return esc(x == null ? '' : x); };
    return '<div class="form-grid"><label>Nomor</label><input class="form-control" id="atf-nomor" value="' + v(r.nomor) + '">' +
      '<label>DB Account</label><input class="form-control" id="atf-dbacc" placeholder="Account# | Account Name" value="' + v((r.dbacc || '') + (r.dbname ? ' | ' + r.dbname : '')) + '">' +
      '<label>CR Account</label><input class="form-control" id="atf-cracc" placeholder="Account# | Account Name" value="' + v((r.cracc || '') + (r.crname ? ' | ' + r.crname : '')) + '">' +
      '<label>Description</label><input class="form-control" id="atf-desc" value="' + v(r.desc) + '">' +
      '<label>Supplier/Vendor</label><input class="form-control" id="atf-vendor" value="' + v(r.vendor) + '">' +
      '<label>Value per Month</label><input class="form-control" type="number" step="0.01" id="atf-value" value="' + (Number(r.value) || 0) + '">' +
      '<label>Project</label><input class="form-control" id="atf-proj" value="' + v(r.proj) + '">' +
      '<label>Budget Item</label><input class="form-control" id="atf-budget" value="' + v(r.budget) + '">' +
      '<label>Departement</label><input class="form-control" id="atf-dept" value="' + v(r.dept) + '"></div>';
  }
  ERP.actions['at-add'] = function () {
    S._atEditKey = null;
    ERP.openModal('Add Accrued Template', accruedModal({ value: 0 }),
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'at-save'));
  };
  ERP.actions['at-edit'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    var r = S.accrued.rows[key];
    if (!r) return;
    S._atEditKey = key;
    ERP.openModal('Edit Accrued Template', accruedModal(r),
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'at-save'));
  };
  ERP.actions['at-save'] = function () {
    var no = val('atf-nomor').trim();
    if (!no) { ERP.toast('Nomor is required.', 'error'); return; }
    var db = val('atf-dbacc').split('|'), cr = val('atf-cracc').split('|');
    var data = {
      nomor: no, dbacc: (db[0] || '').trim(), dbname: (db[1] || '').trim(), desc: val('atf-desc').trim(),
      vendor: val('atf-vendor').trim(), value: Number(val('atf-value', '0')) || 0,
      cracc: (cr[0] || '').trim(), crname: (cr[1] || '').trim(),
      proj: val('atf-proj').trim(), budget: val('atf-budget').trim(), dept: val('atf-dept').trim()
    };
    if (S._atEditKey != null && S.accrued.rows[S._atEditKey]) {
      Object.assign(S.accrued.rows[S._atEditKey], data);
      ERP.toast('Accrued template updated.', 'success');
    } else {
      S.accrued.rows.unshift(data);
      ERP.toast('Accrued template saved.', 'success');
    }
    S._atEditKey = null;
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['at-del'] = function (el) { S.accrued.rows.splice(parseInt(el.getAttribute('data-key'), 10), 1); ERP.rerender(); };

  // ---------------- Project ----------------
  function projectFiltered(st) {
    return S.project.rows.filter(function (r) {
      if (st.q && (r.code + ' ' + r.name).toLowerCase().indexOf(st.q.toLowerCase()) < 0) return false;
      if (st.type && r.type !== st.type) return false;
      return true;
    });
  }
  ERP.routes['project'] = {
    render: function () {
      var st = S.project;
      var rows = projectFiltered(st);
      var pg = ERP.paginate(rows, st);
      var actions = btn('btn-primary', '', 'Add', 'proj-add') + btn('btn-primary', '', 'Close', 'close');
      var filters = '<div class="filter-row" style="margin-bottom:10px">' +
        '<input class="form-control" style="width:270px" id="proj-q" value="' + esc(st.q) + '">' +
        '<select class="form-control" style="width:270px" id="proj-type"><option value="">--ALL--</option><option' + (st.type === 'Reguler' ? ' selected' : '') + '>Reguler</option><option' + (st.type === 'Project' ? ' selected' : '') + '>Project</option></select>' +
        btn('btn-primary btn-sm', '', 'Apply Filter', 'proj-apply') + btn('btn-light btn-sm', '', 'Clear Filter', 'proj-clear') + '</div>';
      var head = '<tr>' + th('Project Code', false, 'fa-sort-asc') + th('Project Name', false, 'fa-sort-asc') + th('Project Type', false, 'fa-sort-asc') + th('Description', false, 'fa-sort-asc') +
        th('Customer Name', false, 'fa-sort-asc') + th('Customer Order#', false, 'fa-sort-asc') + th('Active', false, false) + th('Action', false, false) + '</tr>';
      var bodyRows = pg.rows.length ? pg.rows.map(function (r, i) {
        return '<tr><td>' + esc(r.code) + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.type) + '</td><td>' + esc(r.desc) + '</td>' +
          '<td>' + esc(r.customer) + '</td><td>' + esc(r.order) + '</td><td>' + esc(r.active) + '</td>' +
          '<td class="center"><i class="fa fa-pencil icon-act" data-act="proj-edit" data-key="' + (pg.start + i) + '"></i>| <i class="fa fa-trash icon-act danger" data-act="proj-del" data-key="' + (pg.start + i) + '"></i></td></tr>';
      }).join('') : '<tr><td colspan="8" class="empty-cell">There are no records to show</td></tr>';
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <select class="form-control sm" style="width:70px" id="proj-limit">' +
        [10, 20, 30, 50, 70, 90, 120].map(function (n) { return '<option' + (st.limit === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></span>' +
        ERP.pager('project', pg.page, pg.pages) + '</div>';
      return card('List of Project', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('proj-limit');
      if (lim) lim.addEventListener('change', function () { S.project.limit = parseInt(this.value, 10) || 10; S.project.page = 1; ERP.rerender(); });
    }
  };
  ERP.actions['proj-apply'] = function () {
    S.project.q = val('proj-q', ''); S.project.type = val('proj-type', ''); S.project.page = 1; ERP.rerender();
  };
  ERP.actions['proj-clear'] = function () { S.project.q = ''; S.project.type = ''; S.project.page = 1; ERP.rerender(); };
  function projectModal(r) {
    var v = function (x) { return esc(x == null ? '' : x); };
    r = r || {};
    return '<div class="form-grid"><label>Project Code</label><input class="form-control" id="pj-code" value="' + v(r.code) + '">' +
      '<label>Project Name</label><input class="form-control" id="pj-name" value="' + v(r.name) + '">' +
      '<label>Project Type</label><select class="form-control" id="pj-type"><option' + (r.type !== 'Project' ? ' selected' : '') + '>Reguler</option><option' + (r.type === 'Project' ? ' selected' : '') + '>Project</option></select>' +
      '<label>Description</label><input class="form-control" id="pj-desc" value="' + v(r.desc) + '">' +
      '<label>Customer Name</label><input class="form-control" id="pj-customer" value="' + v(r.customer) + '">' +
      '<label>Customer Order#</label><input class="form-control" id="pj-order" value="' + v(r.order) + '"></div>';
  }
  ERP.actions['proj-add'] = function () {
    S._projEditKey = null;
    ERP.openModal('Add Project', projectModal(null),
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'proj-save'));
  };
  ERP.actions['proj-edit'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    var row = projectFiltered(S.project)[key];
    if (!row) return;
    S._projEditKey = S.project.rows.indexOf(row);
    ERP.openModal('Edit Project', projectModal(row),
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'proj-save'));
  };
  ERP.actions['proj-save'] = function () {
    var code = val('pj-code').trim();
    if (!code) { ERP.toast('Project Code is required.', 'error'); return; }
    var data = { code: code, name: val('pj-name').trim(), type: val('pj-type', 'Reguler'), desc: val('pj-desc').trim(), customer: val('pj-customer').trim(), order: val('pj-order').trim(), active: '1' };
    if (S._projEditKey != null && S.project.rows[S._projEditKey]) {
      Object.assign(S.project.rows[S._projEditKey], data);
      ERP.toast('Project updated.', 'success');
    } else {
      S.project.rows.unshift(data);
      ERP.toast('Project saved.', 'success');
    }
    S._projEditKey = null;
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['proj-del'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    var filtered = projectFiltered(S.project);
    var row = filtered[key];
    if (row) {
      var idx = S.project.rows.indexOf(row);
      if (idx >= 0) S.project.rows.splice(idx, 1);
    }
    ERP.rerender();
  };

  // ---------------- Project Job Type ----------------
  ERP.routes['project-job-type'] = {
    render: function () {
      var st = S.jobType;
      var pg = ERP.paginate(st.rows, st);
      var actions = btn('btn-primary', '', 'Add', 'jt-add') + btn('btn-primary', '', 'Close', 'close');
      var head = '<tr>' + th('No.', false, false) + th('Job Type Name', false, 'fa-sort-desc') + th('Description', false, 'fa-sort-asc') + th('Action', false, false) + '</tr>';
      var rows = pg.rows.length ? pg.rows.map(function (r, i) {
        return '<tr><td>' + (pg.start + i + 1) + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.desc) + '</td>' +
          '<td class="center"><i class="fa fa-pencil icon-act" data-act="jt-edit" data-key="' + (pg.start + i) + '"></i>| <i class="fa fa-trash icon-act danger" data-act="jt-del" data-key="' + (pg.start + i) + '"></i></td></tr>';
      }).join('') : '<tr><td colspan="4" class="empty-cell">There are no records to show</td></tr>';
      var body = '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span><span></span>' + ERP.pager('jobType', pg.page, pg.pages) + '</div>';
      return card('Project Job Type', actions, body, { tight: true });
    }
  };
  function jobTypeModal(r) {
    r = r || {};
    return '<div class="form-grid"><label>Job Type Name</label><input class="form-control" id="jt-name" value="' + esc(r.name || '') + '">' +
      '<label>Description</label><textarea class="form-control" id="jt-desc">' + esc(r.desc || '') + '</textarea></div>';
  }
  ERP.actions['jt-add'] = function () {
    S._jtEditKey = null;
    ERP.openModal('Add Project Job Type', jobTypeModal(null),
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'jt-save'));
  };
  ERP.actions['jt-edit'] = function (el) {
    var key = parseInt(el.getAttribute('data-key'), 10);
    var r = S.jobType.rows[key];
    if (!r) return;
    S._jtEditKey = key;
    ERP.openModal('Edit Project Job Type', jobTypeModal(r),
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'jt-save'));
  };
  ERP.actions['jt-save'] = function () {
    var name = val('jt-name').trim();
    if (!name) { ERP.toast('Job Type Name is required.', 'error'); return; }
    var data = { name: name, desc: val('jt-desc').trim() };
    if (S._jtEditKey != null && S.jobType.rows[S._jtEditKey]) {
      Object.assign(S.jobType.rows[S._jtEditKey], data);
      ERP.toast('Job type updated.', 'success');
    } else {
      S.jobType.rows.unshift(data);
      ERP.toast('Job type saved.', 'success');
    }
    S._jtEditKey = null;
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['jt-del'] = function (el) { S.jobType.rows.splice(parseInt(el.getAttribute('data-key'), 10), 1); ERP.rerender(); };

  // ---------------- Company Profile ----------------
  function pf(label, id, value, extra) {
    return '<div class="profile-row"><label>' + label + '</label><input class="form-control green" id="' + id + '" value="' + esc(value == null ? '' : value) + '" ' + (extra || '') + '></div>';
  }
  function accStr(code, name) {
    if (!code && !name) return '';
    return (code || '') + ' | ' + (name == null ? '' : name);
  }
  function accRow(label, id, code, name) {
    return '<div class="profile-row pf-acc-row"><label title="' + esc(label) + '">' + esc(label) + '</label>' +
      '<div class="input-group"><input class="form-control" id="' + id + '" value="' + esc(accStr(code, name)) + '">' +
      '<button type="button" class="btn cp-lookup-btn" data-act="cp-lookup"><i class="fa fa-search"></i></button></div></div>';
  }
  function configPanel(suffix) {
    var c = D.company;
    return '<div class="pf-accounts">' +
      '<div>' +
      accRow('VAT IN Account', 'cp-vatin' + suffix, c.vatInAccNo, c.vatInAccNm) +
      accRow('VAT OUT Account', 'cp-vatout' + suffix, c.vatOutAccNo, c.vatOutAccNm) +
      accRow('Bank Charges Account', 'cp-bank' + suffix, c.bankChgAccNo, c.bankChgAccNm) +
      accRow('Unearned Bank Recei', 'cp-sun' + suffix, c.sunPaymAccNo, c.sunPaymAccNm) +
      '</div>' +
      '<div class="pf-accounts-mid"><label>Tarif PPN</label>' +
      '<div class="pf-ppn-row"><input class="form-control green" id="cp-ppn' + suffix + '" value="' + esc(c.tarifppn || 11) + '"><span>%</span></div></div>' +
      '<div>' +
      accRow('Advance Return Account', 'cp-advr' + suffix, c.advReturnAccNo, c.advReturnAccNm) +
      accRow('Advance Additional Account', 'cp-adva' + suffix, c.advAddionAccNo, c.advAddionAccNm) +
      accRow('Gain/(Lose) Forex Account', 'cp-forex' + suffix, c.forexAccNo, c.forexAccNm) +
      accRow('Rounded Account', 'cp-round' + suffix, c.roundAccNo, c.roundAccNm) +
      '</div></div>';
  }

  function accRowLookup(label, value, extra) {
    return '<div class="profile-row" style="grid-template-columns:230px 1fr 34px">' +
      '<label>' + label + '</label><input class="form-control" value="' + esc(value || '') + '">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-act="cp-lookup"><i class="fa fa-search"></i></button></div>' +
      (extra || '');
  }
  function configPanel2() {
    var c = D.company;
    function acc(cd, nm) { return (cd || nm) ? ((cd || '') + ' | ' + (nm || '')) : ''; }
    var bank1 = '<div class="profile-row" style="grid-template-columns:230px 1fr 34px 140px">' +
      '<label>#1 Invoice payment Bank Account</label><input class="form-control" value="' + esc(acc(c.inv_bankkode, c.inv_bankName)) + '">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-act="cp-lookup"><i class="fa fa-search"></i></button>' +
      '<span style="display:flex;align-items:center;gap:8px"><span style="font-size:12px">Acc.No.</span><input class="form-control" disabled value="' + esc(c.inv_bankAccNo || '') + '"></span></div>';
    var bank2 = '<div class="profile-row" style="grid-template-columns:230px 1fr 34px 140px">' +
      '<label>#2 Invoice payment Bank Account</label><button type="button" class="btn btn-danger btn-sm" data-act="cp-bank2-clear"><i class="fa fa-close"></i></button>' +
      '<input class="form-control" value="' + esc(acc(c.inv_bankkode2, c.inv_bankName2)) + '">' +
      '<span style="display:flex;align-items:center;gap:8px"><span style="font-size:12px">Acc.No.</span><input class="form-control" disabled value="' + esc(c.inv_bankAccNo2 || '') + '"></span></div>';
    var pfRow = function (label, id, value) {
      return '<div class="profile-row" style="grid-template-columns:150px 1fr"><label>' + label + '</label><input class="form-control" id="' + id + '" value="' + esc(value || '') + '"></div>';
    };
    return '<div class="profile-cols" style="margin-top:10px">' +
      '<div>' +
      accRowLookup('Cashflow IN FLOW Default', acc(c.cashinflowNo, c.cashinflowNm)) +
      accRowLookup('Cashflow Revaluation Bank FCY', acc(c.cashflowRevalNo, c.cashflowRevalNm)) +
      accRowLookup('Cashflow Bank Internal Transfer', acc(c.cashflowPinbukNo, c.cashflowPinbukNm)) +
      bank1 + bank2 +
      '</div>' +
      '<div>' +
      pfRow('Prefix AR Invoice', 'cp-prefix-arinv', c.prefix_arinv) +
      pfRow('Prefix Cash Advance', 'cp-prefix-advan', c.prefix_advan) +
      pfRow('Prefix Expense reimburs', 'cp-prefix-expen', c.prefix_expen) +
      pfRow('Prefix Fixed Asset', 'cp-prefix-fa', c.prefix_fa) +
      pfRow('Prefix Vendor', 'cp-prefix-vendor', c.prefix_vendor) +
      '</div></div>';
  }

  ERP.routes['company-profile'] = {
    render: function () {
      var c = D.company;
      var actions = btn('btn-primary', 'fa-save', 'Save', 'cp-save') + btn('btn-danger', 'fa-times', 'Close', 'close');
      var logoSrc = c.logo ? c.logo : 'assets/finara_icon.jpg';
      var top = '<div class="profile-cols">' +
        '<div>' +
        pf('Company Name', 'cp-company', c.company) +
        pf('Company Address', 'cp-addr1', c.compaddr1) +
        pf('', 'cp-addr2', c.compaddr2) +
        '<div class="profile-row" style="grid-template-columns:150px 320px"><label></label><input class="form-control green" id="cp-city" value="' + esc(c.compcity || '') + '"></div>' +
        '<div class="profile-row" style="grid-template-columns:150px 160px 160px"><label>City</label><span style="font-size:12px">for Invoice Signature</span><input class="form-control green" id="cp-city2" value="' + esc(c.compcity || '') + '"></div>' +
        '<div class="profile-row" style="grid-template-columns:150px 170px 170px"><label>Phone | Fax</label><input class="form-control" id="cp-phone" value="' + esc(c.compphone || '') + '"><input class="form-control" id="cp-fax" value="' + esc(c.compfax || '') + '" style="background:#e9ecef"></div>' +
        '<div class="profile-row" style="grid-template-columns:150px 110px 230px"><label>Local Currency (LCY)</label><select class="form-control green" id="cp-currency" style="width:100px">' +
        D.currency.map(function (x) { return '<option' + (x.value === c.matauang ? ' selected' : '') + '>' + esc(x.value) + '</option>'; }).join('') +
        '</select><span style="white-space:nowrap;font-size:12px">Web App URL</span></div>' +
        '<div class="profile-row" style="grid-template-columns:150px 1fr"><label></label><input class="form-control green" id="cp-web" value="' + esc(c.compwebsite || '') + '"></div>' +
        '</div>' +
        '<div class="profile-box" style="display:grid;grid-template-columns:1fr 190px;gap:14px">' +
        '<div>' +
        pf('NPWP', 'cp-npwp', c.npwp) + pf('NPWP Name', 'cp-npwpname', c.npwp_name) + pf('NPWP Address', 'cp-npwpaddr', c.npwp_address) +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;margin-top:6px;font-size:12.5px">' +
        '<label><input type="checkbox"' + (c.holding ? ' checked' : '') + '> Holding Company</label>' +
        '<label><input type="checkbox"> Advertising Sales</label>' +
        '<label><input type="checkbox"' + (c.use_procure ? ' checked' : '') + '> Use Procurement Modul</label>' +
        '<label><input type="checkbox"> News Paper Sales</label>' +
        '<label><input type="checkbox"' + (c.use_wfservice ? ' checked' : '') + '> use Workflow Services</label>' +
        '<label>Banner Colour <input type="color" value="#000000" style="width:60px;height:24px;vertical-align:middle;margin-left:8px"></label>' +
        '</div></div>' +
        '<div><div class="company-logo-box"><img src="' + logoSrc + '" alt="Logo" style="max-width:150px;max-height:110px"></div>' +
        '<button type="button" class="btn btn-primary logo-box-btn" style="width:100%" data-act="cp-upload"><i class="fa fa-upload"></i> Upload Company Logo</button></div>' +
        '</div></div>';
      var accounts = '<div style="margin-top:16px">' + configPanel('0') + '</div>';
      var tabs = '<div class="tabs" style="margin-top:16px"><button type="button" class="tab-btn ' + (S.companyTab !== '2' ? 'active' : '') + '" data-act="cp-tab" data-tab="1">CONFIGURATION #1</button>' +
        '<button type="button" class="tab-btn ' + (S.companyTab === '2' ? 'active' : '') + '" data-act="cp-tab" data-tab="2">CONFIGURATION #2</button></div>' +
        '<div id="cp-config1" style="' + (S.companyTab === '2' ? 'display:none' : '') + '">' + configPanel('1') + '</div>' +
        '<div id="cp-config2" style="' + (S.companyTab === '2' ? '' : 'display:none') + '">' + configPanel2() + '</div>';

      var bottom = '<div class="profile-cols" style="margin-top:14px">' +
        '<div>' +
        pf('Name of Signer Invoice', 'cp-sinv', c.invSignNm) + pf('Title of Signer Invoice', 'cp-tinv', c.invSignTtl) +
        pf('Name of Signer Tax', 'cp-stax', c.taxSignNm) + pf('Title of Signer Tax', 'cp-ttax', c.taxSignTtl) +
        pf('Name of Signer Sales', 'cp-ssales', c.soSignNm) + pf('Title of Signer Sales', 'cp-tsales', c.soSignTtl) +
        '</div>' +
        '<div class="aging-grid">' +
        '<div class="aging-box"><h6>AR Customer Aging Grouping</h6>' +
        ['#1|0|30|', '#2|30|60|', '#3|60|90|', '#4|90|180|', '#5|18|270|'].map(function (s) {
          var p = s.split('|'); return '<div class="aging-row"><span>Aging ' + p[0] + '</span><input class="form-control" value="' + p[1] + '"><span>days until</span><input class="form-control" value="' + p[2] + '"><span>days</span></div>';
        }).join('') + '<div class="aging-row"><span>Aging #6</span><input class="form-control" value="' + (c.arAge5 || 27) + '"><span>days</span><span style="grid-column:span 2">AND MORE</span></div></div>' +
        '<div class="aging-box"><h6>AP Vendor Aging Grouping</h6>' +
        ['#1|0|30|', '#2|30|60|', '#3|60|90|', '#4|90|180|'].map(function (s) {
          var p = s.split('|'); return '<div class="aging-row"><span>Aging ' + p[0] + '</span><input class="form-control" value="' + p[1] + '"><span>days until</span><input class="form-control" value="' + p[2] + '"><span>days</span></div>';
        }).join('') + '<div class="aging-row"><span>Aging #5</span><input class="form-control" value="' + (c.apAge4 || 18) + '"><span>days</span><span style="grid-column:span 2">AND MORE</span></div></div>' +
        '</div></div>' +
        '<div style="text-align:center;margin-top:14px">' + btn('btn-primary', 'fa-save', 'Save', 'cp-save') + ' ' + btn('btn-danger', 'fa-times', 'Close', 'close') + '</div>';

      var body = top + accounts + tabs + bottom;
      return card('COMPANY PROFILE', actions, body, { tight: true });
    }
  };
  S.companyTab = '1';
  ERP.actions['cp-tab'] = function (el) {
    S.companyTab = el.getAttribute('data-tab') || '1';
    document.querySelectorAll('[data-act="cp-tab"]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === S.companyTab);
    });
    var c1 = document.getElementById('cp-config1'), c2 = document.getElementById('cp-config2');
    if (c1) c1.style.display = S.companyTab === '1' ? '' : 'none';
    if (c2) c2.style.display = S.companyTab === '2' ? '' : 'none';
  };
  ERP.actions['cp-upload'] = function () {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        D.company.logo = fr.result;
        var img = document.querySelector('.company-logo-box img');
        if (img) img.src = fr.result;
        ERP.toast('Company logo updated.', 'success');
      };
      fr.readAsDataURL(f);
    });
    inp.click();
  };
  ERP.actions['cp-lookup'] = function (el) {
    var row = el.closest ? el.closest('.profile-row') : null;
    var target = row ? row.querySelector('input:not([disabled])') : null;
    if (!target) return;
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
      target.value = opt.getAttribute('data-val');
      ERP.closeModal();
    });
  };
  ERP.actions['cp-bank2-clear'] = function (el) {
    D.company.inv_bankkode2 = ''; D.company.inv_bankName2 = ''; D.company.inv_bankAccNo2 = '';
    var row = el.closest ? el.closest('.profile-row') : null;
    if (row) Array.prototype.forEach.call(row.querySelectorAll('input'), function (i) { i.value = ''; });
    ERP.toast('Bank account #2 cleared.', 'success');
  };
  ERP.actions['cp-save'] = function () {
    var c = D.company;
    function set(id, field) { var el = document.getElementById(id); if (el) c[field] = el.value; }
    function setAcc(id, noField, nmField) {
      var el = document.getElementById(id);
      if (!el) return;
      var p = el.value.split('|');
      c[noField] = (p[0] || '').trim();
      if (p.length > 1) c[nmField] = p.slice(1).join('|').trim();
    }
    set('cp-company', 'company'); set('cp-addr1', 'compaddr1'); set('cp-addr2', 'compaddr2');
    set('cp-city', 'compcity'); set('cp-phone', 'compphone'); set('cp-fax', 'compfax');
    set('cp-currency', 'matauang'); set('cp-web', 'compwebsite');
    set('cp-npwp', 'npwp'); set('cp-npwpname', 'npwp_name'); set('cp-npwpaddr', 'npwp_address');
    set('cp-city2', 'compcity');
    var suffixes = ['0'];
    if (S.companyTab === '1') suffixes.push('1');
    suffixes.forEach(function (s) {
      setAcc('cp-vatin' + s, 'vatInAccNo', 'vatInAccNm');
      setAcc('cp-vatout' + s, 'vatOutAccNo', 'vatOutAccNm');
      setAcc('cp-bank' + s, 'bankChgAccNo', 'bankChgAccNm');
      setAcc('cp-sun' + s, 'sunPaymAccNo', 'sunPaymAccNm');
      setAcc('cp-advr' + s, 'advReturnAccNo', 'advReturnAccNm');
      setAcc('cp-adva' + s, 'advAddionAccNo', 'advAddionAccNm');
      setAcc('cp-forex' + s, 'forexAccNo', 'forexAccNm');
      setAcc('cp-round' + s, 'roundAccNo', 'roundAccNm');
      set('cp-ppn' + s, 'tarifppn');
    });
    set('cp-prefix-arinv', 'prefix_arinv'); set('cp-prefix-advan', 'prefix_advan');
    set('cp-prefix-expen', 'prefix_expen'); set('cp-prefix-fa', 'prefix_fa');
    set('cp-prefix-vendor', 'prefix_vendor');
    set('cp-sinv', 'invSignNm'); set('cp-tinv', 'invSignTtl');
    set('cp-stax', 'taxSignNm'); set('cp-ttax', 'taxSignTtl');
    set('cp-ssales', 'soSignNm'); set('cp-tsales', 'soSignTtl');
    ERP.toast('Company profile saved.', 'success');
    ERP.rerender();
  };
})();
