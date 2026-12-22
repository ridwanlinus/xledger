(function () {
  'use strict';

  var D = window.ERP_DATA;
  var ERP = window.ERP = {
    data: D,
    routes: {},
    actions: {},
    current: '',
    user: D.user,
    role: 'admin',
    company: D.company
  };

  // ---------------- helpers ----------------
  ERP.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var esc = ERP.esc;

  ERP.fmt = function (n) {
    n = Number(n);
    if (!isFinite(n)) n = 0;
    if (Math.abs(n) < 0.005) n = 0;
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  var fmt = ERP.fmt;

  ERP.pct = function (v, base) {
    if (!base) return '0.00';
    return (v / base * 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  ERP.today = function () {
    return new Date().toISOString().slice(0, 10);
  };

  ERP.isoToDMY = function (iso) {
    var s = String(iso || '').slice(0, 10);
    var p = s.split('-');
    if (p.length !== 3) return s;
    return p[1] + '/' + p[2] + '/' + p[0];
  };

  // Tanggal dari server disimpan sebagai UTC (17:00Z = 00:00 WIB hari berikutnya).
  // Tampilkan tanggal lokal WIB (UTC+7) agar tidak bergeser satu hari.
  ERP.wibDate = function (iso) {
    var s = String(iso == null ? '' : iso);
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    var t = Date.parse(s);
    if (isNaN(t)) return s.slice(0, 10);
    var d = new Date(t + 7 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  };

  ERP.fmtDateLong = function (iso) {
    var s = ERP.wibDate(iso);
    var p = s.split('-');
    if (p.length !== 3) return s;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var m = parseInt(p[1], 10);
    if (!m || m < 1 || m > 12) return s;
    return p[2] + ' ' + months[m - 1] + ' ' + p[0];
  };

  ERP.btn = function (cls, icon, label, act, attrs) {
    return '<button type="button" class="btn ' + cls + '" data-act="' + act + '"' + (attrs ? ' ' + attrs : '') + '>' +
      (icon ? '<i class="fa ' + icon + '"></i>' : '') + (label ? esc(label) : '') + '</button>';
  };

  ERP.iconBtn = function (icon, act, cls, attrs) {
    return '<button type="button" class="btn btn-link ' + (cls || '') + '" data-act="' + act + '"' + (attrs ? ' ' + attrs : '') + ' title="' + esc(attrs || '') + '"><i class="fa ' + icon + '"></i></button>';
  };

  ERP.card = function (title, actions, body, opts) {
    return '<div class="card">' +
      '<div class="card-header"><span class="card-title">' + title + '</span>' +
      '<div class="card-actions">' + (actions || '') + '</div></div>' +
      '<div class="card-body' + (opts && opts.tight ? ' tight' : '') + '">' + body + '</div></div>';
  };

  ERP.pagerTokens = function (page, pages) {
    var out = [];
    if (pages <= 7) { for (var i = 1; i <= pages; i++) out.push(i); return out; }
    if (page <= 4) return [1, 2, 3, 4, '…', pages];
    if (page >= pages - 3) return [1, '…', pages - 3, pages - 2, pages - 1, pages];
    return [1, '…', page - 1, page, page + 1, '…', pages];
  };

  ERP.pager = function (key, page, pages) {
    var h = '<div class="pager">';
    h += '<button type="button" data-act="pg" data-pgkey="' + key + '" data-page="1" ' + (page <= 1 ? 'disabled' : '') + '>«</button>';
    h += '<button type="button" data-act="pg" data-pgkey="' + key + '" data-page="' + (page - 1) + '" ' + (page <= 1 ? 'disabled' : '') + '>‹</button>';
    ERP.pagerTokens(page, pages).forEach(function (t) {
      if (t === '…') h += '<button type="button" class="dots">...</button>';
      else h += '<button type="button" data-act="pg" data-pgkey="' + key + '" data-page="' + t + '" class="' + (t === page ? 'active' : '') + '">' + t + '</button>';
    });
    h += '<button type="button" data-act="pg" data-pgkey="' + key + '" data-page="' + (page + 1) + '" ' + (page >= pages ? 'disabled' : '') + '>›</button>';
    h += '<button type="button" data-act="pg" data-pgkey="' + key + '" data-page="' + pages + '" ' + (page >= pages ? 'disabled' : '') + '>»</button>';
    h += '</div>';
    return h;
  };

  ERP.paginate = function (rows, st) {
    var total = rows.length;
    var pages = Math.max(1, Math.ceil(total / st.limit));
    if (st.page > pages) st.page = pages;
    if (st.page < 1) st.page = 1;
    var start = (st.page - 1) * st.limit;
    return { total: total, pages: pages, page: st.page, rows: rows.slice(start, start + st.limit), start: start };
  };

  ERP.th = function (label, right, sortIcon, cls) {
    return '<th class="' + (right ? 'right ' : '') + (cls || '') + '">' + esc(label) +
      (sortIcon === false ? '' : ' <span class="sort"><i class="fa ' + (sortIcon || 'fa-sort') + '"></i></span>') + '</th>';
  };

  ERP.numCell = function (v) { return '<td class="right">' + fmt(v) + '</td>'; };

  ERP.downloadExport = function (assetPath, filename) {
    var a = document.createElement('a');
    a.href = 'exports/' + assetPath;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 600);
    ERP.toast('Exported ' + filename, 'success');
  };

  ERP.exportCsv = function (filename, header, rows) {
    function csvCell(v) {
      var s = String(v == null ? '' : v);
      if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
      return s;
    }
    var lines = [header.map(csvCell).join(',')];
    rows.forEach(function (r) { lines.push(r.map(csvCell).join(',')); });
    var blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    ERP.toast('Exported ' + filename, 'success');
  };

  // ---------------- xlsx export (minimal writer) ----------------
  var CRC_TABLE = null;
  function crc32(u8) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) crc = CRC_TABLE[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function utf8(s) { return new TextEncoder().encode(s); }
  function zipStore(files) {
    var chunks = [], central = [], offset = 0;
    var d = new Date();
    var dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    function w16(a, v) { a.push(v & 0xFF, (v >>> 8) & 0xFF); }
    function w32(a, v) { a.push(v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF); }
    files.forEach(function (f) {
      var name = utf8(f.name), data = utf8(f.data);
      var crc = crc32(data);
      var lh = [];
      w32(lh, 0x04034b50); w16(lh, 20); w16(lh, 0); w16(lh, 0); w16(lh, dosTime); w16(lh, dosDate);
      w32(lh, crc); w32(lh, data.length); w32(lh, data.length); w16(lh, name.length); w16(lh, 0);
      chunks.push(new Uint8Array(lh), name, data);
      var ch = [];
      w32(ch, 0x02014b50); w16(ch, 20); w16(ch, 20); w16(ch, 0); w16(ch, 0); w16(ch, dosTime); w16(ch, dosDate);
      w32(ch, crc); w32(ch, data.length); w32(ch, data.length); w16(ch, name.length); w16(ch, 0); w16(ch, 0);
      w16(ch, 0); w16(ch, 0); w32(ch, 0); w32(ch, offset);
      central.push(new Uint8Array(ch), name);
      offset += lh.length + name.length + data.length;
    });
    central.forEach(function (c) { chunks.push(c); });
    var cdSize = 0; central.forEach(function (c) { cdSize += c.length; });
    var end = [];
    w32(end, 0x06054b50); w16(end, 0); w16(end, 0); w16(end, files.length); w16(end, files.length);
    w32(end, cdSize); w32(end, offset); w16(end, 0);
    chunks.push(new Uint8Array(end));
    return new Blob(chunks, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }
  function colName(i) {
    var s = ''; i++;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  ERP.exportXlsx = function (filename, sheetName, header, rows) {
    function cellXml(r, c, v) {
      var ref = colName(c) + r;
      if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"><v>' + v + '</v></c>';
      var s = String(v == null ? '' : v);
      return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(s) + '</t></is></c>';
    }
    var all = [header].concat(rows);
    var sheetRows = all.map(function (row, ri) {
      return '<row r="' + (ri + 1) + '">' + row.map(function (v, ci) { return cellXml(ri + 1, ci, v); }).join('') + '</row>';
    }).join('');
    var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + sheetRows + '</sheetData></worksheet>';
    var sname = (String(sheetName || 'Sheet1').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31)) || 'Sheet1';
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEsc(sname) + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
      { name: 'xl/worksheets/sheet1.xml', data: xml }
    ];
    var a = document.createElement('a');
    a.href = URL.createObjectURL(zipStore(files));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    ERP.toast('Exported ' + filename, 'success');
  };

  // ---------------- xlsx / csv reader (untuk Import Excel) ----------------
  function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Browser ini tidak mendukung baca .xlsx. Simpan file sebagai .csv lalu unggah lagi.'));
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([u8]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  ERP.readXlsx = function (file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var u8 = new Uint8Array(reader.result);
        if (!(u8[0] === 0x50 && u8[1] === 0x4B)) return cb(new Error('File bukan .xlsx yang valid'));
        var eocd = -1;
        for (var i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
          if (u8[i] === 0x50 && u8[i + 1] === 0x4B && u8[i + 2] === 5 && u8[i + 3] === 6) { eocd = i; break; }
        }
        if (eocd < 0) return cb(new Error('Struktur ZIP tidak ditemukan pada file'));
        var dv = new DataView(u8.buffer);
        var count = dv.getUint16(eocd + 10, true);
        var cdOff = dv.getUint32(eocd + 16, true);
        var entries = {}, p = cdOff;
        for (var n = 0; n < count; n++) {
          if (dv.getUint32(p, true) !== 0x02014b50) break;
          var method = dv.getUint16(p + 10, true);
          var compSize = dv.getUint32(p + 20, true);
          var nameLen = dv.getUint16(p + 28, true);
          var extraLen = dv.getUint16(p + 30, true);
          var cmtLen = dv.getUint16(p + 32, true);
          var localOff = dv.getUint32(p + 42, true);
          var name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
          entries[name] = { method: method, size: compSize, off: localOff };
          p += 46 + nameLen + extraLen + cmtLen;
        }
        function getData(nm) {
          var e = entries[nm];
          if (!e) return Promise.resolve(null);
          var lh = e.off;
          var nl = dv.getUint16(lh + 26, true), el = dv.getUint16(lh + 28, true);
          var start = lh + 30 + nl + el;
          var data = u8.subarray(start, start + e.size);
          if (e.method === 0) return Promise.resolve(new TextDecoder().decode(data));
          return inflateRaw(data).then(function (b) { return new TextDecoder().decode(b); });
        }
        var sheetKey = entries['xl/worksheets/sheet1.xml'] ? 'xl/worksheets/sheet1.xml' : Object.keys(entries).filter(function (k) { return /^xl\/worksheets\/.*\.xml$/.test(k); })[0];
        Promise.all([getData('xl/sharedStrings.xml'), getData(sheetKey)]).then(function (res) {
          var shared = [];
          if (res[0]) {
            var sx = new DOMParser().parseFromString(res[0], 'application/xml');
            Array.prototype.forEach.call(sx.getElementsByTagName('si'), function (si) {
              var txt = '';
              Array.prototype.forEach.call(si.getElementsByTagName('t'), function (t) { txt += t.textContent; });
              shared.push(txt);
            });
          }
          if (!res[1]) return cb(new Error('Sheet tidak ditemukan di file .xlsx'));
          var doc = new DOMParser().parseFromString(res[1], 'application/xml');
          var rows = [];
          Array.prototype.forEach.call(doc.getElementsByTagName('row'), function (r) {
            var arr = [];
            Array.prototype.forEach.call(r.getElementsByTagName('c'), function (c) {
              var ref = c.getAttribute('r') || '';
              var col = 0;
              var m = /^([A-Z]+)/.exec(ref);
              if (m) {
                for (var k = 0; k < m[1].length; k++) col = col * 26 + (m[1].charCodeAt(k) - 64);
                col -= 1;
              }
              var t = c.getAttribute('t') || '';
              var v = '';
              if (t === 'inlineStr') {
                Array.prototype.forEach.call(c.getElementsByTagName('t'), function (x) { v += x.textContent; });
              } else {
                var vn = c.getElementsByTagName('v')[0];
                v = vn ? vn.textContent : '';
                if (t === 's') v = shared[parseInt(v, 10)] || '';
              }
              arr[col] = v;
            });
            for (var j = 0; j < arr.length; j++) if (arr[j] == null) arr[j] = '';
            if (arr.some(function (x) { return String(x).trim() !== ''; })) rows.push(arr);
          });
          cb(null, rows);
        }).catch(function (err) { cb(err); });
      } catch (err) { cb(err); }
    };
    reader.onerror = function () { cb(new Error('Gagal membaca file')); };
    reader.readAsArrayBuffer(file);
  };
  ERP.parseCsv = function (text) {
    var rows = [], row = [], cell = '', q = false, i = 0;
    text = String(text || '').replace(/^\uFEFF/, '');
    while (i < text.length) {
      var ch = text[i];
      if (q) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
        } else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',' || ch === ';') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(function (x) { return String(x).trim() !== ''; })) rows.push(row);
        row = [];
      } else cell += ch;
      i++;
    }
    row.push(cell);
    if (row.some(function (x) { return String(x).trim() !== ''; })) rows.push(row);
    return rows;
  };

  // Click a table header to sort the rows (all accounting tables).
  function parseCellNum(s) {
    s = String(s).trim();
    if (!s || !/^\(?-?[\d,]+(\.\d+)?\)?$/.test(s)) return null;
    var neg = /^\(.*\)$/.test(s);
    s = s.replace(/[(),]/g, '');
    var n = Number(s);
    if (!isFinite(n)) return null;
    return neg ? -n : n;
  }
  ERP.enhanceTables = function () {
    var tables = document.querySelectorAll('table.grid');
    Array.prototype.forEach.call(tables, function (tbl) {
      var thead = tbl.querySelector('thead tr');
      var tbody = tbl.querySelector('tbody');
      if (!thead || !tbody) return;
      if (tbody.querySelector('input, select, textarea')) return;
      var ths = Array.prototype.slice.call(thead.children);
      var trs = Array.prototype.slice.call(tbody.children);
      if (ths.length < 2 || !trs.length) return;
      var bad = trs.some(function (tr) { return tr.children.length !== ths.length || tr.querySelector('[colspan]'); });
      if (bad) return;
      ths.forEach(function (thEl, colIdx) {
        if (thEl.getAttribute('data-act')) return;
        thEl.classList.add('sortable');
        thEl.addEventListener('click', function () {
          var dir = thEl.getAttribute('data-sortdir') === 'asc' ? 'desc' : 'asc';
          ths.forEach(function (o) {
            o.removeAttribute('data-sortdir');
            var ic = o.querySelector('.sort i'); if (ic) ic.className = 'fa fa-sort';
          });
          thEl.setAttribute('data-sortdir', dir);
          var ic2 = thEl.querySelector('.sort i'); if (ic2) ic2.className = 'fa fa-sort-' + dir;
          var nums = trs.map(function (tr) { return parseCellNum(tr.children[colIdx].textContent); });
          var allNum = nums.every(function (n) { return n !== null; });
          var sign = dir === 'asc' ? 1 : -1;
          trs.sort(function (a, b) {
            var av = a.children[colIdx].textContent.trim(), bv = b.children[colIdx].textContent.trim();
            if (allNum) return (parseCellNum(av) - parseCellNum(bv)) * sign;
            var r = av.localeCompare(bv, undefined, { numeric: true, sensitivity: 'base' });
            return r * sign;
          });
          trs.forEach(function (tr) { tbody.appendChild(tr); });
        });
      });
    });
  };

  // ---------------- toast & modal ----------------
  ERP.toast = function (msg, kind) {
    var root = document.getElementById('toast-root');
    if (!root) { root = document.createElement('div'); root.id = 'toast-root'; document.body.appendChild(root); }
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    root.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  };

  ERP.openModal = function (title, body, footer, opts) {
    var root = document.getElementById('modal-root');
    root.innerHTML = '<div class="modal-overlay" id="modal-overlay"><div class="modal-box ' + (opts && opts.wide ? 'wide' : '') + '">' +
      '<div class="modal-head"><span>' + title + '</span><button type="button" class="x" id="modal-x">×</button></div>' +
      '<div class="modal-body">' + body + '</div>' +
      (footer ? '<div class="modal-foot">' + footer + '</div>' : '') + '</div></div>';
    document.getElementById('modal-x').addEventListener('click', ERP.closeModal);
    document.getElementById('modal-overlay').addEventListener('click', function (e) { if (e.target.id === 'modal-overlay') ERP.closeModal(); });
    return root;
  };
  ERP.closeModal = function () { document.getElementById('modal-root').innerHTML = ''; };

  // ---------------- menus ----------------
  var GROUPS = ERP.groups = [
    { title: 'Transaction', icon: 'fa-cart-arrow-down', items: [
      ['jurnal', 'Jurnal Link'],
      ['book', 'Jurnal Efective'],
      ['jurnal-form', 'Jurnal Efective (Add/Edit)'],
      ['book-in-problem', 'Jurnal in Problem/Un Balance'],
      ['closing-periode', 'Closing Periode'],
      ['pip', 'Pip/Wip'],
      ['pip-reclass', 'Pip/Wip - Reclass']
    ]},
    { title: 'Reports', icon: 'fa-line-chart', items: [
      ['general-ledger', 'General Ledger'],
      ['trial-balance', 'Trial Balance'],
      ['balance-sheet', 'Balance Sheet'],
      ['financial-position-12months', 'Financial Position 12 Months'],
      ['financial-position', 'Financial Positions'],
      ['income-statement', 'Income Statement (Profit /(Loss))'],
      ['pnl-dimension', 'Income Statement per Dimension'],
      ['pnl-dimension-all', 'Income Statement Best 10 Dimension'],
      ['pnl-dimension-analysis', 'Income Statement Analysis By Dimension'],
      ['cashflow-indirect', 'Cash Flow,Change in Equity,etc'],
      ['dim-detailtrx', 'Detail Trx. by Dimension']
    ]},
    { title: 'Finance', icon: 'fa-money', items: [
      ['dashboard', 'Dashboard'],
      ['cash-bank', 'Buku Kas & Bank'],
      ['ar-ap', 'Piutang & Hutang (Aging)'],
      ['fixed-assets', 'Aset Tetap'],
      ['tax', 'Rekap Pajak (PPN)'],
      ['budget', 'Anggaran vs Realisasi']
    ]},
    { title: 'Master Files', icon: 'fa-folder-open', items: [
      ['company-profile', 'Company Profile'],
      ['coa', 'Chart Of Account'],
      ['dimval', 'Dimension Value'],
      ['group-account', 'Group Account'],
      ['dimsetup', 'Dimension Setup'],
      ['accrued-template', 'Template Jurnal Accrue'],
      ['project', 'Project'],
      ['project-job-type', 'Project Job Type']
    ]},
    { title: 'Setings', icon: 'fa-cogs', items: [
      ['bs-layout-lines', 'Layout Balance Sheet'],
      ['fp-layout-lines', 'Layout Financial Position'],
      ['is-layout-lines', 'Layout Income Statement'],
      ['cashflow-indirect-layout', 'Layout Cash Flow,Change Equity,etc'],
      ['set-periode', 'Set Current Periode'],
      ['users', 'User & Access'],
      ['backup', 'Backup, Restore & Audit Trail']
    ]}
  ];

  ERP.menuColumns = function () {
    return '<div class="menu-columns">' + GROUPS.map(function (g) {
      return '<div><h5><i class="fa ' + g.icon + '"></i> ' + g.title + ' </h5><ul>' + g.items.map(function (it) {
        return '<li><a href="#/accounting/' + it[0] + '" data-act="close-menus"><i class="fa fa-sign-out"></i> ' + esc(it[1]) + ' </a></li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div>';
  };

  function megaMenu() {
    return '<div class="menu-mega" id="acct-mega"><div class="mega-row">' + GROUPS.map(function (g) {
      return '<div><h5><i class="fa ' + g.icon + '"></i> ' + g.title + ' </h5><ul>' + g.items.map(function (it) {
        return '<li><a href="#/accounting/' + it[0] + '" data-act="close-menus"><i class="fa fa-sign-out"></i> ' + esc(it[1]) + ' </a></li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div></div>';
  }

  // ---------------- state ----------------
  ERP.state = {
    loggedIn: sessionStorage.getItem('ekos.auth') === '1',
    coa: { year: 2026, code: '', name: '', page: 1, limit: 15 },
    book: { page: 1, limit: 20, filterOpen: false, from: '2026-01-01', to: '2026-01-31', desc: '', nomor: '', group: '-- All Source -', dim: 'Departement', dimval: '', accFrom: '', accTo: '', reff: '', sort: 'nomor', sortDir: 'asc', importOpen: false, expanded: null, selected: null },
    jurnalForm: { no: '', date: '2026-01-31', group: '', lines: [], remain: false, editIndex: null },
    pip: { page: 1, limit: 10, rows: [], qCode: '', qName: '', qAcc: '', qStatus: '-- ALL --' },
    inProblem: { page: 1, limit: 10, from: '', to: '', filterOpen: true, postingOpen: false, jlFilterOpen: false, jlFrom: '', jlTo: '', bipFrom: '', bipTo: '' },
    tb: { page: 1, limit: 15, processed: false, from: '01/01/2026', to: '01/31/2026', accFrom: '', accTo: '', excludeAcc: false, headerAccount: false, noZero: false },
    gl: { page: 1, limit: 15, processed: false, from: '01/01/2026', to: '01/31/2026', account: '', accTo: '', withDim: true, excludeAcc: false, excludeAccText: '', noZero: false, showFilter: false },
    bs: { processed: false, layout: 'BS', from: '01/01/2026', to: '01/31/2026' },
    fp: { processed: false, layout: 'NPTAW', from: '01/01/2026', to: '01/31/2026' },
    fp12: { processed: false, layout: 'ALL ACCOUNT', from: '01/01/2026', to: '01/31/2026' },
    is: { processed: false, layout: 'DEFAULT', tab: 'summary', from: '01/01/2026', to: '01/31/2026', excludeZero: false },
    pnlDim: { processed: false, tab: 'summary', layout: 'DEFAULT', dim: 'Project', dimval: '', from: '01/01/2026', to: '01/31/2026' },
    pnlAll: { processed: false, layout: 'DEFAULT', dim: 'Project', from: '01/01/2026', to: '01/31/2026', maxCol: 10, sort: 'REVENUE' },
    pnlAnalysis: { processed: false, layout: 'DEFAULT', dimRow: 'Project', dimCol: 'Periode', from: '01/01/2026', to: '01/31/2026' },
    cashflow: { processed: false, layout: '2020 FP', from: '01/01/2026', to: '01/31/2026', mode: 'month' },
    dimDetail: { processed: false, dim: 'Project', dimval: '', account: '', from: '01/01/2026', to: '01/31/2026', page: 1, limit: 10, showFilter: false },
    users: [
      { username: 'pandji', password: '123456', full_name: 'Pandji Dewanto', role: 'admin', active: true },
      { username: 'dewiutari', password: '123456', full_name: 'Dewi Utari', role: 'editor', active: true },
      { username: 'viewer', password: '123456', full_name: 'Viewer', role: 'viewer', active: true }
    ],
    assets: { rows: [
      { code: 'FA-001', name: 'Mesin Printing', date: '2024-01-31', cost: 120000000, salvage: 12000000, life: 60, acc: '1201101', accum: '1201201', exp: '6411', active: true, posted: [] },
      { code: 'FA-002', name: 'Kendaraan Operasional', date: '2024-06-30', cost: 240000000, salvage: 24000000, life: 60, acc: '1201102', accum: '1201202', exp: '6412', active: true, posted: [] },
      { code: 'FA-003', name: 'Perangkat Komputer', date: '2025-01-31', cost: 36000000, salvage: 0, life: 36, acc: '1201103', accum: '1201203', exp: '6413', active: true, posted: [] }
    ] },
    budget: { rows: {}, page: 1, limit: 15 },
    cash: { acct: '', from: '2026-01-01', to: '2026-01-31', rec: [] },
    arap: { type: 'ar', ref: '2026-01-31', page: 1, limit: 15 },
    audit: [],
    dimval: { dim: 'Departement', code: '', name: '', active: '', page: 1, limit: 10 },
    groupAccount: { filterOpen: false, rows: [], page: 1, limit: 10, q: '' },
    accrued: { filterOpen: false, rows: [], page: 1, limit: 10, dim: 'Project', dimval: '', acccode: '', accname: '', vendor: '' },
    project: { q: '', type: '', page: 1, limit: 10, rows: [] },
    jobType: { rows: [], page: 1, limit: 10 },
    layouts: {
      bs: { name: 'BS', rows: [] },
      fp: { name: 'NPTAW', rows: [] },
      is: { name: 'DEFAULT', rows: [] },
      cf: { name: '2020 FP', rows: [] }
    },
    buku: D.buku.slice(),
    coaByYear: {},
    dimvalRows: D.dimval.slice(),
    dimsetupRows: D.dimsetup.map(function (r) { return Object.assign({}, r); }),
    dimsetupEdited: false
  };

  // Deep-copy COA rows so edits are local.
  Object.keys(D.coaByYear).forEach(function (y) {
    ERP.state.coaByYear[y] = D.coaByYear[y].map(function (r) { return Object.assign({}, r); });
  });

  // ---------------- user aktif & peran ----------------
  ERP.syncUser = function () {
    var uname = 'pandji';
    try { uname = sessionStorage.getItem('ekos.auth.user') || 'pandji'; } catch (e) {}
    var list = ERP.state.users || [];
    var u = list.filter(function (x) { return x.username === uname; })[0] || list[0];
    if (u) {
      ERP.user = Object.assign({}, D.user, { username: u.username, full_name: u.full_name, role: u.role });
      ERP.role = u.role || 'editor';
    }
  };
  ERP.logAudit = function (act) {
    var S = ERP.state;
    if (!Array.isArray(S.audit)) S.audit = [];
    S.audit.unshift({ t: new Date().toISOString(), u: ERP.user.username, a: act, p: ERP.current });
    if (S.audit.length > 300) S.audit.length = 300;
  };
  var MUTATE_RE = /(?:^|-)(add|edit|save|delete|delete-do|del|upload|import-do|posting-do|closing-do|closing-confirm|refresh|restore-do|post|reset-do)$/;
  ERP.isMutate = function (act) { return MUTATE_RE.test(act); };

  // ---------------- local persistence (pengganti simpan ke server) ----------------
  var STORE_KEY = 'ekos.accounting.state.v1';
  function snapshot() {
    var S = ERP.state;
    return {
      buku: S.buku, coaByYear: S.coaByYear, dimvalRows: S.dimvalRows, dimsetupRows: S.dimsetupRows,
      layouts: S.layouts,
      groupAccount: S.groupAccount.rows, accrued: S.accrued.rows, project: S.project.rows,
      jobType: S.jobType.rows, pip: S.pip.rows, periode: D.periode, setPeriodeTarget: S.setPeriodeTarget,
      company: D.company, users: S.users, assets: S.assets.rows, budget: S.budget.rows,
      cash: { rec: S.cash.rec }, audit: S.audit
    };
  }
  function applySnap(d) {
    var S = ERP.state;
    if (Array.isArray(d.buku)) S.buku = d.buku;
    if (d.coaByYear) {
      Object.keys(S.coaByYear).forEach(function (y) { if (Array.isArray(d.coaByYear[y])) S.coaByYear[y] = d.coaByYear[y]; });
    }
    if (Array.isArray(d.dimvalRows)) S.dimvalRows = d.dimvalRows;
    if (Array.isArray(d.dimsetupRows)) S.dimsetupRows = d.dimsetupRows;
    if (d.layouts) Object.keys(S.layouts).forEach(function (k) { if (d.layouts[k]) S.layouts[k] = d.layouts[k]; });
    if (Array.isArray(d.groupAccount)) S.groupAccount.rows = d.groupAccount;
    if (Array.isArray(d.accrued)) S.accrued.rows = d.accrued;
    if (Array.isArray(d.project)) S.project.rows = d.project;
    if (Array.isArray(d.jobType)) S.jobType.rows = d.jobType;
    if (Array.isArray(d.pip)) S.pip.rows = d.pip;
    if (d.periode && typeof d.periode === 'object') Object.assign(D.periode, d.periode);
    if (typeof d.setPeriodeTarget === 'string') S.setPeriodeTarget = d.setPeriodeTarget;
    if (d.company && typeof d.company === 'object') Object.assign(D.company, d.company);
    if (Array.isArray(d.users) && d.users.length) S.users = d.users;
    if (Array.isArray(d.assets)) S.assets.rows = d.assets;
    if (d.budget && typeof d.budget === 'object') S.budget.rows = d.budget;
    if (d.cash && Array.isArray(d.cash.rec)) S.cash.rec = d.cash.rec;
    if (Array.isArray(d.audit)) S.audit = d.audit;
  }
  ERP.persist = function () {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(snapshot())); } catch (e) { /* storage penuh / diblokir: abaikan */ }
  };
  ERP.restore = function () {
    try {
      var raw = null;
      try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && typeof d === 'object') applySnap(d);
    } catch (e) { /* data rusak: pakai data awal */ }
  };
  ERP.backupJson = function () {
    ERP.persist();
    var raw = '';
    try { raw = localStorage.getItem(STORE_KEY) || ''; } catch (e) { raw = ''; }
    return raw || JSON.stringify(snapshot());
  };
  ERP.restoreFromJson = function (txt) {
    var d = JSON.parse(txt);
    if (!d || typeof d !== 'object') throw new Error('Format backup tidak valid');
    applySnap(d);
    ERP.persist();
    ERP.syncUser();
  };
  ERP.resetDemo = function () { try { localStorage.removeItem(STORE_KEY); } catch (e) {} };
  ERP.restore();
  ERP.syncUser();

  // ---------------- shell ----------------
  ERP.navbar = function (withAccounting) {
    return '<header class="app-header"><nav class="navbar">' +
      '<a href="#/modules" class="navbar-brand"><img src="assets/finara-horizontal.svg" height="42" alt="Finara ERP"></a>' +
      '<ul class="navbar-nav">' +
      '<li><a href="#/modules" class="nav-link"><i class="fa fa-th-large"></i> Modules</a></li>' +
      (withAccounting ? '<li><button type="button" class="nav-link" data-act="toggle-acct-menu">Accounting <i class="fa fa-angle-down" style="margin-left:2px"></i></button></li>' : '') +
      '</ul>' +
      '<div class="navbar-right">' +
      '<span class="company-name">' + esc(D.company.company) + '</span>' +
      (ERP.role === 'viewer' ? '<span class="role-badge">Viewer · Read-only</span>' : '') +
      '<div class="user-chip" data-act="toggle-user-menu">' +
      '<span class="avatar"><i class="fa fa-user"></i></span><span>' + esc(D.user.username) + '</span>' +
      '<div class="user-menu-list" id="user-menu-list">' +
      '<button type="button" data-act="go-modules">List ERP Modules</button>' +
      '<button type="button" data-act="outside-scope" data-name="Pending Approval/Task">Pending Approval/Task</button>' +
      '<button type="button" data-act="outside-scope" data-name="Material Requisition">Material Requisition</button>' +
      '<button type="button" data-act="outside-scope" data-name="Serah Terima Dokumen">Serah Terima Dokumen</button>' +
      '<button type="button" data-act="outside-scope" data-name="Catatan Pemakaian Dana">Catatan Pemakaian Dana</button>' +
      '<button type="button" data-act="user-profile">User Profile</button>' +
      '<button type="button" data-act="sign-out">Sign Out</button>' +
      '</div></div></div>' +
      '</nav>' + (withAccounting ? megaMenu() : '') + '</header>';
  };

  // ---------------- pages: login, modules, home ----------------
  function loginPage() {
    return '<div class="login-wrap"><div class="login-group">' +
      '<div class="login-card"><div class="login-logo"><img src="assets/finara-stacked.svg" height="110" alt="Finara Logo"></div>' +
      '<p class="subtitle">Sign In to your account</p>' +
      '<form id="login-form" autocomplete="off">' +
      '<div class="input-group" style="margin-bottom:14px"><span class="addon"><i class="fa fa-user"></i></span><input id="login-user" type="text" class="form-control" placeholder="Username" autocomplete="username"></div>' +
      '<div class="input-group" style="margin-bottom:16px"><span class="addon"><i class="fa fa-lock"></i></span><input id="login-pass" type="password" class="form-control" placeholder="Password" autocomplete="current-password"></div>' +
      '<div class="login-err" id="login-err"></div>' +
      '<button type="submit" class="btn btn-primary" id="login-btn" style="padding:7px 26px">Login</button>' +
      '</form></div>' +
      '<div class="login-side"><img src="assets/finara-banner.svg" alt="Finara Banner"></div>' +
      '</div></div>';
  }

  function bindLogin() {
    var form = document.getElementById('login-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var u = document.getElementById('login-user').value.trim();
      var p = document.getElementById('login-pass').value;
      var found = (ERP.state.users || []).filter(function (x) {
        return x.username === u && x.password === p && x.active !== false;
      })[0];
      if (found) {
        ERP.state.loggedIn = true;
        sessionStorage.setItem('ekos.auth', '1');
        sessionStorage.setItem('ekos.auth.user', found.username);
        ERP.syncUser();
        location.hash = '#/modules';
      } else {
        document.getElementById('login-err').textContent = 'Invalid username or password.';
      }
    });
  }

  function modulesPage() {
    var body = '<div class="modules-wrap">' +
      '<div class="modules-grid">' +
      '<a class="module-card" href="#/accounting/home"><span class="module-icon"><i class="fa fa-laptop"></i></span><span><div class="module-name">Accounting</div><div class="module-desc">General Ledger (GL)</div></span></a>' +
      '</div>' +
      '<div class="card"><div class="card-header"><div class="todo-head"><span class="card-title">Todo List</span><span class="todo-search">Filter <input type="text" placeholder="Type to Search"></span></div></div>' +
      '<div class="card-body" style="padding:0"><table class="grid" style="border:0"><thead><tr><th style="width:32%">Doc./Task Name <span class="sort"><i class="fa fa-sort"></i></span></th><th style="width:32%">Doc./Task Description</th><th style="width:18%">Created By <span class="sort"><i class="fa fa-sort"></i></span></th><th>Created @ <span class="sort"><i class="fa fa-sort-desc"></i></span></th></tr></thead><tbody><tr><td colspan="4" class="empty-cell">There are no records to show</td></tr></tbody></table></div></div>' +
      '<div class="card"><div class="card-header"><span class="card-title">Activity / Agenda</span></div><div class="card-body activity-box"></div></div>' +
      '</div>';
    return ERP.navbar(false) + body;
  }

  function homePage() {
    var body = ERP.card('Accounting &gt; Menus', '', ERP.menuColumns(), { tight: true });
    return ERP.navbar(true) + '<div class="page-wrap">' + body + '</div>';
  }

  ERP.renderAccounting = function (content) {
    document.getElementById('app').innerHTML = ERP.navbar(true) + '<div class="page-wrap">' + content + '</div>';
  };

  ERP.rerender = function () { ERP.route(); };

  // ---------------- router ----------------
  ERP.route = function () {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var auth = sessionStorage.getItem('ekos.auth') === '1';
    ERP.state.loggedIn = auth;
    if (!auth && raw !== 'page/login') { location.hash = '#/page/login'; return; }
    if (auth && (raw === '' || raw === 'page/login')) { location.hash = '#/modules'; return; }

    var app = document.getElementById('app');
    window.scrollTo(0, 0);
    if (raw === 'page/login') {
      ERP.current = 'login';
      app.innerHTML = loginPage();
      bindLogin();
      return;
    }
    if (raw === 'modules') {
      ERP.current = 'modules';
      app.innerHTML = modulesPage();
      return;
    }
    if (raw === 'accounting' || raw === 'accounting/home') {
      ERP.current = 'home';
      app.innerHTML = homePage();
      return;
    }
    if (raw.indexOf('accounting/') === 0) {
      var key = raw.slice('accounting/'.length);
      var r = ERP.routes[key];
      if (!r) {
        ERP.renderAccounting(ERP.card('Not Found', ERP.btn('btn-primary', '', 'Back', 'close'), '<p>Page not found: ' + esc(key) + '</p>'));
        return;
      }
      ERP.current = key;
      var out = r.render();
      ERP.renderAccounting(out);
      if (r.mount) r.mount();
      ERP.enhanceTables();
      return;
    }
    location.hash = '#/modules';
  };

  // ---------------- global actions ----------------
  ERP.actions['close'] = function () { location.hash = '#/accounting/home'; };
  ERP.actions['go-modules'] = function () { location.hash = '#/modules'; };
  ERP.actions['outside-scope'] = function (el) {
    ERP.toast((el.getAttribute('data-name') || 'This menu') + ' is outside the Accounting module.', 'error');
  };
  ERP.actions['sign-out'] = function () {
    sessionStorage.removeItem('ekos.auth');
    sessionStorage.removeItem('ekos.auth.user');
    location.hash = '#/page/login';
  };
  ERP.actions['user-profile'] = function () {
    var u = ERP.user;
    ERP.openModal('User Profile',
      '<div class="form-grid">' +
      '<label>Username</label><div>' + esc(u.username) + '</div>' +
      '<label>Full Name</label><div>' + esc(u.full_name) + '</div>' +
      '<label>Company</label><div>' + esc(u.company) + '</div>' +
      '<label>Jabatan</label><div>' + esc(u.jabatan || '') + '</div>' +
      '<label>Role</label><div>' + esc(u.role || '') + '</div>' +
      '<label>Email</label><div>' + esc(u.email || '') + '</div>' +
      '<label>Mobile</label><div>' + esc(u.mobile || '') + '</div>' +
      '</div>', '<button type="button" class="btn btn-primary" id="profile-ok">OK</button>');
    document.getElementById('profile-ok').addEventListener('click', ERP.closeModal);
  };
  ERP.actions['pg'] = function (el) {
    var k = el.getAttribute('data-pgkey');
    var st = ERP.state[k];
    if (st) { st.page = parseInt(el.getAttribute('data-page'), 10) || 1; ERP.rerender(); }
  };
  ERP.actions['print'] = function () { window.print(); };
  ERP.actions['close-menus'] = function () {
    var m = document.getElementById('acct-mega');
    if (m) m.classList.remove('open');
    var u = document.getElementById('user-menu-list');
    if (u) u.classList.remove('open');
    ERP.state.book.importOpen = false;
    var im = document.querySelector('.import-menu');
    if (im) im.remove();
  };
  ERP.actions['toggle-acct-menu'] = function (el, e) {
    e.stopPropagation();
    var m = document.getElementById('acct-mega');
    if (m) m.classList.toggle('open');
  };
  ERP.actions['toggle-user-menu'] = function (el, e) {
    if (e.target.closest && e.target.closest('.user-menu-list')) return;
    e.stopPropagation();
    var u = document.getElementById('user-menu-list');
    if (u) u.classList.toggle('open');
  };

  // ---------------- event delegation ----------------
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) {
      document.querySelectorAll('.menu-mega.open, .user-menu-list.open').forEach(function (m) { m.classList.remove('open'); });
      ERP.state.book.importOpen = false;
      var im0 = document.querySelector('.import-menu');
      if (im0) im0.remove();
      return;
    }
    var act = el.getAttribute('data-act');
    var fn = ERP.actions[act];
    if (fn) {
      if (el.tagName === 'A' && el.getAttribute('href') && el.getAttribute('href').charAt(0) === '#') {
        // Keep navigation; still close menus.
      }
      if (ERP.role === 'viewer' && ERP.isMutate(act)) {
        ERP.toast('Mode read-only: peran Viewer tidak boleh mengubah data.', 'error');
        return;
      }
      fn(el, e);
      if (ERP.isMutate(act)) ERP.logAudit(act);
      ERP.persist();
    }
  });

  window.addEventListener('hashchange', ERP.route);
  document.addEventListener('DOMContentLoaded', function () {
    ERP.route();
  });
})();
