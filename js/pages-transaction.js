(function () {
  'use strict';

  var ERP = window.ERP;
  var D = ERP.data;
  var S = ERP.state;
  var esc = ERP.esc, fmt = ERP.fmt, btn = ERP.btn, card = ERP.card, th = ERP.th;

  function likeMatch(pattern, value) {
    var p = String(pattern || '').trim().toLowerCase();
    if (!p) return true;
    var v = String(value == null ? '' : value).toLowerCase();
    if (p.indexOf('%') >= 0) {
      var re = new RegExp('^' + p.split('%').map(function (x) {
        return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('.*') + '$');
      return re.test(v);
    }
    return v.indexOf(p) >= 0;
  }
  function bookGroupMatch(group, kode) {
    if (!group || group === '-- All Source -') return true;
    var code = String(kode || '').toUpperCase();
    if (group === '-- AP Related --') return code.indexOf('AP') === 0;
    if (group === '-- AR Related --') return code.indexOf('AR') === 0;
    if (group === '-- ADVANCE Related --') return code.indexOf('ADV') === 0;
    if (group === '-- JV Manual --') return code === 'JV' || code === 'YEA';
    if (group === '-- Bank --') return code === 'BANKIN' || code === 'BANKOUT';
    if (group === '-- Inventory --') return code === 'INVO';
    var m = (D.kodejurnal || []).filter(function (k) { return String(k.text || '').trim().toLowerCase() === group.trim().toLowerCase(); })[0];
    return m ? code === m.value : true;
  }
  function dimCodeNameMap(dim) {
    var map = {};
    if (dim === 'Project') (D.gl || []).forEach(function (r) { if (r.proj) map[r.proj] = r.projname || r.proj; });
    if (dim === 'Budget Item') (D.gl || []).forEach(function (r) { if (r.budget) map[r.budget] = r.budgetname || r.budget; });
    if (dim === 'Departement') (S.dimvalRows || []).forEach(function (r) { if (r.DimColDesc === 'Departement' && r.kode) map[r.kode] = r.nama || r.kode; });
    return map;
  }
  function dimCodeFor(dim, val) {
    val = String(val == null ? '' : val).trim();
    if (!val) return '';
    var map = dimCodeNameMap(dim);
    if (map[val]) return val;
    var low = val.toLowerCase(), found = '';
    Object.keys(map).forEach(function (code) {
      if (!found && String(map[code] || '').toLowerCase() === low) found = code;
    });
    return found;
  }
  function dimLabel(dim, val) {
    val = String(val == null ? '' : val).trim();
    if (!val) return '';
    var code = dimCodeFor(dim, val);
    if (!code) return val;
    var map = dimCodeNameMap(dim);
    var name = (String(map[code] || '') === code) ? '' : String(map[code] || '');
    if (!name) return code + ' | ' + val;
    return code + ' | ' + (val.toLowerCase() === name.toLowerCase() ? name : val);
  }
  function bookDimMatch(row, dim, val) {
    var q = String(val || '').trim().toLowerCase();
    if (!q) return true;
    var field = dim === 'Project' ? 'proj' : dim === 'Budget Item' ? 'budget' : 'dept';
    var raw = String(row[field] || '').toLowerCase();
    if (!raw) return false;
    var map = dimCodeNameMap(dim);
    var codes = Object.keys(map).filter(function (code) {
      var nm = String(map[code] || '').toLowerCase();
      return code.toLowerCase().indexOf(q) === 0 || nm.indexOf(q) >= 0;
    });
    for (var i = 0; i < codes.length; i++) {
      if (raw === codes[i].toLowerCase() || raw === String(map[codes[i]] || '').toLowerCase()) return true;
    }
    return raw.indexOf(q) >= 0;
  }
  function bookRows() {
    var st = S.book;
    var rows = S.buku.map(function (r, i) { return Object.assign({}, r, { _idx: i }); }).filter(function (r) {
      var d = ERP.wibDate(r.tanggal);
      if (st.from && d < st.from) return false;
      if (st.to && d > st.to) return false;
      if (!likeMatch(st.desc, r.uraian)) return false;
      if (!likeMatch(st.nomor, r.nomor)) return false;
      if (!bookGroupMatch(st.group, r.kodejurnal)) return false;
      if (!bookDimMatch(r, st.dim, st.dimval)) return false;
      var acc = String(r.kodeacc || '');
      if (st.accFrom && acc < st.accFrom) return false;
      if (st.accTo && acc > st.accTo) return false;
      if (!likeMatch(st.reff, r.reff)) return false;
      return true;
    });
    if (st.sort) {
      var k = st.sort, dir = st.sortDir === 'desc' ? -1 : 1;
      rows.sort(function (a, b) {
        var av = a[k], bv = b[k];
        if (k === 'debit' || k === 'credit') return (Number(av) - Number(bv)) * dir;
        return String(av == null ? '' : av).localeCompare(String(bv == null ? '' : bv), undefined, { numeric: true, sensitivity: 'base' }) * dir;
      });
    }
    return rows;
  }
  ERP.bookRows = bookRows;
  function bookTh(label, key, right) {
    var icon = S.book.sort === key ? (S.book.sortDir === 'asc' ? 'fa-sort-asc' : 'fa-sort-desc') : 'fa-sort';
    return '<th class="sortable' + (right ? ' right' : '') + '" data-act="book-sort" data-key="' + key + '">' + esc(label) + ' <span class="sort"><i class="fa ' + icon + '"></i></span></th>';
  }

  // ---------------- Jurnal Link (JV submodul yang belum diposting) ----------------
  function jurnalLinkRows() {
    var st = S.inProblem;
    return S.buku.map(function (r, i) { return Object.assign({}, r, { _idx: i }); }).filter(function (r) {
      var g = String(r.kodejurnal || '');
      if (g === 'JV' || g === 'YEA') return false;
      if (r.posted) return false;
      var d = ERP.wibDate(r.tanggal);
      if (st.jlFrom && d < st.jlFrom) return false;
      if (st.jlTo && d > st.jlTo) return false;
      return true;
    });
  }
  function jurnalLinkJvs(rows) {
    var map = {};
    rows.forEach(function (r) { map[r.nomor] = true; });
    return Object.keys(map);
  }
  function openLinkingEdit(idx) {
    var r = S.buku[idx];
    if (!r) return;
    ERP.openModal('Edit Journal - ' + esc(r.nomor),
      '<div class="form-grid">' +
      '<label>JV Number</label><input class="form-control" id="je-nomor" value="' + esc(r.nomor) + '">' +
      '<label>JV Date</label><input class="form-control green" type="date" id="je-date" value="' + esc(ERP.wibDate(r.tanggal)) + '">' +
      '<label>Account</label><input class="form-control" id="je-acc" value="' + esc(r.kodeacc + ' | ' + r.namaacc) + '">' +
      '<label>Description</label><input class="form-control" id="je-desc" value="' + esc(r.uraian) + '">' +
      '<label>Reference</label><input class="form-control" id="je-ref" value="' + esc(r.reff) + '">' +
      '<label>Debit</label><input class="form-control" type="number" step="0.01" id="je-debit" value="' + r.debit + '">' +
      '<label>Credit</label><input class="form-control" type="number" step="0.01" id="je-credit" value="' + r.credit + '">' +
      '</div>', btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'jurnal-edit-save', 'data-key="' + idx + '"'));
  }
  ERP.routes['jurnal'] = {
    render: function () {
      var st = S.inProblem;
      var all = jurnalLinkRows();
      var pg = ERP.paginate(all, st);
      var sel = (st.jurnalSel || []).filter(function (i) { return S.buku[i] && !S.buku[i].posted; });
      st.jurnalSel = sel;
      var actions = btn('btn-primary', 'fa-pencil', 'Edit', 'jurnal-edit') +
        btn('btn-primary', 'fa-trash', 'Delete', 'jurnal-delete') +
        '<div class="import-wrap"><button type="button" class="btn btn-primary" data-act="jurnal-posting-toggle"><i class="fa fa-check"></i> Posting' +
        (st.postingOpen ? ' <i class="fa fa-angle-up"></i>' : ' <i class="fa fa-angle-down"></i>') + '</button>' +
        (st.postingOpen ? '<div class="import-menu">' +
          '<button type="button" data-act="jurnal-posting-do" data-batch="one">Posting 1 JV</button>' +
          '<button type="button" data-act="jurnal-posting-do" data-batch="selected">Posting Selected ' + sel.length + ' JV</button>' +
          '<button type="button" data-act="jurnal-posting-do" data-batch="all">Posting All JV (' + jurnalLinkJvs(all).length + ')</button></div>' : '') + '</div>' +
        btn('btn-primary', 'fa-print', 'Print JV', 'print') +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'jurnal-export') +
        btn('btn-primary', 'fa-filter', 'Filter', 'jurnal-toggle-filter') +
        btn('btn-primary', 'fa-times', 'Close', 'close');
      var head = '<tr>' + th('', false, false) + th('JV Number', false, 'fa-sort-desc') +
        th('JV Date', false) + th('Group', false) + th('Account', false) + th('Description', false, false) +
        th('Debit', false) + th('Credit', false) + th('Project', false) + th('Budget Item', false) + th('Departement', false) + '</tr>';
      var filterHtml = '';
      if (st.jlFilterOpen) {
        filterHtml = '<div class="filter-row"><span class="lbl">Trx. Date</span>' +
          '<input type="date" class="form-control sm" id="jl-from" value="' + esc(st.jlFrom || '') + '"><span class="lbl">until</span>' +
          '<input type="date" class="form-control sm" id="jl-to" value="' + esc(st.jlTo || '') + '">' +
          btn('btn-primary btn-sm', '', 'Apply Filter', 'jurnal-filter-apply') + btn('btn-light btn-sm', 'fa-eraser', 'Clear Filter', 'jurnal-filter-clear') + '</div>';
      }
      var bodyRows = '';
      if (!pg.rows.length) {
        bodyRows = '<tr><td colspan="11" class="empty-cell">There are no records to show</td></tr>';
      } else {
        pg.rows.forEach(function (r) {
          var on = sel.indexOf(r._idx) >= 0;
          bodyRows += '<tr data-act="jurnal-sel" data-key="' + r._idx + '" style="cursor:pointer' + (on ? ';background:#e8f1fa' : '') + '">' +
            '<td class="center"><input type="checkbox" data-act="jurnal-sel" data-key="' + r._idx + '"' + (on ? ' checked' : '') + '></td>' +
            '<td>' + esc(r.nomor) + '</td><td>' + ERP.fmtDateLong(r.tanggal) + '</td><td>' + esc(r.kodejurnal) + '</td>' +
            '<td>' + esc(r.kodeacc) + ' | ' + esc(r.namaacc) + '</td><td>' + esc(r.uraian) + '</td>' +
            '<td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td>' +
            '<td>' + esc(dimLabel('Project', r.proj)) + '</td><td>' + esc(r.budget ? dimLabel('Budget Item', r.budget) : '') + '</td><td>' + esc(dimLabel('Departement', r.dept)) + '</td></tr>';
        });
      }
      var body = filterHtml + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries (' + jurnalLinkJvs(all).length + ' JV belum diposting)</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <input type="number" class="form-control sm" style="width:64px" value="' + st.limit + '" id="jl-limit"></span>' +
        ERP.pager('inProblem', pg.page, pg.pages) + '</div>';
      return card('Journal Link from Submodul', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('jl-limit');
      if (lim) lim.addEventListener('change', function () { var v = parseInt(this.value, 10); if (v > 0) { S.inProblem.limit = v; S.inProblem.page = 1; ERP.rerender(); } });
    }
  };
  ERP.actions['jurnal-posting-toggle'] = function () { S.inProblem.postingOpen = !S.inProblem.postingOpen; ERP.rerender(); };
  ERP.actions['jurnal-sel'] = function (el) {
    var k = parseInt(el.getAttribute('data-key'), 10);
    var list = S.inProblem.jurnalSel || (S.inProblem.jurnalSel = []);
    var at = list.indexOf(k);
    if (at >= 0) list.splice(at, 1); else list.push(k);
    ERP.rerender();
  };
  ERP.actions['jurnal-edit'] = function () {
    var list = S.inProblem.jurnalSel || [];
    if (!list.length) { ERP.toast('Centang satu baris jurnal dulu.', 'error'); return; }
    openLinkingEdit(list[0]);
  };
  ERP.actions['jurnal-edit-save'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var r = S.buku[idx];
    if (!r) { ERP.closeModal(); return; }
    r.nomor = document.getElementById('je-nomor').value;
    r.tanggal = document.getElementById('je-date').value + 'T00:00:00.000Z';
    var acc = document.getElementById('je-acc').value.split('|');
    r.kodeacc = (acc[0] || '').trim(); r.namaacc = (acc[1] || '').trim();
    r.uraian = document.getElementById('je-desc').value;
    r.reff = document.getElementById('je-ref').value;
    r.debit = Number(document.getElementById('je-debit').value) || 0;
    r.credit = Number(document.getElementById('je-credit').value) || 0;
    S.inProblem.jurnalSel = [];
    ERP.closeModal(); ERP.toast('Journal updated.', 'success'); ERP.rerender();
  };
  ERP.actions['jurnal-delete'] = function () {
    var list = S.inProblem.jurnalSel || [];
    if (!list.length) { ERP.toast('Centang satu baris jurnal dulu.', 'error'); return; }
    var jv = S.buku[list[0]].nomor;
    var n = S.buku.filter(function (r) { return r.nomor === jv; }).length;
    ERP.openModal('Delete Journal', '<p style="margin:0">Hapus JV <b>' + esc(jv) + '</b> (' + n + ' baris) dari Jurnal Link?</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-danger', 'fa-trash', 'Delete', 'jurnal-delete-do', 'data-jv="' + esc(jv) + '"'));
  };
  ERP.actions['jurnal-delete-do'] = function (el) {
    var jv = el.getAttribute('data-jv');
    S.buku = S.buku.filter(function (r) { return r.nomor !== jv; });
    S.inProblem.jurnalSel = [];
    ERP.closeModal(); ERP.toast('JV ' + jv + ' deleted.', 'success'); ERP.rerender();
  };
  ERP.actions['jurnal-posting-do'] = function (el) {
    var batch = el.getAttribute('data-batch') || 'all';
    var st = S.inProblem;
    var rows = jurnalLinkRows();
    var target = {};
    var sel = st.jurnalSel || [];
    if (batch === 'one' || batch === 'selected') {
      if (!sel.length) { ERP.toast('Centang minimal satu baris jurnal dulu.', 'error'); return; }
      if (batch === 'one') target[S.buku[sel[0]].nomor] = true;
      else sel.forEach(function (i) { target[S.buku[i].nomor] = true; });
    } else {
      rows.forEach(function (r) { target[r.nomor] = true; });
    }
    var lines = 0;
    S.buku.forEach(function (r) {
      var g = String(r.kodejurnal || '');
      if (r.posted || !target[r.nomor] || g === 'JV' || g === 'YEA') return;
      r.posted = true; lines++;
    });
    var posts = Object.keys(target).length;
    st.jurnalSel = []; st.postingOpen = false; st.page = 1;
    ERP.toast(posts + ' JV diposting (' + lines + ' baris).', 'success');
    ERP.rerender();
  };
  ERP.actions['jurnal-export'] = function () {
    var rows = jurnalLinkRows();
    ERP.exportXlsx('journal_link.xlsx', 'Journal Link',
      ['JV Number', 'JV Date', 'Group', 'Account Code', 'Account Name', 'Description', 'Reference', 'Debit', 'Credit', 'Project', 'Budget Item', 'Departement'],
      rows.map(function (r) { return [r.nomor, ERP.wibDate(r.tanggal), r.kodejurnal, r.kodeacc, r.namaacc, r.uraian, r.reff, Number(r.debit) || 0, Number(r.credit) || 0, r.proj, r.budget, r.dept]; }));
  };
  ERP.actions['jurnal-toggle-filter'] = function () { S.inProblem.jlFilterOpen = !S.inProblem.jlFilterOpen; ERP.rerender(); };
  ERP.actions['jurnal-filter-apply'] = function () {
    S.inProblem.jlFrom = (document.getElementById('jl-from') || {}).value || '';
    S.inProblem.jlTo = (document.getElementById('jl-to') || {}).value || '';
    S.inProblem.page = 1;
    ERP.rerender();
  };
  ERP.actions['jurnal-filter-clear'] = function () {
    S.inProblem.jlFrom = ''; S.inProblem.jlTo = ''; S.inProblem.page = 1;
    ERP.rerender();
  };

  // ---------------- Jurnal Efective (buku) ----------------
  ERP.routes['book'] = {
    render: function () {
      var st = S.book;
      var rows = bookRows();
      var pg = ERP.paginate(rows, st);
      var actions = btn('btn-primary', '', 'Add', 'book-add') +
        btn('btn-primary', '', 'Edit', 'book-edit') +
        btn('btn-primary', '', 'Delete', 'book-delete') +
        btn('btn-primary', 'fa-print', 'Print JV', 'print') +
        '<div class="import-wrap"><button type="button" class="btn btn-primary" data-act="book-import-toggle"><i class="fa fa-download"></i> Import Excel <i class="fa fa-angle-down"></i></button>' +
        (st.importOpen ? '<div class="import-menu"><button type="button" data-act="book-template">Download Template</button><button type="button" data-act="book-upload">Upload Excel</button></div>' : '') + '</div>' +
        btn('btn-primary', 'fa-file-excel-o', 'Export', 'book-export') +
        btn('btn-primary', 'fa-filter', 'Filter', 'book-toggle-filter') +
        btn('btn-primary', 'fa-times', 'Close', 'close');

      var filterHtml = '';
      if (st.filterOpen) {
        var groupOpts = ['-- All Source -', '-- AP Related --', '-- AR Related --', '-- ADVANCE Related --', '-- JV Manual --', '-- Bank --', '-- Inventory --']
          .concat((D.kodejurnal || []).map(function (k) { return k.text.trim(); }))
          .map(function (g) { return '<option' + (g === st.group ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('');
        var dimOpts = ['Project', 'Budget Item', 'Departement'].map(function (d) {
          return '<option' + (d === st.dim ? ' selected' : '') + '>' + d + '</option>';
        }).join('');
        filterHtml = '<div class="book-filter">' +
          '<div class="fg-row">' +
            '<span class="fg-lbl" style="min-width:96px">Description</span><input class="form-control" style="width:400px" id="book-desc" value="' + esc(st.desc) + '">' +
            '<span class="fg-lbl" style="min-width:100px;margin-left:22px">Journal Number</span><input class="form-control" style="width:210px" id="book-nomor" placeholder="nomor (% for wildcard)" value="' + esc(st.nomor) + '">' +
            '<span class="fg-lbl" style="min-width:auto">Group</span><select class="form-control" style="width:250px" id="book-group">' + groupOpts + '</select>' +
          '</div>' +
          '<div class="fg-row">' +
            '<span class="fg-lbl" style="min-width:96px">Dimension Name</span><select class="form-control" style="width:170px" id="book-dim">' + dimOpts + '</select>' +
            '<span class="fg-lbl" style="min-width:auto">value</span><input class="form-control" style="width:210px" id="book-dimval" placeholder="Dimension Value" value="' + esc(st.dimval) + '">' +
            '<button type="button" class="btn btn-light" data-act="book-pick-dimval" style="margin-left:-4px"><i class="fa fa-search"></i></button>' +
            '<span class="fg-lbl" style="min-width:70px;margin-left:18px">GL Account</span>' +
            '<input class="form-control" style="width:150px" id="book-acc-from" placeholder="Account Code" value="' + esc(st.accFrom) + '">' +
            '<button type="button" class="btn btn-light" data-act="book-pick-acc" data-target="book-acc-from" style="margin-left:-4px"><i class="fa fa-search"></i></button>' +
            '<span class="turn">until</span>' +
            '<input class="form-control" style="width:150px" id="book-acc-to" placeholder="Account Code" value="' + esc(st.accTo) + '">' +
            '<button type="button" class="btn btn-light" data-act="book-pick-acc" data-target="book-acc-to" style="margin-left:-4px"><i class="fa fa-search"></i></button>' +
          '</div>' +
          '<div class="fg-row">' +
            '<span class="fg-lbl" style="min-width:96px">Trx. Date</span>' +
            '<input type="date" class="form-control" style="width:140px" id="book-from" value="' + esc(st.from) + '"><span class="turn">until</span>' +
            '<input type="date" class="form-control" style="width:140px" id="book-to" value="' + esc(st.to) + '">' +
            '<span class="fg-lbl" style="min-width:70px;margin-left:18px">Reference</span><input class="form-control" style="width:210px" id="book-reff" placeholder="Reference(% wildcard)" value="' + esc(st.reff) + '">' +
            btn('btn-success btn-sm', 'fa-check', 'Apply Filter', 'book-apply-filter') +
            btn('btn-secondary btn-sm', 'fa-eraser', 'Clear Filter', 'book-clear-filter') +
          '</div>' +
          '</div>';
      }

      var head = '<tr>' + th('', false, false) + bookTh('JV Number', 'nomor') + bookTh('JV Date', 'tanggal') +
        bookTh('Account', 'kodeacc') + bookTh('Description', 'uraian') + bookTh('Reference', 'reff') +
        bookTh('Debit', 'debit', true) + bookTh('Credit', 'credit', true) + bookTh('Project', 'proj') + bookTh('Budget Item', 'budget') + bookTh('Departement', 'dept') + '</tr>';

      var bodyRows = '';
      if (!pg.rows.length) {
        bodyRows = '<tr><td colspan="11" class="empty-cell">There are no records to show</td></tr>';
      } else {
        pg.rows.forEach(function (r, i) {
          var idx = r._idx;
          var selected = st.selected === idx;
          var expanded = st.expanded === idx;
          var focused = st.focusIdx === idx;
          bodyRows += '<tr data-act="book-select" data-key="' + idx + '" class="' + (focused ? 'row-focus' : '') + '" style="cursor:pointer' + (selected ? ';outline:1px solid #3daee9' : '') + '">' +
            '<td class="center"><div class="row-menu-wrap"><button type="button" class="btn btn-sm btn-outline row-menu-btn" data-act="book-row-menu" data-key="' + idx + '" title="Actions"><i class="fa fa-play"></i></button>' +
            (st.rowMenu === idx ? '<div class="row-menu">' +
              '<button type="button" data-act="book-row-edit" data-key="' + idx + '"><i class="fa fa-pencil"></i> Edit</button>' +
              '<button type="button" data-act="book-row-print" data-key="' + idx + '"><i class="fa fa-print"></i> Print JV</button>' +
              '<button type="button" data-act="book-row-delete" data-key="' + idx + '" class="danger"><i class="fa fa-trash"></i> Delete</button></div>' : '') +
            '</div></td>' +
            '<td>' + esc(r.nomor) + '</td><td>' + ERP.fmtDateLong(r.tanggal) + '</td>' +
            '<td>' + esc(r.kodeacc) + ' | ' + esc(r.namaacc) + '</td>' +
            '<td>' + esc(r.uraian) + '</td><td>' + esc(r.reff) + '</td>' +
            '<td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td>' +
            '<td>' + esc(dimLabel('Project', r.proj)) + '</td><td>' + esc(r.budget ? dimLabel('Budget Item', r.budget) : '') + '</td><td>' + esc(dimLabel('Departement', r.dept)) + '</td></tr>';
          if (expanded) {
            bodyRows += '<tr><td></td><td colspan="10" style="background:#f0f7fc;font-size:12px">' +
              '<b>Group Jurnal:</b> ' + esc(r.kodejurnal) + ' &nbsp; | &nbsp; <b>Created By:</b> ' + esc(r.createby) +
              ' &nbsp; | &nbsp; <b>Account:</b> ' + esc(r.kodeacc) + ' ' + esc(r.namaacc) + '</td></tr>';
          }
        });
      }

      var body = '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + bodyRows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <input type="number" class="form-control sm" style="width:64px" value="' + st.limit + '" id="book-limit"></span>' +
        ERP.pager('book', pg.page, pg.pages) + '</div>';

      return card('Journal Voucher - Effective', actions, filterHtml + body, { tight: true });
    },
    mount: function () {
      var limit = document.getElementById('book-limit');
      if (limit) limit.addEventListener('change', function () {
        var v = parseInt(this.value, 10);
        if (v > 0) { S.book.limit = v; S.book.page = 1; ERP.rerender(); }
      });
      if (S.book.focusIdx != null) {
        var tr = document.querySelector('table.grid tbody tr[data-key="' + S.book.focusIdx + '"]');
        if (tr) {
          tr.scrollIntoView({ block: 'center' });
          tr.setAttribute('tabindex', '-1');
          try { tr.focus({ preventScroll: true }); } catch (e) {}
        }
      }
    }
  };

  ERP.actions['book-select'] = function (el, e) {
    if (e.target.closest('[data-act="book-expand"], [data-act="book-row-menu"]')) return;
    if (e.target.closest('.row-menu')) return;
    S.book.selected = parseInt(el.getAttribute('data-key'), 10);
    S.book.rowMenu = null;
    ERP.rerender();
  };
  ERP.actions['book-row-menu'] = function (el, e) {
    e.stopPropagation();
    var idx = parseInt(el.getAttribute('data-key'), 10);
    S.book.rowMenu = S.book.rowMenu === idx ? null : idx;
    ERP.rerender();
  };
  ERP.actions['book-row-edit'] = function (el, e) {
    e.stopPropagation();
    var r = S.buku[parseInt(el.getAttribute('data-key'), 10)];
    if (!r) return;
    var iso = ERP.wibDate(r.tanggal);
    var lines = ERP.jvLines(r.nomor, iso);
    S.jurnalForm = {
      no: r.nomor, date: iso, group: r.kodejurnal || '', remain: false, editOld: { nomor: r.nomor, date: iso },
      lines: lines.map(function (x) {
        return { account: x.kodeacc + ' | ' + x.namaacc, desc: x.uraian || '', reff: x.reff || '', debit: Number(x.debit) || 0, credit: Number(x.credit) || 0, proj: x.proj || '', budget: x.budget || '', dept: x.dept || '' };
      })
    };
    S.book.rowMenu = null;
    location.hash = '#/accounting/jurnal-form';
  };
  ERP.actions['book-row-print'] = function (el, e) {
    e.stopPropagation();
    var r = S.buku[parseInt(el.getAttribute('data-key'), 10)];
    if (!r) return;
    S.book.rowMenu = null;
    ERP.openJvPreview(r.nomor, ERP.wibDate(r.tanggal));
  };
  ERP.actions['book-row-delete'] = function (el, e) {
    e.stopPropagation();
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var r = S.buku[idx];
    if (!r) return;
    S.book.rowMenu = null;
    var iso = ERP.wibDate(r.tanggal);
    ERP.openModal('Delete Journal',
      '<p style="margin:0">Delete journal voucher <b>' + esc(r.nomor) + '</b> (' + esc(iso) + ')? Semua baris JV ini akan dihapus.</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-danger', 'fa-trash', 'Delete', 'book-row-delete-do', 'data-jv="' + esc(r.nomor) + '" data-date="' + esc(iso) + '"'));
    ERP.rerender();
  };
  ERP.actions['book-row-delete-do'] = function (el) {
    var jv = el.getAttribute('data-jv') || '';
    var iso = el.getAttribute('data-date') || '';
    var before = S.buku.length;
    S.buku = S.buku.filter(function (r) { return !(String(r.nomor) === jv && ERP.wibDate(r.tanggal) === iso); });
    ERP.bookRowsDirty = true;
    S.book.selected = null; S.book.expanded = null; S.book.focusIdx = null; S.book.rowMenu = null;
    ERP.closeModal();
    ERP.toast((before - S.buku.length) + ' journal line(s) deleted.', 'success');
    ERP.rerender();
  };
  ERP.actions['book-expand'] = function (el, e) {
    e.stopPropagation();
    var k = parseInt(el.getAttribute('data-key'), 10);
    S.book.expanded = S.book.expanded === k ? null : k;
    ERP.rerender();
  };
  ERP.actions['book-add'] = function () {
    S.jurnalForm = { no: '', date: '2026-01-31', group: (D.kodejurnal[0] && D.kodejurnal[0].value) || '', lines: [], remain: false };
    location.hash = '#/accounting/jurnal-form';
  };
  ERP.actions['book-toggle-filter'] = function () { S.book.filterOpen = !S.book.filterOpen; ERP.rerender(); };
  ERP.actions['book-apply-filter'] = function () {
    var st = S.book;
    st.desc = (document.getElementById('book-desc') || {}).value || '';
    st.nomor = (document.getElementById('book-nomor') || {}).value || '';
    st.group = (document.getElementById('book-group') || {}).value || '-- All Source -';
    st.dim = (document.getElementById('book-dim') || {}).value || 'Departement';
    st.dimval = (document.getElementById('book-dimval') || {}).value || '';
    st.accFrom = ((document.getElementById('book-acc-from') || {}).value || '').trim();
    st.accTo = ((document.getElementById('book-acc-to') || {}).value || '').trim();
    st.from = (document.getElementById('book-from') || {}).value || '';
    st.to = (document.getElementById('book-to') || {}).value || '';
    st.reff = (document.getElementById('book-reff') || {}).value || '';
    st.page = 1; ERP.rerender();
  };
  ERP.actions['book-clear-filter'] = function () {
    var st = S.book;
    st.desc = ''; st.nomor = ''; st.group = '-- All Source -'; st.dim = 'Departement'; st.dimval = '';
    st.accFrom = ''; st.accTo = ''; st.from = ''; st.to = ''; st.reff = ''; st.page = 1; ERP.rerender();
  };
  ERP.actions['book-sort'] = function (el) {
    var k = el.getAttribute('data-key');
    var st = S.book;
    if (st.sort === k) st.sortDir = st.sortDir === 'asc' ? 'desc' : 'asc';
    else { st.sort = k; st.sortDir = 'asc'; }
    st.page = 1; ERP.rerender();
  };
  ERP.actions['book-export'] = function () {
    ERP.downloadExport('list_jurnal.xlsx', 'list_jurnal.xlsx');
  };
  ERP.actions['book-import-toggle'] = function () { S.book.importOpen = !S.book.importOpen; ERP.rerender(); };
  var BOOK_IMPORT_HEADER = ['JV Number', 'JV Date', 'Account Code', 'Account Name', 'Description', 'Reference', 'Debit', 'Credit', 'Group Jurnal', 'Project', 'Budget Item', 'Departement'];
  ERP.actions['book-template'] = function () {
    S.book.importOpen = false;
    ERP.exportXlsx('journal_import_template.xlsx', 'Jurnal', BOOK_IMPORT_HEADER, [
      ['JV/2602-0001', '2026-02-01', '110101', coaNama('110101'), 'Contoh jurnal debit', 'REF-001', 100000, 0, 'JV', 'RDM', '', '0001'],
      ['JV/2602-0001', '2026-02-01', '110102', coaNama('110102'), 'Contoh jurnal kredit', 'REF-001', 0, 100000, 'JV', 'RDM', '', '0001']
    ], { plain: true });
    ERP.rerender();
  };
  function coaNama(code) {
    var a = (D.coaOptions || []).filter(function (x) { return x.kode === code; })[0];
    return a ? a.nama : '';
  }
  ERP.actions['modal-cancel'] = function () { ERP.closeModal(); };
  ERP.actions['book-upload'] = function () {
    S.book.importOpen = false;
    var im = document.querySelector('.import-menu');
    if (im) im.remove();
    ERP.openModal('Upload Excel',
      '<div class="upload-box" style="text-align:center;padding:10px 0">' +
      '<label for="file-upload" style="display:block;font-weight:700;margin-bottom:10px">Select Excel File</label>' +
      '<input type="file" id="file-upload" accept=".xlsx,.csv" class="form-control" style="height:auto;padding:8px">' +
      '<p style="margin:10px 0 4px;color:#6b7785">Pilih file .xlsx atau .csv sesuai template.</p>' +
      '<p style="margin:0;color:#98a3ad;font-size:12px">Kolom: ' + BOOK_IMPORT_HEADER.join(', ') + '</p></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-upload', 'Import', 'book-import-do'));
  };
  function parseImportDate(v) {
    v = String(v == null ? '' : v).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    var m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(v);
    if (m) return m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
    if (/^\d+(\.\d+)?$/.test(v) && Number(v) > 20000) {
      var ms = Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * 86400000;
      return new Date(ms).toISOString().slice(0, 10);
    }
    return '';
  }
  var IMPORT_ALIAS = {
    'jv number': 'nomor', 'nomor': 'nomor', 'journal number': 'nomor', 'no jurnal': 'nomor',
    'jv date': 'tanggal', 'tanggal': 'tanggal', 'date': 'tanggal', 'trx date': 'tanggal',
    'account code': 'kodeacc', 'kodeacc': 'kodeacc', 'account': 'kodeacc', 'kode account': 'kodeacc',
    'account name': 'namaacc', 'namaacc': 'namaacc', 'nama account': 'namaacc',
    'description': 'uraian', 'uraian': 'uraian', 'keterangan': 'uraian',
    'reference': 'reff', 'reff': 'reff', 'ref': 'reff',
    'debit': 'debit', 'credit': 'credit', 'kredit': 'credit',
    'group jurnal': 'kodejurnal', 'group': 'kodejurnal', 'kodejurnal': 'kodejurnal', 'group journal': 'kodejurnal',
    'project': 'proj', 'proj': 'proj', 'budget item': 'budget', 'budget': 'budget',
    'departement': 'dept', 'department': 'dept', 'dept': 'dept'
  };
  function finishBookImport(rows, fileName) {
    if (!rows || !rows.length) { ERP.toast('File kosong.', 'error'); return; }
    var header = rows[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
    var colOf = {};
    header.forEach(function (h, i) {
      var key = IMPORT_ALIAS[h];
      if (key && colOf[key] == null) colOf[key] = i;
    });
    if (colOf.nomor == null || colOf.kodeacc == null) {
      ERP.closeModal();
      ERP.toast('Header wajib: JV Number dan Account Code. Lihat template.', 'error');
      return;
    }
    var groupByText = {};
    (D.kodejurnal || []).forEach(function (k) { groupByText[String(k.text || '').trim().toLowerCase()] = k.value; groupByText[String(k.value || '').trim().toLowerCase()] = k.value; });
    var added = 0, skipped = 0, newRows = [];
    rows.slice(1).forEach(function (row) {
      function cell(k) { var i = colOf[k]; return i == null ? '' : String(row[i] == null ? '' : row[i]).trim(); }
      var nomor = cell('nomor'), code = cell('kodeacc').split('|')[0].trim();
      if (!nomor || !code) { skipped++; return; }
      var date = parseImportDate(cell('tanggal')) || '2026-01-31';
      var gRaw = cell('kodejurnal') || 'JV';
      var group = groupByText[gRaw.toLowerCase()] || gRaw;
      var name = cell('namaacc').split('|').pop().trim();
      if (!name || name === code) name = coaNama(code);
      newRows.push({
        nomor: nomor, tanggal: date + 'T00:00:00.000Z', kodeacc: code, namaacc: name,
        uraian: cell('uraian'), reff: cell('reff'),
        debit: Number(String(cell('debit')).replace(/,/g, '')) || 0,
        credit: Number(String(cell('credit')).replace(/,/g, '')) || 0,
        kodejurnal: group, createby: ERP.user.username,
        proj: cell('proj'), budget: cell('budget'), dept: cell('dept')
      });
      added++;
    });
    if (!added) {
      ERP.closeModal();
      ERP.toast('Tidak ada baris valid (perlu JV Number dan Account Code).', 'error');
      return;
    }
    newRows.slice().reverse().forEach(function (r) { S.buku.unshift(r); });
    S.book.page = 1;
    ERP.closeModal();
    ERP.toast(added + ' baris jurnal diimpor dari ' + fileName + (skipped ? ' (' + skipped + ' baris dilewati)' : '') + '.', 'success');
    ERP.rerender();
  }
  ERP.actions['book-import-do'] = function () {
    var f = document.getElementById('file-upload');
    if (!f || !f.files || !f.files.length) { ERP.toast('Choose a file first.', 'error'); return; }
    var file = f.files[0];
    var name = file.name || '';
    if (/\.csv$/i.test(name)) {
      var rd = new FileReader();
      rd.onload = function () {
        try { finishBookImport(ERP.parseCsv(String(rd.result || '')), name); }
        catch (e) { ERP.toast('Gagal membaca CSV: ' + e.message, 'error'); }
      };
      rd.onerror = function () { ERP.toast('Gagal membaca file.', 'error'); };
      rd.readAsText(file);
    } else {
      ERP.readXlsx(file, function (err, rows) {
        if (err) { ERP.toast('Gagal membaca Excel: ' + err.message, 'error'); return; }
        finishBookImport(rows, name);
      });
    }
  };
  ERP.actions['book-pick-acc'] = function (el) {
    var target = el.getAttribute('data-target') || 'book-acc-from';
    var opts = D.coaOptions.map(function (a) {
      return '<div class="acct-opt" data-val="' + esc(a.kode) + '" data-search="' + esc((a.kode + ' ' + a.nama).toLowerCase()) + '" style="padding:6px 10px;cursor:pointer;border-bottom:1px solid #eee;font-size:12.5px"><b>' + esc(a.kode) + '</b> &nbsp; ' + esc(a.nama) + '</div>';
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
      var inp = document.getElementById(target);
      if (inp) inp.value = opt.getAttribute('data-val');
      ERP.closeModal();
    });
  };
  ERP.actions['book-pick-dimval'] = function () {
    var dimSel = document.getElementById('book-dim');
    var dim = dimSel ? dimSel.value : S.book.dim;
    var map = dimCodeNameMap(dim);
    var keys = Object.keys(map);
    if (dim === 'Project' || dim === 'Budget Item') {
      S.buku.forEach(function (r) {
        var v = dim === 'Project' ? r.proj : r.budget;
        if (v && keys.indexOf(v) < 0) { keys.push(v); map[v] = v; }
      });
    }
    if (!keys.length) { ERP.toast('No dimension value for ' + dim + '.', 'error'); return; }
    var opts = keys.map(function (k) {
      return '<div class="acct-opt" data-val="' + esc(k) + '" data-search="' + esc((k + ' ' + map[k]).toLowerCase()) + '" style="padding:6px 10px;cursor:pointer;border-bottom:1px solid #eee;font-size:12.5px"><b>' + esc(k) + '</b> &nbsp; ' + esc(map[k]) + '</div>';
    }).join('');
    ERP.openModal('Select ' + dim + ' Value',
      '<input class="form-control" id="dv-search" placeholder="Search value..." style="margin-bottom:10px">' +
      '<div id="dv-list" style="max-height:340px;overflow-y:auto;border:1px solid #e1e4e8">' + opts + '</div>', '');
    var list = document.getElementById('dv-list');
    document.getElementById('dv-search').addEventListener('input', function () {
      var q = this.value.toLowerCase();
      Array.prototype.forEach.call(list.children, function (d) {
        d.style.display = d.getAttribute('data-search').indexOf(q) >= 0 ? '' : 'none';
      });
    });
    list.addEventListener('click', function (e) {
      var opt = e.target.closest('.acct-opt');
      if (!opt) return;
      var inp = document.getElementById('book-dimval');
      if (inp) inp.value = opt.getAttribute('data-val');
      ERP.closeModal();
    });
  };
  ERP.actions['book-edit'] = function () {
    var idx = S.book.selected;
    if (idx == null || !S.buku[idx]) { ERP.toast('Select a journal row first.', 'error'); return; }
    var r = S.buku[idx];
    ERP.openModal('Edit Journal - ' + esc(r.nomor),
      '<div class="form-grid">' +
      '<label>JV Number</label><input class="form-control" id="be-nomor" value="' + esc(r.nomor) + '">' +
      '<label>JV Date</label><input class="form-control green" type="date" id="be-date" value="' + esc(ERP.wibDate(r.tanggal)) + '">' +
      '<label>Account</label><input class="form-control" id="be-acc" value="' + esc(r.kodeacc + ' | ' + r.namaacc) + '">' +
      '<label>Description</label><input class="form-control" id="be-desc" value="' + esc(r.uraian) + '">' +
      '<label>Reference</label><input class="form-control" id="be-ref" value="' + esc(r.reff) + '">' +
      '<label>Debit</label><input class="form-control" type="number" step="0.01" id="be-debit" value="' + r.debit + '">' +
      '<label>Credit</label><input class="form-control" type="number" step="0.01" id="be-credit" value="' + r.credit + '">' +
      '</div>', btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'book-edit-save', 'data-key="' + idx + '"'));
  };
  ERP.actions['book-edit-save'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var r = S.buku[idx];
    if (!r) { ERP.closeModal(); return; }
    r.nomor = document.getElementById('be-nomor').value;
    r.tanggal = document.getElementById('be-date').value + 'T00:00:00.000Z';
    var acc = document.getElementById('be-acc').value.split('|');
    r.kodeacc = (acc[0] || '').trim(); r.namaacc = (acc[1] || '').trim();
    r.uraian = document.getElementById('be-desc').value;
    r.reff = document.getElementById('be-ref').value;
    r.debit = Number(document.getElementById('be-debit').value) || 0;
    r.credit = Number(document.getElementById('be-credit').value) || 0;
    ERP.closeModal();
    ERP.toast('Journal updated.', 'success');
    ERP.rerender();
  };
  ERP.actions['book-delete'] = function () {
    var idx = S.book.selected;
    if (idx == null || !S.buku[idx]) { ERP.toast('Select a journal row first.', 'error'); return; }
    var r = S.buku[idx];
    ERP.openModal('Delete Journal',
      '<p style="margin:0">Delete journal line <b>' + esc(r.nomor) + '</b> — ' + esc(r.kodeacc) + ' ' + esc(r.namaacc) + '?</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-danger', 'fa-trash', 'Delete', 'book-delete-do', 'data-key="' + idx + '"'));
  };
  ERP.actions['book-delete-do'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    S.buku.splice(idx, 1);
    S.book.selected = null; S.book.expanded = null;
    ERP.closeModal();
    ERP.toast('Journal deleted.', 'success');
    ERP.rerender();
  };

  // ---------------- Journal Form (shared with PIP Reclass) ----------------
  function ensureFormState(key) {
    if (!S[key]) {
      S[key] = { no: '', date: '2026-01-31', group: (D.kodejurnal[0] && D.kodejurnal[0].value) || '', lines: [], remain: false };
    }
    return S[key];
  }
  S.pipReclassForm = ensureFormState('pipReclassForm');

  function renderJournalForm(st, opts) {
    var actions = btn('btn-primary', 'fa-save', 'Save', opts.saveAct) + btn('btn-light', 'fa-times', 'Close', opts.closeAct);
    var groupOpts = D.kodejurnal.map(function (g) {
      return '<option value="' + esc(g.value) + '"' + (st.group === g.value ? ' selected' : '') + '>' + esc(g.text) + '</option>';
    }).join('');
    var linesHtml = '';
    var totalDebit = 0, totalCredit = 0;
    st.lines.forEach(function (l, i) {
      totalDebit += Number(l.debit) || 0;
      totalCredit += Number(l.credit) || 0;
      linesHtml += '<tr data-idx="' + i + '">' +
        '<td class="center">' + (i + 1) + '</td>' +
        '<td style="min-width:145px"><input class="form-control sm" data-field="account" value="' + esc(l.account) + '" readonly placeholder="Account" style="cursor:pointer" data-act="jf-pick-account" data-idx="' + i + '"></td>' +
        '<td style="min-width:135px"><input class="form-control sm" data-field="desc" value="' + esc(l.desc) + '"></td>' +
        '<td style="min-width:78px"><input class="form-control sm" data-field="reff" value="' + esc(l.reff) + '"></td>' +
        '<td style="min-width:82px"><input class="form-control sm right" type="number" step="0.01" data-field="debit" value="' + (l.debit || '') + '" style="text-align:right"></td>' +
        '<td style="min-width:82px"><input class="form-control sm right" type="number" step="0.01" data-field="credit" value="' + (l.credit || '') + '" style="text-align:right"></td>' +
        '<td style="min-width:68px"><input class="form-control sm" data-field="proj" value="' + esc(l.proj) + '"></td>' +
        '<td style="min-width:68px"><input class="form-control sm" data-field="budget" value="' + esc(l.budget) + '"></td>' +
        '<td style="min-width:68px"><input class="form-control sm" data-field="dept" value="' + esc(l.dept) + '"></td>' +
        '<td class="center" style="white-space:nowrap"><button type="button" class="btn btn-link" data-act="jf-edit-line" data-idx="' + i + '" title="Edit line"><i class="fa fa-pencil" style="color:#1d6fe0"></i></button>' +
        '<button type="button" class="btn btn-link" data-act="jf-remove-line" data-idx="' + i + '" title="Delete"><i class="fa fa-trash" style="color:#d9534f"></i></button></td>' +
        '</tr>';
    });
    if (!st.lines.length) {
      linesHtml = '<tr><td colspan="2">Total 0 lines &nbsp; <button type="button" class="btn btn-secondary btn-sm" data-act="jf-add-line">Add Journal Line</button></td>' +
        '<td class="right tebal">TOTAL (IDR)</td><td class="right tebal">0.00</td><td class="right tebal">0.00</td><td colspan="5"></td></tr>';
    } else {
      linesHtml += '<tr class="total-row"><td colspan="4" class="right">TOTAL (IDR) &nbsp; <button type="button" class="btn btn-secondary btn-sm" data-act="' + opts.addAct + '">Add Journal Line</button></td>' +
        '<td class="right">' + fmt(totalDebit) + '</td><td class="right">' + fmt(totalCredit) + '</td><td colspan="4"></td></tr>';
    }
    var body = '<div class="filter-row" style="margin-bottom:10px">' +
      '<label class="fld"><span class="lbl">Jurnal Number</span><input class="form-control green" style="width:200px" id="jf-no" value="' + esc(st.no) + '"></label>' +
      '<label class="fld"><span class="lbl">Jurnal Date</span><input class="form-control green" type="date" style="width:150px" id="jf-date" value="' + esc(st.date) + '"></label>' +
      '<label class="fld"><span class="lbl">Group Jurnal</span><select class="form-control green" id="jf-group" style="width:250px">' + groupOpts + '</select></label>' +
      '</div>' +
      '<div class="table-wrap"><table class="grid jf-table" style="table-layout:fixed;width:100%">' +
      '<colgroup><col style="width:42px"><col style="width:16%"><col style="width:17%"><col style="width:9%"><col style="width:9.5%"><col style="width:9.5%"><col style="width:8%"><col style="width:8%"><col style="width:8.5%"><col style="width:46px"></colgroup>' +
      '<thead><tr>' + th('No.', true, false) + th('Account', false, false) + th('Description', false, false) +
      th('Reff Doc.#', false, false) + th('Debit', true, false) + th('Credit', true, false) + th('Project', false, false).replace('<th', '<th class="center"') +
      th('Budget Item', false, false).replace('<th', '<th class="center"') + th('Departement', true, false).replace('<th class="right', '<th class="center') +
      th('Action', true, false) + '</tr></thead><tbody>' + linesHtml + '</tbody></table></div>' +
      '<div style="text-align:center;margin-top:10px;font-size:13px">remain on Form after save <input type="checkbox" id="jf-remain"' + (st.remain ? ' checked' : '') + '> ' +
      btn('btn-primary', 'fa-save', 'Save', opts.saveAct) + btn('btn-danger', 'fa-times', 'Close', opts.closeAct) + '</div>';
    return card(opts.title, actions, body, { tight: true });
  }

  function bindJournalForm(st) {
    var no = document.getElementById('jf-no'), date = document.getElementById('jf-date'), group = document.getElementById('jf-group'), remain = document.getElementById('jf-remain');
    if (no) no.addEventListener('input', function () { st.no = this.value; });
    if (date) date.addEventListener('input', function () { st.date = this.value; });
    if (group) group.addEventListener('change', function () { st.group = this.value; });
    if (remain) remain.addEventListener('change', function () { st.remain = this.checked; });
    var table = document.querySelector('.card-body table.grid');
    if (table) {
      table.addEventListener('input', function (e) {
        var f = e.target.getAttribute('data-field');
        if (!f) return;
        var tr = e.target.closest('tr[data-idx]');
        if (!tr) return;
        var idx = parseInt(tr.getAttribute('data-idx'), 10);
        var line = st.lines[idx];
        if (!line) return;
        line[f] = e.target.value;
        // Live totals for numeric fields.
        if (f === 'debit' || f === 'credit') {
          var td = 0, tc = 0;
          st.lines.forEach(function (l) { td += Number(l.debit) || 0; tc += Number(l.credit) || 0; });
          var totalRow = table.querySelector('.total-row');
          if (totalRow) {
            var cells = totalRow.querySelectorAll('td');
            cells[1].textContent = fmt(td);
            cells[2].textContent = fmt(tc);
          }
        }
      });
    }
  }

  function pickAccount(idx) {
    var opts = D.coaOptions.map(function (a) {
      return '<div class="acct-opt" data-kode="' + esc(a.kode) + '" data-nama="' + esc(a.nama) + '" style="padding:6px 10px;cursor:pointer;border-bottom:1px solid #eee;font-size:12.5px">' +
        '<b>' + esc(a.kode) + '</b> &nbsp; ' + esc(a.nama) + '</div>';
    }).join('');
    ERP.openModal('Select Account',
      '<input class="form-control" id="acct-search" placeholder="Search account..." style="margin-bottom:10px">' +
      '<div id="acct-list" style="max-height:340px;overflow-y:auto;border:1px solid #e1e4e8">' + opts + '</div>', '');
    var list = document.getElementById('acct-list');
    document.getElementById('acct-search').addEventListener('input', function () {
      var q = this.value.toLowerCase();
      Array.prototype.forEach.call(list.children, function (d) {
        var t = (d.getAttribute('data-kode') + ' ' + d.getAttribute('data-nama')).toLowerCase();
        d.style.display = t.indexOf(q) >= 0 ? '' : 'none';
      });
    });
    list.addEventListener('click', function (e) {
      var opt = e.target.closest('.acct-opt');
      if (!opt) return;
      var form = ERP.current === 'pip-reclass' ? S.pipReclassForm : S.jurnalForm;
      if (!form.lines[idx]) return;
      form.lines[idx].account = opt.getAttribute('data-kode') + ' | ' + opt.getAttribute('data-nama');
      ERP.closeModal();
      ERP.rerender();
    });
  }

  function saveJournal(st, opts) {
    var no = (document.getElementById('jf-no') || {}).value || st.no;
    var date = (document.getElementById('jf-date') || {}).value || st.date;
    var group = (document.getElementById('jf-group') || {}).value || st.group;
    if (!no.trim()) { ERP.toast('Jurnal Number is required.', 'error'); return; }
    if (!st.lines.length) { ERP.toast('Add at least one journal line.', 'error'); return; }
    var td = 0, tc = 0;
    st.lines.forEach(function (l) { td += Number(l.debit) || 0; tc += Number(l.credit) || 0; });
    if (Math.abs(td - tc) > 0.009) { ERP.toast('Journal is not balance (Debit ' + fmt(td) + ' vs Credit ' + fmt(tc) + ').', 'error'); return; }
    if (st.editOld && st.editOld.nomor) {
      var oldJv = st.editOld.nomor, oldDate = st.editOld.date;
      S.buku = S.buku.filter(function (r) { return !(String(r.nomor) === oldJv && ERP.wibDate(r.tanggal) === oldDate); });
      st.editOld = null;
    }
    st.lines.slice().reverse().forEach(function (l) {
      var acc = String(l.account || '').split('|');
      S.buku.unshift({
        nomor: no.trim(),
        tanggal: date + 'T00:00:00.000Z',
        kodeacc: (acc[0] || '').trim(),
        namaacc: (acc[1] || '').trim(),
        uraian: l.desc || '',
        reff: l.reff || '',
        debit: Number(l.debit) || 0,
        credit: Number(l.credit) || 0,
        kodejurnal: group,
        createby: ERP.user.username,
        proj: l.proj || '', budget: l.budget || '', dept: l.dept || ''
      });
    });
    ERP.toast('Journal saved.', 'success');
    if (st.remain) {
      st.lines = [];
      ERP.rerender();
    } else {
      st.lines = [];
      st.no = '';
      location.hash = opts.afterSave;
    }
  }

  ERP.routes['jurnal-form'] = {
    render: function () {
      var st = ensureFormState('jurnalForm');
      return renderJournalForm(st, {
        title: 'Journal Voucher Form',
        addAct: 'jf-add-line', saveAct: 'jf-save', closeAct: 'jf-close'
      });
    },
    mount: function () { bindJournalForm(ensureFormState('jurnalForm')); }
  };

  ERP.actions['jf-add-line'] = function () {
    var st = ERP.current === 'pip-reclass' ? S.pipReclassForm : S.jurnalForm;
    st.lines.push({ account: '', desc: '', reff: '', debit: '', credit: '', proj: '', budget: '', dept: '' });
    ERP.rerender();
  };
  ERP.actions['jf-remove-line'] = function (el) {
    var st = ERP.current === 'pip-reclass' ? S.pipReclassForm : S.jurnalForm;
    st.lines.splice(parseInt(el.getAttribute('data-idx'), 10), 1);
    ERP.rerender();
  };
  ERP.actions['jf-edit-line'] = function (el) {
    var st = ERP.current === 'pip-reclass' ? S.pipReclassForm : S.jurnalForm;
    var idx = parseInt(el.getAttribute('data-idx'), 10);
    var l = st.lines[idx];
    if (!l) return;
    ERP.openModal('Edit Journal Line ' + (idx + 1),
      '<div class="form-grid">' +
      '<label>Account</label><input class="form-control" id="jfl-acc" value="' + esc(l.account || '') + '" placeholder="Kode | Nama akun">' +
      '<label>Description</label><input class="form-control" id="jfl-desc" value="' + esc(l.desc || '') + '">' +
      '<label>Reff Doc.#</label><input class="form-control" id="jfl-reff" value="' + esc(l.reff || '') + '">' +
      '<label>Debit</label><input class="form-control" type="number" step="0.01" id="jfl-debit" value="' + (l.debit || '') + '">' +
      '<label>Credit</label><input class="form-control" type="number" step="0.01" id="jfl-credit" value="' + (l.credit || '') + '">' +
      '<label>Project</label><input class="form-control" id="jfl-proj" value="' + esc(l.proj || '') + '">' +
      '<label>Budget Item</label><input class="form-control" id="jfl-budget" value="' + esc(l.budget || '') + '">' +
      '<label>Departement</label><input class="form-control" id="jfl-dept" value="' + esc(l.dept || '') + '">' +
      '</div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'jf-edit-line-save', 'data-idx="' + idx + '"'));
  };
  ERP.actions['jf-edit-line-save'] = function (el) {
    var st = ERP.current === 'pip-reclass' ? S.pipReclassForm : S.jurnalForm;
    var l = st.lines[parseInt(el.getAttribute('data-idx'), 10)];
    if (!l) { ERP.closeModal(); return; }
    l.account = document.getElementById('jfl-acc').value;
    l.desc = document.getElementById('jfl-desc').value;
    l.reff = document.getElementById('jfl-reff').value;
    l.debit = Number(document.getElementById('jfl-debit').value) || 0;
    l.credit = Number(document.getElementById('jfl-credit').value) || 0;
    l.proj = document.getElementById('jfl-proj').value;
    l.budget = document.getElementById('jfl-budget').value;
    l.dept = document.getElementById('jfl-dept').value;
    ERP.closeModal();
    ERP.rerender();
  };
  ERP.actions['jf-pick-account'] = function (el) {
    pickAccount(parseInt(el.getAttribute('data-idx'), 10));
  };
  ERP.actions['jf-save'] = function () {
    saveJournal(S.jurnalForm, { afterSave: '#/accounting/book' });
  };
  ERP.actions['jf-close'] = function () { location.hash = '#/accounting/book'; };

  // ---------------- PIP / WIP ----------------
  function pipFiltered() {
    var st = S.pip;
    var out = [];
    st.rows.forEach(function (r, i) {
      if (st.qCode && String(r.code || '').toLowerCase().indexOf(st.qCode.toLowerCase()) < 0) return;
      if (st.qName && String(r.name || '').toLowerCase().indexOf(st.qName.toLowerCase()) < 0) return;
      if (st.qAcc && String(r.acc || '') !== st.qAcc) return;
      if (st.qStatus && st.qStatus !== '-- ALL --' && String(r.reclass || '') !== st.qStatus) return;
      out.push(Object.assign({}, r, { _i: i }));
    });
    return out;
  }
  ERP.routes['pip'] = {
    render: function () {
      var st = S.pip;
      var pg = ERP.paginate(pipFiltered(), st);
      var actions = btn('btn-primary', '', 'Add', 'pip-add') + btn('btn-primary', 'fa-file-excel-o', 'Export', 'pip-export') + btn('btn-primary', 'fa-times', 'Close', 'close');
      var accOpts = '<option value="">-- ALL --</option>' + D.coaOptions.slice(0, 120).map(function (a) {
        return '<option value="' + esc(a.kode) + '"' + (a.kode === st.qAcc ? ' selected' : '') + '>' + esc(a.kode + ' | ' + a.nama) + '</option>';
      }).join('');
      var filters = '<div class="filter-row">' +
        '<span class="lbl">Filter</span>' +
        '<label class="fld"><span class="lbl">PIP Code</span><input class="form-control sm" style="width:170px" placeholder="PIP Code" id="pip-code" value="' + esc(st.qCode) + '"></label>' +
        '<label class="fld"><span class="lbl">PIP Name</span><input class="form-control sm" style="width:190px" placeholder="PIP Name" id="pip-name" value="' + esc(st.qName) + '"></label>' +
        '<label class="fld"><span class="lbl">Account</span><select class="form-control sm" style="width:260px" id="pip-acc">' + accOpts + '</select></label>' +
        '<label class="fld"><span class="lbl">Reclass Status</span><select class="form-control sm" style="width:180px" id="pip-status">' +
        ['OPEN(NOT RECLASS)', 'CLOSE(RECLASSED)', '-- ALL --'].map(function (o) { return '<option' + (o === st.qStatus ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></label>' +
        btn('btn-primary btn-sm', '', 'Apply Filter', 'pip-apply') + btn('btn-light btn-sm', 'fa-eraser', 'Clear', 'pip-clear') + '</div>';
      var head = '<tr>' + th('Code', false) + th('Name', false) + th('Account#', false) + th('Account Name', false) + th('Debit', false) + th('Credit', false) + th('Reclass JV', false) + th('Active', false) + th('Action', false, false) + '</tr>';
      var rows = pg.rows.length ? pg.rows.map(function (r) {
        return '<tr><td>' + esc(r.code) + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.acc) + '</td><td>' + esc(r.accname) + '</td>' +
          '<td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td><td>' + esc(r.reclass) + '</td><td>' + esc(r.active) + '</td>' +
          '<td class="center"><i class="fa fa-pencil icon-act" data-act="pip-edit" data-key="' + r._i + '"></i><i class="fa fa-trash icon-act danger" data-act="pip-del" data-key="' + r._i + '"></i></td></tr>';
      }).join('') : '<tr><td colspan="9" class="empty-cell">There are no records to show</td></tr>';
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="table-footer"><span>Showing ' + (pg.total ? pg.start + 1 : 0) + ' to ' + (pg.total ? pg.start + pg.rows.length : 0) + ' of ' + pg.total + ' entries</span>' +
        '<span style="display:flex;align-items:center;gap:8px">Limit per page <select class="form-control sm" style="width:70px" id="pip-limit">' +
        [10, 20, 30, 50].map(function (n) { return '<option' + (st.limit === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
        '</select></span>' + ERP.pager('pip', pg.page, pg.pages) + '</div>';
      return card('Project/Work in Progress', actions, body, { tight: true });
    },
    mount: function () {
      var lim = document.getElementById('pip-limit');
      if (lim) lim.addEventListener('change', function () { S.pip.limit = parseInt(this.value, 10) || 10; S.pip.page = 1; ERP.rerender(); });
    }
  };
  ERP.actions['pip-add'] = function () {
    S._pipEditKey = null;
    ERP.openModal('Add Project/Work in Progress',
      '<div class="form-grid"><label>PIP Code</label><input class="form-control" id="pa-code">' +
      '<label>PIP Name</label><input class="form-control" id="pa-name">' +
      '<label>Account</label><input class="form-control" id="pa-acc" placeholder="Account# | Account Name">' +
      '<label>Debit</label><input class="form-control" type="number" step="0.01" id="pa-debit" value="0">' +
      '<label>Credit</label><input class="form-control" type="number" step="0.01" id="pa-credit" value="0">' +
      '<label>Reclass Status</label><select class="form-control" id="pa-status"><option>OPEN(NOT RECLASS)</option><option>CLOSE(RECLASSED)</option></select></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'pip-add-save'));
  };
  ERP.actions['pip-edit'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var r = S.pip.rows[idx];
    if (!r) return;
    S._pipEditKey = idx;
    ERP.openModal('Edit Project/Work in Progress',
      '<div class="form-grid"><label>PIP Code</label><input class="form-control" id="pa-code" value="' + esc(r.code) + '">' +
      '<label>PIP Name</label><input class="form-control" id="pa-name" value="' + esc(r.name) + '">' +
      '<label>Account</label><input class="form-control" id="pa-acc" placeholder="Account# | Account Name" value="' + esc((r.acc || '') + ' | ' + (r.accname || '')) + '">' +
      '<label>Debit</label><input class="form-control" type="number" step="0.01" id="pa-debit" value="' + (r.debit || 0) + '">' +
      '<label>Credit</label><input class="form-control" type="number" step="0.01" id="pa-credit" value="' + (r.credit || 0) + '">' +
      '<label>Reclass Status</label><select class="form-control" id="pa-status"><option' + (r.reclass !== 'CLOSE(RECLASSED)' ? ' selected' : '') + '>OPEN(NOT RECLASS)</option><option' + (r.reclass === 'CLOSE(RECLASSED)' ? ' selected' : '') + '>CLOSE(RECLASSED)</option></select></div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'pip-add-save'));
  };
  ERP.actions['pip-add-save'] = function () {
    var code = document.getElementById('pa-code').value.trim();
    if (!code) { ERP.toast('PIP Code is required.', 'error'); return; }
    var acc = document.getElementById('pa-acc').value.split('|');
    var data = {
      code: code, name: document.getElementById('pa-name').value.trim(),
      acc: (acc[0] || '').trim(), accname: (acc[1] || '').trim(),
      debit: Number(document.getElementById('pa-debit').value) || 0,
      credit: Number(document.getElementById('pa-credit').value) || 0,
      reclass: (document.getElementById('pa-status') || {}).value || 'OPEN(NOT RECLASS)', active: '1'
    };
    if (S._pipEditKey != null && S.pip.rows[S._pipEditKey]) {
      Object.assign(S.pip.rows[S._pipEditKey], data);
      ERP.toast('PIP updated.', 'success');
    } else {
      S.pip.rows.unshift(data);
      ERP.toast('PIP saved.', 'success');
    }
    S._pipEditKey = null;
    ERP.closeModal(); ERP.rerender();
  };
  ERP.actions['pip-del'] = function (el) {
    S.pip.rows.splice(parseInt(el.getAttribute('data-key'), 10), 1);
    ERP.rerender();
  };
  ERP.actions['pip-apply'] = function () {
    var st = S.pip;
    st.qCode = (document.getElementById('pip-code') || {}).value || '';
    st.qName = (document.getElementById('pip-name') || {}).value || '';
    st.qAcc = (document.getElementById('pip-acc') || {}).value || '';
    st.qStatus = (document.getElementById('pip-status') || {}).value || '-- ALL --';
    st.page = 1;
    ERP.rerender();
  };
  ERP.actions['pip-clear'] = function () {
    var st = S.pip;
    st.qCode = ''; st.qName = ''; st.qAcc = ''; st.qStatus = '-- ALL --'; st.page = 1;
    ERP.rerender();
  };
  ERP.actions['pip-export'] = function () {
    ERP.exportXlsx('pip_wip.xlsx', 'PIP-WIP', ['Code', 'Name', 'Account#', 'Account Name', 'Debit', 'Credit', 'Reclass JV', 'Active'],
      S.pip.rows.map(function (r) { return [r.code, r.name, r.acc, r.accname, Number(r.debit) || 0, Number(r.credit) || 0, r.reclass, r.active]; }));
  };

  ERP.routes['pip-reclass'] = {
    render: function () {
      return renderJournalForm(S.pipReclassForm, {
        title: 'Reclass - Project/Work in Progress',
        addAct: 'pr-add-line', saveAct: 'pr-save', closeAct: 'pr-close'
      });
    },
    mount: function () { bindJournalForm(S.pipReclassForm); }
  };
  ERP.actions['pr-add-line'] = function () {
    S.pipReclassForm.lines.push({ account: '', desc: '', reff: '', debit: '', credit: '', proj: '', budget: '', dept: '' });
    ERP.rerender();
  };
  ERP.actions['pr-save'] = function () { saveJournal(S.pipReclassForm, { afterSave: '#/accounting/pip' }); };
  ERP.actions['pr-close'] = function () { location.hash = '#/accounting/pip'; };

  // ---------------- Book in Problem (JV tidak balance) ----------------
  function unbalancedGroups() {
    var st = S.inProblem;
    var map = {}, order = [];
    S.buku.forEach(function (r, i) {
      var d = ERP.wibDate(r.tanggal);
      if (st.bipFrom && d < st.bipFrom) return;
      if (st.bipTo && d > st.bipTo) return;
      var g = map[r.nomor];
      if (!g) { g = map[r.nomor] = { nomor: r.nomor, date: d, kodejurnal: r.kodejurnal, lines: [], debit: 0, credit: 0 }; order.push(g); }
      g.lines.push(Object.assign({}, r, { _idx: i }));
      g.debit += Number(r.debit) || 0;
      g.credit += Number(r.credit) || 0;
    });
    return order.filter(function (g) { return Math.abs(g.debit - g.credit) > 0.009; });
  }
  ERP.routes['book-in-problem'] = {
    render: function () {
      var st = S.inProblem;
      var groups = unbalancedGroups();
      var actions = btn('btn-primary', '', 'Filter', 'bip-toggle-filter') + btn('btn-primary', '', 'Print JV', 'print') + btn('btn-primary', 'fa-times', 'Close', 'close');
      var filters = '';
      if (st.filterOpen) {
        filters = '<div class="filter-row"><span class="lbl">Trx. Date</span><input type="date" class="form-control sm" id="bip-from" value="' + esc(st.bipFrom || '') + '"><span class="lbl">until</span><input type="date" class="form-control sm" id="bip-to" value="' + esc(st.bipTo || '') + '">' +
          btn('btn-primary btn-sm', '', 'Apply Filter', 'bip-apply') + btn('btn-light btn-sm', 'fa-eraser', 'Clear Filter', 'bip-clear') + '</div>';
      }
      var head = '<tr>' + th('JV Number', false, 'fa-sort-asc') + th('JV Date', false) + th('Account', false) + th('Description', false, false) + th('Debit', false) + th('Credit', false) + th('Action', false, false) + '</tr>';
      var rows = '';
      var lineCount = 0;
      groups.forEach(function (g) {
        lineCount += g.lines.length;
        rows += '<tr style="background:#fff4e5;font-weight:700"><td>' + esc(g.nomor) + '</td><td>' + esc(ERP.fmtDateLong(g.date)) + '</td>' +
          '<td colspan="2">' + esc(g.kodejurnal) + ' — Debit ' + fmt(g.debit) + ' vs Credit ' + fmt(g.credit) + '</td>' +
          '<td class="right">' + fmt(g.debit) + '</td><td class="right">' + fmt(g.credit) + '</td>' +
          '<td class="right" style="color:#b94a42">Selisih ' + fmt(g.debit - g.credit) + '</td></tr>';
        g.lines.forEach(function (r) {
          rows += '<tr><td></td><td>' + esc(ERP.fmtDateLong(r.tanggal)) + '</td><td>' + esc(r.kodeacc) + ' | ' + esc(r.namaacc) + '</td>' +
            '<td>' + esc(r.uraian) + '</td><td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td>' +
            '<td class="center"><button type="button" class="btn btn-primary btn-sm" data-act="bip-open" data-key="' + r._idx + '"><i class="fa fa-book"></i> Open</button></td></tr>';
        });
      });
      if (!rows) rows = '<tr><td colspan="7" class="empty-cell">There are no records to show</td></tr>';
      var body = filters + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="table-footer"><span>' + groups.length + ' JV tidak balance, ' + lineCount + ' baris</span><span></span></div>';
      return card('Journal Voucher - in Problem', actions, body, { tight: true });
    }
  };
  ERP.actions['bip-open'] = function (el) {
    var idx = parseInt(el.getAttribute('data-key'), 10);
    var row = S.buku[idx];
    if (!row) return;
    var st = S.book;
    st.desc = ''; st.group = '-- All Source -'; st.dim = 'Departement'; st.dimval = '';
    st.from = ''; st.to = ''; st.reff = ''; st.accFrom = ''; st.accTo = '';
    st.nomor = row.nomor;
    st.sort = null; st.sortDir = 'asc'; st.expanded = null; st.focusIdx = null;
    st.filterOpen = false; st.page = 1;
    var rows = ERP.bookRows ? ERP.bookRows() : [];
    var hit = null;
    for (var i = 0; i < rows.length; i++) { if (rows[i]._idx === idx) { hit = rows[i]; break; } }
    if (hit) { st.selected = hit._idx; st.focusIdx = hit._idx; st.page = Math.floor(rows.indexOf(hit) / st.limit) + 1; }
    location.hash = '#/accounting/book';
  };
  ERP.actions['bip-toggle-filter'] = function () { S.inProblem.filterOpen = !S.inProblem.filterOpen; ERP.rerender(); };
  ERP.actions['bip-apply'] = function () {
    S.inProblem.bipFrom = (document.getElementById('bip-from') || {}).value || '';
    S.inProblem.bipTo = (document.getElementById('bip-to') || {}).value || '';
    ERP.rerender();
  };
  ERP.actions['bip-clear'] = function () {
    S.inProblem.bipFrom = ''; S.inProblem.bipTo = '';
    ERP.rerender();
  };
  ERP.actions['bip-noop'] = function () { ERP.toast('There are no journal records in problem.'); };

  // ---------------- Closing Periode (shared renderer) ----------------
  function monthName(monthIndex) {
    return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][monthIndex];
  }
  ERP.currentPeriode = function () {
    return D.periode;
  };

  ERP.routes['closing-periode'] = {
    render: function () {
      var p = D.periode;
      var nextMonth = (p.numbln % 12);
      var nextYear = p.numbln === 12 ? p.numthn + 1 : p.numthn;
      var body = '<div class="period-grid">' +
        '<div>Current Periode</div><input class="form-control grow" disabled value="' + esc(p.charbln + ' ' + p.charthn) + '">' +
        '<div>Current Periode No</div><input class="form-control" style="width:60px;text-align:center" disabled value="' + p.numbln + '">' +
        '<div>Next Periode Name</div><input class="form-control grow" disabled value="' + esc(monthName(nextMonth) + ' ' + nextYear) + '">' +
        '<div>Next Periode No.</div><input class="form-control" style="width:60px;text-align:center" disabled value="' + (p.numbln + 1) + '">' +
        '</div><div style="text-align:center;margin-top:12px">' +
        btn('btn-primary', 'fa-calendar', 'Close Current Periode', 'closing-do') + ' ' + btn('btn-danger', 'fa-times', 'Close', 'close') + '</div>';
      return card('Closing Current Periode (bulan berjalan pembukuan)', '', body) + '';
    }
  };
  ERP.actions['closing-do'] = function () {
    ERP.openModal('Close Current Periode',
      '<p style="margin:0">Close periode <b>' + esc(D.periode.charbln + ' ' + D.periode.charthn) + '</b> and move to the next periode?</p>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-check', 'Close Current Periode', 'closing-confirm'));
  };
  ERP.actions['closing-confirm'] = function () {
    var p = D.periode;
    p.numbln = p.numbln === 12 ? 1 : p.numbln + 1;
    if (p.numbln === 1) p.numthn += 1;
    p.charbln = monthName(p.numbln - 1);
    p.charthn = String(p.numthn);
    ERP.closeModal();
    ERP.toast('Current periode closed. Now ' + p.charbln + ' ' + p.charthn + '.', 'success');
    ERP.rerender();
  };
})();
