(function () {
  'use strict';

  var ERP = window.ERP;
  var D = ERP.data;
  var S = ERP.state;
  var esc = ERP.esc, btn = ERP.btn, card = ERP.card, th = ERP.th;

  var LAYOUTS = {
    'bs-layout-lines': {
      key: 'bs', title: 'Setting Layout Lines- Report Balance Sheet',
      options: ['BS'],
      cols: ['Account', 'Description', 'Space', 'Bold', 'Row Name', 'Row Formula', 'Flag Total', 'Hide']
    },
    'fp-layout-lines': {
      key: 'fp', title: 'Setting Layout Lines - Report Financial Position',
      options: ['NPTAW'],
      cols: ['Account', 'Description', 'Space', 'Bold', 'Row Name', 'Row Formula', 'Flag Total', 'Hide']
    },
    'is-layout-lines': {
      key: 'is', title: 'Setting Layout Lines - Report Income Statement',
      options: ['DEFAULT', 'RLDETAIL', 'RLDETAIL 2025', 'RLDETAIL Panji'],
      cols: ['Account', 'Description', 'Space', 'Bold', 'Row Name', 'Row Formula', 'Persentage Formula', 'Flag Total', 'Hide']
    },
    'cashflow-indirect-layout': {
      key: 'cf', title: 'Setting Layout Lines - CASHFLOW, CHANGE IN EQUITY, etc.',
      options: ['2020 FP'],
      cols: ['Src.Code', 'Src.Field', 'Description', 'Space', 'Bold', 'Row Name', 'Row Formula', 'Flag Total', 'Hide']
    }
  };

  Object.keys(LAYOUTS).forEach(function (route) {
    var def = LAYOUTS[route];
    ERP.routes[route] = {
      render: function () {
        var st = S.layouts[def.key];
        var actions = btn('btn-primary', 'fa-save', 'Save', 'layout-save') + btn('btn-light', '', 'Cancel', 'close');
        var opts = def.options.map(function (o) {
          return '<option' + (st.name === o ? ' selected' : '') + '>' + esc(o) + '</option>';
        }).join('');
        var top = '<div class="filter-row" style="margin-bottom:10px">' +
          '<label class="fld"><span class="lbl">Line Layout Name</span><select class="form-control green" style="width:240px" id="layout-name">' + opts + '</select></label>' +
          '<label class="fld"><span class="lbl">New Layout Name</span><input class="form-control" style="width:220px" id="layout-new"></label>' +
          btn('btn-light', 'fa-trash', 'Delete', 'layout-delete') + '</div>';
        var head = '<tr>' + def.cols.map(function (c) { return th(c, false, false, 'center'); }).join('') + th('Action', false, false, 'center') + '</tr>';
        var rows = st.rows.map(function (r, i) {
          return '<tr>' + def.cols.map(function (c) { return '<td class="center">' + esc(r[c] || '') + '</td>'; }).join('') +
            '<td class="center"><a href="javascript:void(0)" data-act="layout-edit" data-key="' + i + '">edit</a> | <a href="javascript:void(0)" data-act="layout-delete-row" data-key="' + i + '">delete</a></td></tr>';
        }).join('');
        rows += '<tr><td colspan="' + def.cols.length + '" class="center">' +
          '<a href="javascript:void(0)" data-act="layout-insert">insert</a> &nbsp;|&nbsp; <span style="color:#73818f">edit</span></td></tr>';
        var body = top + '<div class="table-wrap"><table class="grid"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
          '<div style="text-align:center;margin-top:12px">' + btn('btn-primary', 'fa-save', 'Save', 'layout-save') + ' ' + btn('btn-light', '', 'Cancel', 'close') + '</div>';
        return card(def.title, actions, body, { tight: true });
      },
      mount: function () {
        var sel = document.getElementById('layout-name');
        if (sel) sel.addEventListener('change', function () { S.layouts[def.key].name = this.value; });
      }
    };
  });

  ERP.currentLayout = function () {
    return LAYOUTS[ERP.current] || LAYOUTS['bs-layout-lines'];
  };
  ERP.actions['layout-save'] = function () {
    var def = ERP.currentLayout();
    ERP.toast('Layout ' + def.title.replace(/^Setting Layout Lines[ -]*/, '') + ' saved.', 'success');
  };
  ERP.actions['layout-delete'] = function () {
    var def = ERP.currentLayout();
    S.layouts[def.key].rows = [];
    ERP.toast('Layout deleted.', 'success');
    ERP.rerender();
  };
  ERP.actions['layout-insert'] = function () {
    var def = ERP.currentLayout();
    var fields = def.cols.map(function (c) {
      return '<label>' + esc(c) + '</label><input class="form-control" data-lf="' + esc(c) + '">';
    }).join('');
    ERP.openModal('Insert Layout Line', '<div class="form-grid">' + fields + '</div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'layout-line-save'));
  };
  ERP.actions['layout-edit'] = function (el) {
    var def = ERP.currentLayout();
    var i = parseInt(el.getAttribute('data-key'), 10);
    var r = S.layouts[def.key].rows[i];
    if (!r) return;
    var fields = def.cols.map(function (c) {
      return '<label>' + esc(c) + '</label><input class="form-control" data-lf="' + esc(c) + '" value="' + esc(r[c] || '') + '">';
    }).join('');
    ERP.openModal('Edit Layout Line', '<div class="form-grid">' + fields + '</div>',
      btn('btn-light', '', 'Cancel', 'modal-cancel') + btn('btn-primary', 'fa-save', 'Save', 'layout-line-save', 'data-key="' + i + '"'));
  };
  ERP.actions['layout-delete-row'] = function (el) {
    var def = ERP.currentLayout();
    S.layouts[def.key].rows.splice(parseInt(el.getAttribute('data-key'), 10), 1);
    ERP.rerender();
  };
  ERP.actions['layout-line-save'] = function (el) {
    var def = ERP.currentLayout();
    var row = {};
    document.querySelectorAll('#modal-root [data-lf]').forEach(function (inp) { row[inp.getAttribute('data-lf')] = inp.value; });
    var key = el.getAttribute('data-key');
    if (key != null && key !== '') {
      S.layouts[def.key].rows[parseInt(key, 10)] = row;
    } else {
      S.layouts[def.key].rows.push(row);
    }
    ERP.closeModal(); ERP.toast('Layout line saved.', 'success'); ERP.rerender();
  };

  // ---------------- Set Current Periode ----------------
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  ERP.routes['set-periode'] = {
    render: function () {
      var p = D.periode;
      var body = '<div class="period-grid">' +
        '<div>Current<br>Periode</div><input class="form-control grow" disabled value="' + esc(p.charbln + ' ' + p.charthn) + '">' +
        '<div>Current Periode No</div><input class="form-control" style="width:60px;text-align:center" disabled value="' + p.numbln + '">' +
        '<div>Set Periode To</div><input class="form-control green grow" id="sp-to" value="' + esc(S.setPeriodeTarget || '') + '">' +
        '<div>Next Periode No.</div><input class="form-control" style="width:60px;text-align:center" disabled value="-">' +
        '</div><div style="text-align:center;margin-top:12px">' +
        btn('btn-primary', 'fa-calendar', 'Set Current Periode', 'sp-do') + ' ' + btn('btn-danger', 'fa-times', 'Close', 'close') + '</div>';
      return '<div class="card center-card">' +
        '<div class="card-header"><span class="card-title">Set Current Periode (bulan berjalan pembukuan)</span></div>' +
        '<div class="card-body">' + body + '</div></div>';
    }
  };
  S.setPeriodeTarget = '';
  ERP.actions['sp-do'] = function () {
    var input = document.getElementById('sp-to');
    var target = input ? input.value.trim() : '';
    S.setPeriodeTarget = target;
    if (!target) { ERP.toast('Fill "Set Periode To" first (example: February 2026).', 'error'); return; }
    var m = target.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (!m) { ERP.toast('Use format "Month YYYY", for example February 2026.', 'error'); return; }
    var mi = MONTHS.findIndex(function (x) { return x.toLowerCase() === m[1].toLowerCase(); });
    if (mi < 0) { ERP.toast('Unknown month name.', 'error'); return; }
    var p = D.periode;
    p.charbln = MONTHS[mi]; p.charthn = m[2]; p.numbln = mi + 1; p.numthn = parseInt(m[2], 10);
    S.setPeriodeTarget = '';
    ERP.toast('Current periode set to ' + p.charbln + ' ' + p.charthn + '.', 'success');
    ERP.rerender();
  };
})();
