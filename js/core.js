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
  var XLSX_STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>' +
    '<fonts count="5">' +
    '<font><sz val="10"/><color rgb="FF33332E"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="10"/><color rgb="FF000000"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="20"/><color rgb="FFE60023"/><name val="Calibri"/></font>' +
    '<font><i/><sz val="10"/><color rgb="FF62625B"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="4">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE60023"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF6F6F3"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FFE5E5E0"/></bottom><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="8">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="4" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '<xf numFmtId="164" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  ERP.exportXlsx = function (filename, sheetName, header, rows, opts) {
    opts = opts || {};
    var branded = !opts.plain;
    var headRowNo = branded ? 4 : 1;
    function cellXml(r, c, v, sIdx) {
      var ref = colName(c) + r;
      if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + (sIdx ? ' s="' + sIdx + '"' : '') + '><v>' + v + '</v></c>';
      var s = String(v == null ? '' : v);
      return '<c r="' + ref + '"' + (sIdx ? ' s="' + sIdx + '"' : '') + ' t="inlineStr"><is><t xml:space="preserve">' + xmlEsc(s) + '</t></is></c>';
    }
    var sheetRows = [];
    if (branded) {
      var today = new Date();
      var dateStr = String(today.getDate()).padStart(2, '0') + '/' + String(today.getMonth() + 1).padStart(2, '0') + '/' + today.getFullYear();
      var sub = (D.company && D.company.company ? D.company.company + '  ·  ' : '') + (sheetName || 'Report') + '  ·  ' + dateStr;
      sheetRows.push('<row r="1" ht="28" customHeight="1">' + cellXml(1, 0, 'Finara', 1) + '</row>');
      sheetRows.push('<row r="2">' + cellXml(2, 0, sub, 2) + '</row>');
    }
    sheetRows.push('<row r="' + headRowNo + '" ht="20" customHeight="1">' + header.map(function (v, ci) { return cellXml(headRowNo, ci, v, 3); }).join('') + '</row>');
    rows.forEach(function (row, ri) {
      var r = headRowNo + 1 + ri;
      var isTotal = /^(total|grand total|jumlah|sub\s*total|subtotal)/i.test(String(row[0] == null ? '' : row[0]).trim());
      sheetRows.push('<row r="' + r + '">' + row.map(function (v, ci) {
        var num = typeof v === 'number' && isFinite(v);
        var sIdx = isTotal ? (num ? 7 : 6) : (num ? 5 : 4);
        return cellXml(r, ci, v, sIdx);
      }).join('') + '</row>');
    });
    // Auto column widths (capped so the sheet fits A4).
    var colCount = header.length;
    rows.forEach(function (row) { if (row.length > colCount) colCount = row.length; });
    var widths = [];
    for (var ci2 = 0; ci2 < colCount; ci2++) {
      var len = String(header[ci2] == null ? '' : header[ci2]).length;
      rows.forEach(function (row) {
        var v = row[ci2];
        var s = typeof v === 'number' && isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(v == null ? '' : v);
        if (s.length > len) len = s.length;
      });
      widths.push(Math.max(10, Math.min(52, len + 2)));
    }
    var colsXml = '<cols>' + widths.map(function (w, i) {
      return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
    }).join('') + '</cols>';
    var landscape = colCount > 6 || widths.reduce(function (a, b) { return a + b; }, 0) > 90;
    var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="' + headRowNo + '" topLeftCell="A' + (headRowNo + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      colsXml + '<sheetData>' + sheetRows.join('') + '</sheetData>' +
      '<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>' +
      '<pageSetup paperSize="9" orientation="' + (landscape ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/>' +
      '</worksheet>';
    var sname = (String(sheetName || 'Sheet1').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31)) || 'Sheet1';
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEsc(sname) + '" sheetId="1" r:id="rId1"/></sheets></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { name: 'xl/styles.xml', data: XLSX_STYLES },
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
  ];

  var DASHBOARD_GROUP = { title: 'Dashboard', icon: 'fa-dashboard', items: [
    ['bi', 'Report Summary']
  ] };
  function modulesList() { return [DASHBOARD_GROUP].concat(GROUPS, [SETTINGS_GROUP]); }

  var SETTINGS_GROUP = { title: 'Settings', icon: 'fa-cogs', items: [
    ['bs-layout-lines', 'Layout Balance Sheet'],
    ['fp-layout-lines', 'Layout Financial Position'],
    ['is-layout-lines', 'Layout Income Statement'],
    ['cashflow-indirect-layout', 'Layout Cash Flow,Change Equity,etc'],
    ['set-periode', 'Set Current Periode'],
    ['users', 'User & Access'],
    ['backup', 'Backup, Restore & Audit Trail']
  ] };

  ERP.menuColumns = function () {
    return '<div class="menu-columns">' + GROUPS.map(function (g) {
      return '<div class="menu-group"><h5><span class="menu-group-ico"><i class="fa ' + g.icon + '"></i></span> ' + g.title + '</h5><ul>' + g.items.map(function (it) {
        return '<li><a href="#/accounting/' + it[0] + '" data-act="close-menus"><i class="fa fa-angle-right"></i> ' + esc(it[1]) + '</a></li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div>';
  };

  function findItem(key) {
    var all = modulesList();
    for (var gi = 0; gi < all.length; gi++) {
      for (var ii = 0; ii < all[gi].items.length; ii++) {
        if (all[gi].items[ii][0] === key) return { group: all[gi], item: all[gi].items[ii] };
      }
    }
    return null;
  }
  ERP.pageLabel = function (key) {
    var f = findItem(key);
    return f ? f.item[1] : '';
  };

  function sidebar() {
    var cur = ERP.current;
    var mods = modulesList();
    var tiles = '<a class="sb-mod' + (cur === 'home' ? ' active' : '') + '" href="#/accounting/home"><span class="sb-mod-ico"><i class="fa fa-home"></i></span><span class="sb-mod-name">Home</span></a>' +
      mods.map(function (g, i) {
        var active = cur === 'group-' + i || cur === 'settings-home' && g === SETTINGS_GROUP || g.items.some(function (it) { return it[0] === cur; });
        return '<a class="sb-mod' + (active ? ' active' : '') + '" href="#/accounting/group/' + i + '"><span class="sb-mod-ico"><i class="fa ' + g.icon + '"></i></span><span class="sb-mod-name">' + esc(g.title) + '</span></a>';
      }).join('');
    return '<aside class="sidebar" id="app-sidebar">' +
      '<a href="#/accounting/home" class="sidebar-brand"><img src="assets/finara-horizontal.svg" height="34" alt="Finara"></a>' +
      '<nav class="sidebar-nav"><div class="sb-mods">' + tiles + '</div></nav>' +
      '<div class="sidebar-foot">' +
      '<div class="sb-user"><span class="avatar"><i class="fa fa-user"></i></span><span><strong>' + esc(D.user.full_name || D.user.username) + '</strong><small>' + esc(D.user.jabatan || D.user.role || '') + '</small></span></div>' +
      '<button type="button" class="sb-signout" data-act="sign-out"><i class="fa fa-sign-out"></i> Sign Out</button>' +
      '</div></aside>';
  }

  function topbar() {
    var cur = ERP.current;
    var found = findItem(cur);
    var title = 'Accounting', crumb = 'Accounting';
    if (cur === 'home') { title = 'Accounting Home'; crumb = 'Accounting'; }
    else if (cur === 'bi') { title = 'Dashboard'; crumb = 'Accounting / Dashboard'; }
    else if (cur === 'settings-home') { title = 'Settings'; crumb = 'Settings'; }
    else if (cur.indexOf('group-') === 0) {
      var grp = modulesList()[parseInt(cur.slice(6), 10)];
      if (grp) { title = grp.title; crumb = 'Accounting / ' + grp.title; }
    }
    else if (found) { title = found.item[1]; crumb = 'Accounting / ' + found.group.title + ' / ' + found.item[1]; }
    return '<header class="topbar">' +
      '<button type="button" class="topbar-burger" data-act="toggle-sidebar" aria-label="Menu"><i class="fa fa-bars"></i></button>' +
      '<div class="topbar-title"><span class="topbar-crumb">' + esc(crumb) + '</span>' +
      '<h1>' + esc(title) + '</h1></div>' +
      '<a class="topbar-brand" href="#/accounting/home">Finara</a>' +
      '<div class="topbar-right">' +
      '<span class="company-name">' + esc(D.company.company) + '</span>' +
      (ERP.role === 'viewer' ? '<span class="role-badge">Viewer · Read-only</span>' : '') +
      '<div class="user-chip" data-act="toggle-user-menu">' +
      '<span class="avatar"><i class="fa fa-user"></i></span><span class="user-chip-name">' + esc(D.user.username) + '</span>' +
      '<div class="user-menu-list" id="user-menu-list">' +
      '<button type="button" data-act="outside-scope" data-name="Pending Approval/Task">Pending Approval/Task</button>' +
      '<button type="button" data-act="outside-scope" data-name="Material Requisition">Material Requisition</button>' +
      '<button type="button" data-act="outside-scope" data-name="Serah Terima Dokumen">Serah Terima Dokumen</button>' +
      '<button type="button" data-act="outside-scope" data-name="Catatan Pemakaian Dana">Catatan Pemakaian Dana</button>' +
      '<button type="button" data-act="user-profile">User Profile</button>' +
      '<button type="button" data-act="sign-out">Sign Out</button>' +
      '</div></div></div></header>';
  }

  function shell(content) {
    return '<div class="app-shell" id="app-shell"><button type="button" class="sidebar-rail" tabindex="-1" aria-label="Open menu"></button>' + sidebar() +
      '<div class="sidebar-scrim" data-act="close-sidebar"></div>' +
      '<div class="app-main">' + topbar() + '<div class="page-wrap">' + content + '</div></div></div>';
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
  function loginPage() {
    return '<div class="login-wrap"><div class="login-shell">' +
      '<section class="login-hero">' +
      '<div class="login-hero-brand"><img src="assets/finara-stacked.svg" height="120" alt="Finara Logo"></div>' +
      '<h2>Keep every number<br><span>in its place.</span></h2>' +
      '<p>General ledger, reports, cash, assets and tax in one calm workspace.</p>' +
      '</section>' +
      '<section class="login-card">' +
      '<h4>Welcome back</h4>' +
      '<p class="subtitle">Sign in to continue to your accounting workspace.</p>' +
      '<form id="login-form" autocomplete="off">' +
      '<label class="login-lbl">Username</label>' +
      '<div class="login-field"><i class="fa fa-user"></i><input id="login-user" type="text" class="form-control" placeholder="Enter your username" autocomplete="username"></div>' +
      '<label class="login-lbl">Password</label>' +
      '<div class="login-field"><i class="fa fa-lock"></i><input id="login-pass" type="password" class="form-control" placeholder="Enter your password" autocomplete="current-password"></div>' +
      '<div class="login-err" id="login-err"></div>' +
      '<button type="submit" class="btn btn-primary login-submit" id="login-btn">Sign In</button>' +
      '</form></section>' +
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
        location.hash = '#/accounting/home';
      } else {
        document.getElementById('login-err').textContent = 'Invalid username or password.';
      }
    });
  }

  var ICONS = {
    'jurnal': 'fa-link', 'book': 'fa-book', 'jurnal-form': 'fa-pencil-square-o', 'book-in-problem': 'fa-exclamation-triangle',
    'closing-periode': 'fa-lock', 'pip': 'fa-cubes', 'pip-reclass': 'fa-exchange',
    'general-ledger': 'fa-book', 'trial-balance': 'fa-balance-scale', 'balance-sheet': 'fa-file-text-o',
    'financial-position-12months': 'fa-calendar', 'financial-position': 'fa-file-text', 'income-statement': 'fa-line-chart',
    'pnl-dimension': 'fa-th', 'pnl-dimension-all': 'fa-star', 'pnl-dimension-analysis': 'fa-bar-chart',
    'cashflow-indirect': 'fa-money', 'dim-detailtrx': 'fa-list',
    'bi': 'fa-dashboard', 'dashboard': 'fa-dashboard', 'cash-bank': 'fa-university', 'ar-ap': 'fa-clock-o', 'fixed-assets': 'fa-building',
    'tax': 'fa-percent', 'budget': 'fa-pie-chart',
    'company-profile': 'fa-building-o', 'coa': 'fa-sitemap', 'dimval': 'fa-tags', 'group-account': 'fa-object-group',
    'dimsetup': 'fa-sliders', 'accrued-template': 'fa-file-text-o', 'project': 'fa-briefcase', 'project-job-type': 'fa-wrench',
    'bs-layout-lines': 'fa-th-list', 'fp-layout-lines': 'fa-th-list', 'is-layout-lines': 'fa-th-list',
    'cashflow-indirect-layout': 'fa-th-list', 'set-periode': 'fa-calendar-check-o', 'users': 'fa-users', 'backup': 'fa-database'
  };

  function groupMenuBody(g) {
    return '<div class="menu-items">' +
      g.items.map(function (it) {
        var ico = ICONS[it[0]] || g.icon;
        return '<a class="menu-item" href="#/accounting/' + it[0] + '" data-act="close-menus"><span class="menu-item-ico"><i class="fa ' + ico + '"></i></span><span class="menu-item-name">' + esc(it[1]) + '</span><i class="fa fa-angle-right menu-item-arrow"></i></a>';
      }).join('') + '</div>';
  }

  function homePage() {
    var mods = modulesList();
    var tiles = mods.map(function (g, i) {
      return '<a class="home-mod" href="#/accounting/group/' + i + '"><span class="home-mod-ico"><i class="fa ' + g.icon + '"></i></span><span class="home-mod-name">' + esc(g.title) + '</span></a>';
    }).join('');
    var body = '<div class="home-logo"><img src="assets/finara-stacked.svg" alt="Finara"></div>' +
      '<div class="home-mods">' + tiles + '</div>';
    return shell(body);
  }

  function settingsHomePage() {
    return shell(groupMenuBody(SETTINGS_GROUP));
  }

  ERP.renderAccounting = function (content) {
    document.getElementById('app').innerHTML = shell(content);
  };

  ERP.rerender = function () { ERP.route(); };

  // ---------------- JV preview (mirrors the original 'Preview as PDF' modal) ----------------
  ERP.jvLines = function (jv, iso) {
    var S = ERP.state;
    var list = S.buku.filter(function (r) {
      return String(r.nomor) === String(jv) && (!iso || ERP.wibDate(r.tanggal) === iso);
    });
    if (!list.length && iso) {
      list = S.buku.filter(function (r) { return String(r.nomor) === String(jv); });
    }
    return list;
  };
  ERP.jvPreviewHtml = function (jv, iso) {
    var lines = ERP.jvLines(jv, iso);
    var first = lines[0] || {};
    var td = 0, tc = 0;
    var rows = lines.map(function (r) {
      td += Number(r.debit) || 0; tc += Number(r.credit) || 0;
      return '<tr><td>' + esc(r.kodeacc) + ' ' + esc(r.namaacc) + '</td><td>' + esc(r.uraian) + '</td><td>' + esc(r.reff) + '</td>' +
        '<td class="right">' + fmt(r.debit) + '</td><td class="right">' + fmt(r.credit) + '</td></tr>';
    }).join('');
    if (!rows) rows = '<tr><td colspan="5" class="empty-cell">No journal lines found.</td></tr>';
    var co = D.company && D.company.company ? D.company.company : '';
    return '<div class="jv-paper">' +
      '<div class="jv-head"><div><div class="jv-brand">Finara</div><div class="jv-company">' + esc(co) + '</div></div>' +
      '<div class="jv-title"><h4>JOURNAL VOUCHER</h4><div>' + esc(first.kodejurnal || '') + '</div></div></div>' +
      '<div class="jv-meta"><div><span>JV Number</span><b>' + esc(jv) + '</b></div><div><span>JV Date</span><b>' + esc(iso || '') + '</b></div>' +
      '<div><span>Created By</span><b>' + esc(first.createby || '') + '</b></div></div>' +
      '<table class="jv-table"><thead><tr><th>Account</th><th>Description</th><th>Reference</th><th class="right">Debit</th><th class="right">Credit</th></tr></thead>' +
      '<tbody>' + rows + '</tbody><tfoot><tr><td colspan="3" class="right">TOTAL</td><td class="right">' + fmt(td) + '</td><td class="right">' + fmt(tc) + '</td></tr></tfoot></table>' +
      '<div class="jv-sign"><div>Prepared By</div><div>Approved By</div></div>' +
      '</div>';
  };
  ERP.openJvPreview = function (jv, iso) {
    var html = ERP.jvPreviewHtml(jv, iso);
    ERP._jvPreview = { jv: jv, date: iso, html: html };
    ERP.openModal('Preview as PDF', html,
      ERP.btn('btn-light', 'fa-print', 'Print / Save PDF', 'jv-preview-print') +
      ERP.btn('btn-primary', 'fa-pencil', 'Edit Journal', 'jv-preview-edit', 'data-jv="' + esc(jv) + '" data-date="' + esc(iso || '') + '"') +
      ERP.btn('btn-light', 'fa-plus', 'Add Journal Lines', 'jv-preview-add', 'data-jv="' + esc(jv) + '" data-date="' + esc(iso || '') + '"') +
      ERP.btn('btn-danger', 'fa-trash', 'Delete', 'jv-preview-delete', 'data-jv="' + esc(jv) + '" data-date="' + esc(iso || '') + '"') +
      ERP.btn('btn-light', 'fa-times', 'Close', 'modal-cancel'));
  };
  ERP.loadJvForm = function (jv, iso, addLine) {
    var lines = ERP.jvLines(jv, iso);
    if (!lines.length) { ERP.toast('Journal lines not found.', 'error'); return false; }
    var d = iso || ERP.wibDate(lines[0].tanggal);
    var form = {
      no: jv, date: d, group: lines[0].kodejurnal || '', remain: false,
      editOld: { nomor: jv, date: d },
      lines: lines.map(function (r) {
        return { account: r.kodeacc + ' | ' + r.namaacc, desc: r.uraian || '', reff: r.reff || '', debit: Number(r.debit) || 0, credit: Number(r.credit) || 0, proj: r.proj || '', budget: r.budget || '', dept: r.dept || '' };
      })
    };
    if (addLine) form.lines.push({ account: '', desc: '', reff: '', debit: '', credit: '', proj: '', budget: '', dept: '' });
    ERP.state.jurnalForm = form;
    ERP.closeModal();
    location.hash = '#/accounting/jurnal-form';
    if (ERP.current === 'jurnal-form') ERP.rerender();
    return true;
  };
  ERP.actions['jv-preview-print'] = function () {
    var pv = ERP._jvPreview;
    if (!pv) return;
    var w = window.open('', '_blank', 'width=900,height=700');
    if (!w) { ERP.toast('Popup diblokir browser. Izinkan popup untuk mencetak.', 'error'); return; }
    w.document.write('<!DOCTYPE html><html><head><title>' + esc(pv.jv) + '</title><style>' +
      'body{font-family:Arial,sans-serif;color:#33332e;margin:24px;font-size:12px}' +
      '.jv-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #e60023;padding-bottom:10px;margin-bottom:12px}' +
      '.jv-brand{color:#e60023;font-size:26px;font-weight:700;letter-spacing:-1px}.jv-company{font-size:12px;color:#62625b}' +
      '.jv-title{text-align:right}.jv-title h4{margin:0;font-size:16px;letter-spacing:.5px}.jv-title div{color:#62625b}' +
      '.jv-meta{display:flex;gap:28px;margin-bottom:12px}.jv-meta span{display:block;color:#62625b;font-size:10px;text-transform:uppercase}' +
      '.jv-table{width:100%;border-collapse:collapse}.jv-table th{background:#f6f6f3;text-align:left;padding:6px 8px;font-size:11px;border-bottom:1px solid #dadad3}' +
      '.jv-table td{padding:6px 8px;border-bottom:1px solid #e5e5e0}.right{text-align:right}' +
      '.jv-table tfoot td{font-weight:700;background:#f6f6f3;border-top:1px solid #dadad3}' +
      '.jv-sign{display:flex;gap:80px;margin-top:48px;text-align:center}.jv-sign div{flex:0 0 160px;border-top:1px solid #62625b;padding-top:6px;font-size:11px}' +
      '@page{size:A4;margin:14mm}</style></head><body>' + pv.html + '</body></html>');
    w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 350);
  };
  ERP.actions['jv-preview-edit'] = function (el) {
    ERP.loadJvForm(el.getAttribute('data-jv') || '', el.getAttribute('data-date') || '', false);
  };
  ERP.actions['jv-preview-add'] = function (el) {
    ERP.loadJvForm(el.getAttribute('data-jv') || '', el.getAttribute('data-date') || '', true);
  };
  ERP.actions['jv-preview-delete'] = function (el) {
    var jv = el.getAttribute('data-jv') || '', iso = el.getAttribute('data-date') || '';
    ERP.openModal('Delete Journal',
      '<p style="margin:0">Delete journal voucher <b>' + esc(jv) + '</b>' + (iso ? ' (' + esc(iso) + ')' : '') + '? Semua baris JV ini akan dihapus.</p>',
      ERP.btn('btn-light', '', 'Cancel', 'modal-cancel') + ERP.btn('btn-danger', 'fa-trash', 'Delete', 'jv-preview-delete-do', 'data-jv="' + esc(jv) + '" data-date="' + esc(iso) + '"'));
  };
  ERP.actions['jv-preview-delete-do'] = function (el) {
    var jv = el.getAttribute('data-jv') || '', iso = el.getAttribute('data-date') || '';
    var before = ERP.state.buku.length;
    ERP.state.buku = ERP.state.buku.filter(function (r) { return !(String(r.nomor) === jv && (!iso || ERP.wibDate(r.tanggal) === iso)); });
    ERP.state.book.selected = null; ERP.state.book.expanded = null; ERP.state.book.rowMenu = null; ERP.state.book.focusIdx = null;
    ERP.closeModal();
    ERP.toast((before - ERP.state.buku.length) + ' journal line(s) deleted.', 'success');
    ERP.rerender();
  };

  // ---------------- router ----------------
  ERP.route = function () {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var auth = sessionStorage.getItem('ekos.auth') === '1';
    ERP.state.loggedIn = auth;
    if (!auth && raw !== 'page/login') { location.hash = '#/page/login'; return; }
    if (auth && (raw === '' || raw === 'page/login')) { location.hash = '#/accounting/home'; return; }

    var app = document.getElementById('app');
    window.scrollTo(0, 0);
    if (raw === 'page/login') {
      ERP.current = 'login';
      app.innerHTML = loginPage();
      bindLogin();
      return;
    }
    if (raw === 'accounting' || raw === 'accounting/home') {
      ERP.current = 'home';
      app.innerHTML = homePage();
      return;
    }
    if (raw === 'accounting/settings-home') {
      ERP.current = 'settings-home';
      app.innerHTML = settingsHomePage();
      return;
    }
    var grpMatch = raw.match(/^accounting\/group\/(\d+)$/);
    if (grpMatch) {
      var grpIdx = parseInt(grpMatch[1], 10);
      if (grpIdx === 0) { location.hash = '#/accounting/bi'; return; }
      var grpDef = modulesList()[grpIdx];
      if (!grpDef) { location.hash = '#/accounting/home'; return; }
      ERP.current = 'group-' + grpIdx;
      app.innerHTML = shell(groupMenuBody(grpDef));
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
    location.hash = '#/accounting/home';
  };

  // ---------------- global actions ----------------
  ERP.actions['close'] = function () { location.hash = '#/accounting/home'; };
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
  ERP.actions['toggle-sidebar'] = function () {
    var sh = document.getElementById('app-shell');
    if (sh) sh.classList.toggle('sidebar-open');
  };
  ERP.actions['close-sidebar'] = function () {
    var sh = document.getElementById('app-shell');
    if (sh) sh.classList.remove('sidebar-open');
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
      if (ERP.state.book.rowMenu != null) { ERP.state.book.rowMenu = null; ERP.rerender(); }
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
