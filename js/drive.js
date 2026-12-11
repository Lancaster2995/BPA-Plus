/* ==========================================================================
   BPA-Plus — drive.js
   Integración con Google Drive 100% desde el navegador (sin backend propio).
   Usa Google Identity Services para el login y llama directamente a la API
   de Drive con el token obtenido. El token vive solo en memoria (se pierde
   al cerrar la pestaña) — no se guarda en ningún servidor.

   Requiere que el usuario configure su propio Client ID de OAuth (gratis,
   se crea en Google Cloud Console). Ver instrucciones en README.md.
   ========================================================================== */
(function (global) {
  'use strict';
  var D = global.BPAPLUS.domain, UI = global.BPAPLUS.ui;

  var GIS_SRC = 'https://accounts.google.com/gsi/client';
  var MAMMOTH_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.7.2/mammoth.browser.min.js';
  var XLSX_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  var JSZIP_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  var PDF_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs';
  /* Conector universal (MAPA.md, «Recepcion y envio universal de documentos»): el Client ID es el
     de Sentinel y el permiso solo `drive.file`. Así BPA Plus ve lo que creó Sentinel (la carpeta
     «BPA Plus» de cada cliente, sn=bpa) y lo suyo, nunca el resto del Drive. Lo subido a mano a
     Drive entra primero a Sentinel («Traer de Drive»). */
  var SCOPE = 'https://www.googleapis.com/auth/drive.file';

  var state = { token: null, tokenClient: null, expiresAt: 0, email: '' };
  /* El acceso se recuerda, como en Sentinel: el token vale la hora que dura aunque se recargue, y al
     vencer Google lo renueva para la misma cuenta (login_hint) sin elegirla de nuevo. */
  var CLAVE_ACCESO = 'bpa-plus-drive';
  try {
    var guardado = JSON.parse(localStorage.getItem(CLAVE_ACCESO)) || {};
    state.token = guardado.token || null; state.expiresAt = guardado.expiresAt || 0; state.email = guardado.email || '';
  } catch (e) {}
  function recordar() {
    try { localStorage.setItem(CLAVE_ACCESO, JSON.stringify({ token: state.token, expiresAt: state.expiresAt, email: state.email })); } catch (e) {}
  }

  /* Una promesa por script: si varios archivos lo piden a la vez, todos esperan a que termine de
     cargar (antes el segundo seguía sin esperar y su lectura fallaba en silencio). */
  var cargando = {};
  function loadScript(src) {
    if (!cargando[src]) cargando[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = function () { resolve(); }; s.onerror = function () { delete cargando[src]; reject(new Error('No se pudo cargar ' + src)); };
      document.head.appendChild(s);
    });
    return cargando[src];
  }

  /* El Client ID de Sentinel es público (va en la página) y es el mismo en todas las apps
     (DataBase, Cosing). */
  var CLIENT_ID = '161641607766-vv5th22dmp45t78tlo7e7drtmr85p85j.apps.googleusercontent.com';

  function isConnected() { return !!state.token && Date.now() < state.expiresAt; }

  /* El navegador solo deja abrir la ventana de Google justo después de un clic. Si el token
     venció a mitad de un flujo (p. ej. al volver del selector de archivos, que gasta el clic),
     se pide un clic propio en vez de dejar que la ventana se bloquee. Un solo pedido a la vez. */
  function ensureAuth() {
    if (isConnected()) return Promise.resolve(state.token);
    if (state.pending) return state.pending;
    state.pending = loadScript(GIS_SRC).then(function () {
      return new Promise(function (resolve, reject) {
        try {
          var popupTimer;
          var pedir = function () {
            popupTimer = setTimeout(function () {
              if (document.hasFocus()) reject(new Error('El navegador bloqueó la ventana de Google. Permite las ventanas emergentes y vuelve a intentarlo.'));
            }, 3000);
            client.requestAccessToken({ prompt: '' });
          };
          var client = google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID, scope: SCOPE, login_hint: state.email || undefined,
            callback: function (resp) {
              clearTimeout(popupTimer);
              if (resp.error) { reject(new Error(resp.error)); return; }
              state.token = resp.access_token;
              state.expiresAt = Date.now() + ((Number(resp.expires_in) || 3360) - 60) * 1000;
              recordar();
              if (!state.email) fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: 'Bearer ' + state.token } })
                .then(function (r) { return r.json(); })
                .then(function (a) { state.email = (a.user && a.user.emailAddress) || ''; recordar(); })
                .catch(function () {});
              resolve(state.token);
            },
            error_callback: function (error) {
              clearTimeout(popupTimer);
              reject(new Error(error && error.type === 'popup_failed_to_open'
                ? 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes y vuelve a intentarlo.'
                : 'No se completó la autorización de Google.'));
            }
          });
          var ua = navigator.userActivation;
          if (!ua || ua.isActive) { pedir(); return; }
          var ok = false;
          var m = UI.dialog({
            title: 'Google Drive',
            body: '<p class="dialog-note">La sesión de Google venció. Confirmá tu cuenta para continuar.</p>',
            footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" data-google>Continuar con Google</button>',
            onMount: function (root) { root.querySelector('[data-google]').onclick = function () { ok = true; m.close(); pedir(); }; },
            onClose: function () { if (!ok) reject(new Error('Conexión con Google Drive cancelada.')); }
          });
        } catch (e) { reject(e); }
      });
    }).finally(function () { state.pending = null; });
    return state.pending;
  }

  function api(path, params) {
    var url = 'https://www.googleapis.com/drive/v3/' + path + (params ? '?' + params : '');
    return ensureAuth().then(function (token) {
      return fetch(url, { headers: { Authorization: 'Bearer ' + token } }).then(function (r) {
        if (r.status === 401) { state.token = null; recordar(); }   // revocado: el próximo intento lo pide
        if (!r.ok) return r.text().then(function (t) { throw new Error('Drive API ' + r.status + ': ' + t.slice(0, 200)); });
        return r;
      });
    });
  }

  function searchFiles(query, pageSize, todos) {
    var q = "trashed = false and " + (todos ? "mimeType != '" + FOLDER_TYPE + "'" : "(mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' " +
      "or mimeType = 'application/msword' or mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or mimeType = 'application/pdf')") +
      (query ? " and name contains '" + query.replace(/'/g, "\\'") + "'" : '');
    var params = 'q=' + encodeURIComponent(q) + '&fields=' + encodeURIComponent('files(id,name,mimeType,webViewLink,modifiedTime)') +
      '&pageSize=' + (pageSize || 50) + '&orderBy=name';
    return api('files', params).then(function (r) { return r.json(); }).then(function (d) { return d.files || []; });
  }

  var LEAF_TYPES = /wordprocessingml|spreadsheetml|application\/(?:pdf|msword)/;
  var FOLDER_TYPE = 'application/vnd.google-apps.folder';

  function listChildren(folderId) {
    var q = "'" + folderId.replace(/'/g, "\\'") + "' in parents and trashed = false";
    var params = 'q=' + encodeURIComponent(q) + '&fields=' + encodeURIComponent('files(id,name,mimeType,webViewLink,modifiedTime)') +
      '&pageSize=200&orderBy=name';
    return api('files', params).then(function (r) { return r.json(); }).then(function (d) { return d.files || []; });
  }

  /* Recorre la carpeta y sus subcarpetas (hasta 5 niveles) y devuelve solo
     archivos hoja (doc/docx/xlsx/pdf) — las carpetas nunca se listan como si
     fueran documentos importables. */
  function filesInFolder(folderId, pageSize, _depth, _folderName) {
    _depth = _depth || 0;
    return listChildren(folderId).then(function (children) {
      var leaves = children.filter(function (c) { return c.mimeType !== FOLDER_TYPE && LEAF_TYPES.test(c.mimeType); })
        .map(function (c) { return Object.assign({}, c, { folderName: _folderName || '' }); });
      var subfolders = children.filter(function (c) { return c.mimeType === FOLDER_TYPE; });
      if (!subfolders.length || _depth >= 5) return leaves;
      return Promise.all(subfolders.map(function (f) { return filesInFolder(f.id, pageSize, _depth + 1, f.name); }))
        .then(function (nested) { return leaves.concat.apply(leaves, nested); });
    }).then(function (all) { return pageSize ? all.slice(0, pageSize) : all.slice(0, 300); });
  }

  /* Las carpetas «BPA Plus» que prepara Sentinel (sn=bpa), una por cliente: [{id, cliente}]. */
  function carpetasSentinel() {
    var q = "mimeType = '" + FOLDER_TYPE + "' and appProperties has { key='sn' and value='bpa' } and trashed = false";
    return api('files', 'q=' + encodeURIComponent(q) + '&fields=' + encodeURIComponent('files(id,parents)') + '&pageSize=200')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        return Promise.all((d.files || []).map(function (f) {
          var padre = (f.parents || [])[0];
          return (padre ? fileMeta(padre).then(function (p) { return p.name; }, function () { return ''; }) : Promise.resolve(''))
            .then(function (cliente) { return { id: f.id, cliente: cliente || 'Sin cliente' }; });
        }));
      })
      .then(function (l) { return l.sort(function (a, b) { return a.cliente.localeCompare(b.cliente); }); });
  }

  function fileMeta(fileId) {
    return api('files/' + fileId, 'fields=' + encodeURIComponent('id,name,mimeType,webViewLink')).then(function (r) { return r.json(); });
  }

  function downloadBinary(fileId) {
    return ensureAuth().then(function (token) {
      return fetch('https://www.googleapis.com/drive/v3/files/' + fileId + '?alt=media', { headers: { Authorization: 'Bearer ' + token } })
        .then(function (r) { if (!r.ok) throw new Error('No se pudo descargar el archivo'); return r.arrayBuffer(); });
    });
  }

  function extractIdFromUrl(s) {
    s = (s || '').trim();
    var m = s.match(/\/d\/([a-zA-Z0-9_-]{10,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/) || s.match(/^([a-zA-Z0-9_-]{20,})$/);
    return m ? m[1] : null;
  }

  /* ------------------------------ Lectura de contenido y extracción de datos ------------------------------ */
  /* Texto de partes de Word (encabezados, pies): un párrafo por línea. */
  function textoDeXml(xmls) {
    return xmls.join('').split(/<\/w:p>/).map(function (p) {
      return (p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map(function (t) { return t.replace(/<[^>]+>/g, ''); }).join('');
    }).filter(function (l) { return l.trim(); }).join('\n');
  }
  /* Código, revisión y vigencia de un POE suelen estar en el encabezado o el pie, que mammoth
     no lee: van primero, un párrafo por línea. */
  function textFromDocx(buf) {
    return Promise.all([loadScript(MAMMOTH_SRC), loadScript(JSZIP_SRC)]).then(function () {
      var cuerpo = mammoth.extractRawText({ arrayBuffer: buf.slice(0) }).then(function (r) { return r.value || ''; });
      var bordes = JSZip.loadAsync(buf.slice(0)).then(function (zip) {
        return Promise.all(zip.file(/^word\/(header|footer)\d*\.xml$/).map(function (f) { return f.async('string'); }));
      }).then(textoDeXml).catch(function () { return ''; });
      return Promise.all([bordes, cuerpo]).then(function (r) { return (r[0] ? r[0] + '\n' : '') + r[1]; });
    });
  }
  function rowsFromXlsx(buf) {
    return loadScript(XLSX_SRC).then(function () {
      var wb = XLSX.read(buf, { type: 'array' });
      var out = [];
      wb.SheetNames.forEach(function (name) {
        var sheet = wb.Sheets[name];
        var json = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false, dateNF: 'dd/mm/yyyy' });
        (sheet['!merges'] || []).forEach(function (merge) {
          var value = sheet[XLSX.utils.encode_cell(merge.s)];
          value = value ? value.v : '';
          for (var r = merge.s.r; r <= merge.e.r; r++) {
            json[r] = json[r] || [];
            for (var c = merge.s.c; c <= merge.e.c; c++) if (json[r][c] === '' || json[r][c] == null) json[r][c] = value;
          }
        });
        out = out.concat(json);
      });
      return out;
    });
  }
  /* pdf.js 4 ignora `disableWorker` y sin `workerSrc` rechaza todo PDF: la lectura salía
     vacía sin avisar. Ojo: el worker se queda con el buffer que recibe (queda vacío acá). */
  function pdfDoc(buf) {
    return import(PDF_SRC).then(function (pdfjs) {
      if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = PDF_SRC.replace('pdf.min.mjs', 'pdf.worker.min.mjs');
      return pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    });
  }
  function textFromPdf(buf) {
    return pdfDoc(buf).then(function (pdf) {
      var pages = [];
      for (var i = 1; i <= pdf.numPages; i++) pages.push(pdf.getPage(i).then(function (page) {
        return page.getTextContent().then(function (content) { return content.items.map(function (item) { return item.str; }).join(' '); });
      }));
      var fields = typeof pdf.getFieldObjects === 'function' ? pdf.getFieldObjects() : Promise.resolve(null);
      return Promise.all([Promise.all(pages), fields]).then(function (result) {
        var filled = Object.keys(result[1] || {}).some(function (key) {
          return (result[1][key] || []).some(function (field) { return String(field.value || '').trim(); });
        });
        return result[0].join('\n') + (filled ? '\n__BPA_FILLED__' : '');
      });
    });
  }

  /* Lee un formato en blanco para configurarlo: filas de tabla cuando el archivo
     las tiene (XLSX y DOCX) y texto plano siempre. El PDF sólo da texto, así que
     de él salen los campos pero no las columnas: se revisan a mano. */
  function leerFormato(file) {
    var firma = (file.type || mimeFromFile(file)) + ' ' + file.name;
    return file.arrayBuffer().then(function (buf) {
      if (/spreadsheetml|excel|\.xlsx$/i.test(firma)) {
        return rowsFromXlsx(buf).then(function (rows) {
          return { rows: rows, text: rows.map(function (r) { return (r || []).join(' '); }).join('\n') };
        });
      }
      if (/wordprocessingml|\.docx$/i.test(firma)) {
        return loadScript(MAMMOTH_SRC)
          .then(function () { return mammoth.convertToHtml({ arrayBuffer: buf }); })
          .then(function (r) {
            var doc = new DOMParser().parseFromString(r.value || '', 'text/html');
            var rows = Array.prototype.map.call(doc.querySelectorAll('tr'), function (tr) {
              return Array.prototype.map.call(tr.cells, function (td) { return (td.textContent || '').trim(); });
            });
            var lines = Array.prototype.map.call(doc.querySelectorAll('p'), function (p) { return (p.textContent || '').trim(); });
            return { rows: rows, text: lines.filter(Boolean).join('\n') };
          });
      }
      return textFromPdf(buf).then(function (t) { return { rows: [], text: t.replace('__BPA_FILLED__', '') }; });
    });
  }

  function mimeFromFile(file) {
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    return file.type || (ext === 'pdf' ? 'application/pdf' : ext === 'docx'
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : ext === 'doc'
      ? 'application/msword' : ext === 'xlsx'
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : '');
  }
  function localFiles(fileList, todos) {
    return Array.prototype.map.call(fileList || [], function (file) {
      var path = file.webkitRelativePath || file.name, parts = path.split('/'); parts.pop();
      return { id: 'local:' + path, name: file.name, mimeType: mimeFromFile(file) || file.type, folderName: parts.join(' / '), localFile: file, modifiedTime: new Date(file.lastModified || Date.now()).toISOString() };
    }).filter(function (file) { return todos || LEAF_TYPES.test(file.mimeType); }).slice(0, 300);
  }
  function binary(file) { return file.localFile ? file.localFile.arrayBuffer() : downloadBinary(file.id); }

  var MESES_IDX = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, set: 9, sep: 9, oct: 10, nov: 11, dic: 12 };
  function parseFechaTextoJs(s) {
    if (!s) return null;
    s = String(s).trim();
    var m = s.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
    if (m) return m[1] + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[3]).padStart(2, '0');
    m = s.match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/);
    if (m) {
      var d = +m[1], mo = +m[2], y = +m[3]; if (y < 100) y += 2000;
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    }
    m = s.toLowerCase().match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/);
    if (m && MESES_IDX[m[2].slice(0, 3)]) return m[3] + '-' + String(MESES_IDX[m[2].slice(0, 3)]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
    m = D.normTxt(s).match(/(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|set|sep|oct|nov|dic)[a-z]*\s+(20\d{2})/);
    if (m) return m[3] + '-' + String(MESES_IDX[m[2]]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
    return null;
  }

  /* kindHint: qué es el cronograma cuando ni el nombre ni el contenido lo dicen.
     Lo manda la vista desde la que se importa (Autoinspecciones → 'inspecciones'). */
  function analizarFilasCronogramaJs(rows, file, kindHint) {
    var allText = rows.slice(0, 20).map(function (row) { return (row || []).join(' '); }).join(' ');
    var year = +(String(file.name || '').match(/\b(20\d{2})\b/) || allText.match(/\b(20\d{2})\b/) || [])[1] || new Date().getFullYear();
    var headers = [], months = {}, kind = /auto\s*inspe/i.test(file.name || '') ? 'inspecciones' : (kindHint || 'capacitaciones');
    var result = { capacitaciones: [], inspecciones: [] };
    var source = { driveFileId: file.id, driveUrl: file.webViewLink || ('https://drive.google.com/file/d/' + file.id + '/view') };

    function cell(row, re) {
      for (var i = 0; i < headers.length; i++) if (re.test(D.normTxt(headers[i] || ''))) return row[i];
      return '';
    }
    /* Todas las fechas de la fila: una explícita, o una por cada mes marcado (X, ✓ o el día). */
    function datesFor(row) {
      var explicit = parseFechaTexto(cell(row, /\bfecha\b/));
      if (explicit) return [explicit];
      var out = [];
      for (var i = 0; i < row.length; i++) {
        var parsed = parseFechaTexto(row[i]);
        if (parsed) return [parsed];
        if (!months[i] || row[i] == null || String(row[i]).trim() === '') continue;
        var day = /^\d{1,2}$/.test(String(row[i]).trim()) ? +row[i] : 1;
        if (day < 1 || day > 31) day = 1;
        out.push(year + '-' + String(months[i]).padStart(2, '0') + '-' + String(day).padStart(2, '0'));
      }
      return out;
    }
    rows.forEach(function (row) {
      row = row || [];
      var line = D.normTxt(row.join(' '));
      if (/auto\s*inspeccion/.test(line)) kind = 'inspecciones';
      else if (/cronograma.*capacit|capacitacion/.test(line) && !/auto\s*inspeccion/.test(line)) kind = 'capacitaciones';
      var mesesFila = 0;
      row.forEach(function (value, i) {
        var n = D.normTxt(value || '');
        if (MESES_IDX[n.slice(0, 3)] && n.length <= 10) { months[i] = MESES_IDX[n.slice(0, 3)]; mesesFila++; }
      });
      /* Encabezado: nombra columnas y no trae fechas. Una fila de datos que dice «personal»
         o «capacitación» en el tema ya no pisa los encabezados. */
      var fechas = headers.length && !mesesFila ? datesFor(row) : [];
      var isHeader = mesesFila >= 3 || (!fechas.length && /\b(tema|curso|area|frecuencia|periodicidad|fecha|actividad|capacitacion|responsable|dirigido|personal|sector|proceso)\b/.test(line));
      if (isHeader) {
        row.forEach(function (value, i) { if (String(value || '').trim()) headers[i] = value; });
        return;
      }
      if (!headers.length || !fechas.length) return;
      fechas.forEach(function (fecha) {
        if (kind === 'inspecciones') {
          var area = String(cell(row, /\b(area|sector|proceso|unidad|zona)\b/) || '').trim();
          if (!area) area = String(row.filter(function (v) { return String(v || '').trim().length > 2; })[0] || '').trim();
          if (area) result.inspecciones.push(Object.assign({ area: area, prog: fecha }, source));
        } else {
          var tema = String(cell(row, /\b(tema|curso|actividad|capacitacion|nombre)\b/) || '').trim();
          var capArea = String(cell(row, /\b(area|dirigido|personal|publico|unidad)\b/) || 'Almacén').trim();
          var frec = String(cell(row, /\b(frecuencia|periodicidad)\b/) || 'Anual').trim();
          if (tema) result.capacitaciones.push(Object.assign({ tema: tema, area: capArea || 'Almacén', frec: frec || 'Anual', fecha: fecha }, source));
        }
      });
    });
    return result;
  }

  /* El cronograma llega en cualquier forma: Excel/ODS/CSV, Word, PDF, texto, una foto o una
     hoja de Google. Con conexión lo lee Claude (worker /leerCronograma), que entiende tablas
     por mes, listas y escaneos; sin conexión, o si falla, queda el lector local por columnas.
     Lo que salga se revisa igual en reviewCronograma antes de guardar. */
  var CRON_IMAGEN_MAX = 5 * 1024 * 1024;
  function bytesB64(buf) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result).split(',')[1] || ''); };
      fr.onerror = reject;
      fr.readAsDataURL(new Blob([buf]));
    });
  }
  function binarioCronograma(file) {
    if (file.localFile || !/google-apps\.(spreadsheet|document)/.test(file.mimeType || '')) return binary(file);
    var hoja = /spreadsheet/.test(file.mimeType);
    var mime = hoja ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    return ensureAuth().then(function (token) {
      return fetch('https://www.googleapis.com/drive/v3/files/' + file.id + '/export?mimeType=' + encodeURIComponent(mime), { headers: { Authorization: 'Bearer ' + token } })
        .then(function (r) { if (!r.ok) throw new Error('No se pudo exportar el archivo de Google'); return r.arrayBuffer(); });
    });
  }
  /* Devuelve { rows, texto, pdf?, imagen? }: rows para el lector local, el resto para Claude. */
  function leerArchivoCronograma(file) {
    var firma = (file.mimeType || '') + ' ' + (file.name || '');
    if (/msword|\.doc$/i.test(firma)) return Promise.reject(new Error('Los .doc antiguos no se pueden leer: guárdalo como DOCX o PDF.'));
    return binarioCronograma(file).then(function (buf) {
      var esHoja = /spreadsheet|excel|csv|opendocument\.spreadsheet|\.(xlsx?|xlsm|ods|csv)$/i.test(firma);
      if (esHoja || /google-apps\.spreadsheet/.test(firma)) return rowsFromXlsx(buf).then(function (rows) {
        return { rows: rows, texto: rows.map(function (r) { return (r || []).join(' | '); }).filter(function (l) { return l.replace(/[\s|]/g, ''); }).join('\n') };
      });
      if (/wordprocessingml|google-apps\.document|\.docx$/i.test(firma)) return leerFormato({ name: 'x.docx', type: '', arrayBuffer: function () { return Promise.resolve(buf); } })
        .then(function (r) { return { rows: r.rows, texto: r.rows.map(function (c) { return c.join(' | '); }).join('\n') + '\n' + r.text }; });
      if (/pdf/i.test(firma)) {
        var copia = buf.slice(0);
        return Promise.all([textFromPdf(buf).catch(function () { return ''; }), buf.byteLength <= PDF_EVAL_MAX_BYTES ? bytesB64(copia) : '']).then(function (r) {
          var t = r[0].replace('__BPA_FILLED__', '');
          return { rows: filasDeTexto(t), texto: r[1] ? '' : t, pdf: r[1] };
        });
      }
      var tipoImg = (firma.match(/image\/(jpeg|png|gif|webp)/) || [])[0] || ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' })[(file.name.split('.').pop() || '').toLowerCase()];
      if (tipoImg) {
        if (buf.byteLength > CRON_IMAGEN_MAX) throw new Error('La imagen pesa más de 5 MB: recórtala o bájale la resolución.');
        return bytesB64(buf).then(function (b64) { return { rows: [], texto: '', imagen: { tipo: tipoImg, data: b64 } }; });
      }
      var t = new TextDecoder().decode(buf);
      if (/[\u0000-\u0008]/.test(t.slice(0, 2000))) throw new Error('No reconozco este tipo de archivo. Usa Excel, Word, PDF, texto o una foto.');
      return { rows: filasDeTexto(t), texto: t };
    });
  }
  function filasDeTexto(t) {
    return String(t || '').split(/\r?\n/).map(function (l) { return l.split(/\t|\s{2,}|\s*[|;]\s*/); });
  }
  function cronogramaConClaude(leido, file, kindHint) {
    var cloud = global.BPAPLUS.cloud;
    if (!navigator.onLine || !cloud || !global.BPAPLUS_CONFIG || !global.BPAPLUS_CONFIG.workerUrl) return Promise.reject(new Error('sin conexión'));
    return cloud.callFn('leerCronograma', {
      nombre: file.name, tipo: kindHint || '', hoy: D.isoHoy(),
      texto: leido.texto ? String(leido.texto).slice(0, 60000) : '', pdf: leido.pdf || '', imagen: leido.imagen || null
    });
  }
  function analizarCronograma(file, kindHint) {
    var source = { driveFileId: file.id, driveUrl: file.webViewLink || ('https://drive.google.com/file/d/' + file.id + '/view') };
    function conFuente(d, via, aviso) {
      return {
        capacitaciones: (d.capacitaciones || []).map(function (c) { return Object.assign({}, c, source); }),
        inspecciones: (d.inspecciones || []).map(function (i) { return Object.assign({}, i, source); }),
        via: via, aviso: aviso || ''
      };
    }
    return leerArchivoCronograma(file).then(function (leido) {
      function local(motivo) {
        var d = analizarFilasCronograma(leido.rows || [], file, kindHint);
        var vacio = !d.capacitaciones.length && !d.inspecciones.length, sinRed = motivo === 'sin conexión';
        /* Nunca lanza: con varios archivos, uno ilegible no debe tumbar a los demás. */
        return conFuente(d, 'local', vacio
          ? '«' + file.name + '» no se pudo leer ' + (sinRed ? 'sin conexión; con internet lo lee Claude.' : '(' + motivo + ').')
          : sinRed ? 'Sin conexión: se leyó por columnas. Revisa que no falte nada.'
          : 'Claude no respondió (' + motivo + '); se leyó por columnas.');
      }
      return cronogramaConClaude(leido, file, kindHint)
        .then(function (d) { return conFuente(d, 'claude'); })
        .catch(function (e) { return local(e && e.message || String(e)); });
    }, function (e) { return conFuente({}, 'local', '«' + file.name + '»: ' + (e && e.message || e)); });
  }

  /* Sinónimos de cada tipo. El orden importa: «Formato de registro» es un Registro. */
  var TIPO_SINONIMOS = [
    ['POE', /\b(poe|pnt|pno|sop|procedimientos?)\b/],
    ['Registro', /\bregistros?\b/],
    ['Formato', /\b(formatos?|for|fmt|planillas?|fichas?|formularios?)\b/],
    ['Instructivo', /\b(instructivos?|ins|instruccion(es)?|guias?)\b/],
    ['Manual', /\bmanual(es)?\b/],
    ['Política', /\bpoliticas?\b/],
    ['Programa', /\bprogramas?\b/],
    ['Plan', /\bplan(es)?\b/],
    ['Protocolo', /\bprotocolos?\b/]
  ];
  /* «Manuales» → «Manual», «POEs» → «POE»: el tipo es el criterio en singular. */
  function singular(c) { return /[lnrd]es$/i.test(c) ? c.slice(0, -2) : /s$/i.test(c) ? c.slice(0, -1) : c; }
  function palabra(n, w) { w = D.normTxt(w).replace(/[^a-z0-9]+/g, ' ').trim(); return !!w && (' ' + n + ' ').indexOf(' ' + w + ' ') >= 0; }
  /* Primero los sinónimos de la app; después lo que solo nombra la droguería (un criterio
     «Kardex», la sigla PG = «Programa»). */
  function tipoFromNameJs(name, siglas, criterios) {
    var n = D.normTxt(name).replace(/[^a-z0-9]+/g, ' ');
    for (var i = 0; i < TIPO_SINONIMOS.length; i++) if (TIPO_SINONIMOS[i][1].test(n)) return TIPO_SINONIMOS[i][0];
    return (criterios || []).filter(function (c) { return palabra(n, c) || palabra(n, singular(c)); }).map(singular)[0] ||
      Object.keys(siglas || {}).map(function (sg) { return siglas[sg].k === 'tipo' && palabra(n, siglas[sg].s) ? siglas[sg].s : ''; }).filter(Boolean)[0] ||
      'Otro';
  }
  /* Área nombrada en el nombre o la carpeta, por su sigla o su significado («alm», «Calidad»). */
  function areaFromNameJs(name, siglas) {
    var n = D.normTxt(name).replace(/[^a-z0-9]+/g, ' ');
    return Object.keys(siglas).map(function (sg) {
      return siglas[sg].k === 'area' && (palabra(n, sg) || palabra(n, siglas[sg].s)) ? siglas[sg].s : '';
    }).filter(Boolean)[0] || '';
  }
  /* Bordes sin \b: el _ es carácter de palabra y standardName pega el código con _ al resto. */
  /* «POE ALM N°001»: el N° entre la sigla y el número es parte del código, no lo corta. */
  var CODIGO_CONOCIDO = /(?<![A-Za-z0-9])(POE|REGISTRO|FORMATO|FOR|MANUAL|INSTRUCTIVO|INS)(?:[\s._-]+([A-Z]{2,8}))?[\s._-]+(?:N\s*[°º.]?\s*)?0*(\d{1,4})(?![A-Za-z0-9])/i;
  /* Cualquier otra sigla, en mayúsculas y unida con - o _: «Manual de usuario 2019»,
     «COVID-19» o «DS-014-2011» no pasan por códigos. Una sola letra vale si le sigue otra
     sigla, como en isStandardCode: «F-ALM-002» es F-ALM-002, no ALM-002. */
  var CODIGO_LIBRE = /(?<![A-Za-z0-9])((?:[A-Z]{2,12}|[A-Z](?=[-_][A-Z]{2}))((?:[-_][A-Z]{2,12}){0,3}))[-_](\d{1,4})(?![A-Za-z0-9]|-\d)/g;
  function codigoFromNameJs(name) {
    var s = String(name || ''), k = s.match(CODIGO_CONOCIDO);
    var libre = Array.from(s.matchAll(CODIGO_LIBRE)).filter(function (m) {
      return m[2] || /^0\d{2,3}$|^\d{3}$/.test(m[3]);   // sin área, el número tiene que parecer de código
    })[0];
    /* El que empieza antes gana: en «ALM-POE-001» el código es todo, no «POE-001». */
    if (libre && (!k || libre.index <= k.index)) return normalizeCode(libre[1] + '-' + libre[3].replace(/^0+(?=\d)/, ''));
    if (!k) return '';
    return k[1].toUpperCase() + (k[2] ? '-' + k[2].toUpperCase() : '') + '-' + k[3].padStart(3, '0');
  }
  /* El nombre de un archivo se lee con más soltura que su texto: «poe 12 recepcion» o «pg alm 02»
     son códigos si las siglas son conocidas (de la app o de la droguería) y el número parece de
     código (hasta 3 cifras, o con ceros: no un año). En el texto no: «el formato 3» es prosa. */
  function codigoFlexibleJs(name, siglas) {
    var w = D.normTxt(String(name || '').replace(/\.[^.]+$/, '')).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
    for (var i = 0; i < w.length; i++) {
      var partes = [], j = i;
      while (j < w.length && partes.length < 4 && siglas[w[j]]) partes.push(w[j++]);
      /* «pg alm 02» sin PG definida: la sigla desconocida es parte del código; tomar «ALM-002»
         sería inventarlo. */
      var antes = w[i - 1] || '';
      if (partes.length && /^[A-Z]{2,4}$/.test(antes) && !/^(DE|DEL|LA|EL|EN|LOS|LAS|CON|SIN|POR|PARA)$/.test(antes)) continue;
      if (partes.length && /^(N|NO|NRO)$/.test(w[j] || '') && /^\d/.test(w[j + 1] || '')) j++;   // «SGC N° 001»
      if (partes.length && /^(0\d{1,3}|\d{1,3})$/.test(w[j] || '')) {
        var c = normalizeCode(partes.join('-') + '-' + w[j]);
        if (isStandardCode(c)) return c;
      }
    }
    return '';
  }
  function normalizeCodeJs(value) {
    var parts = String(value || '').toUpperCase().trim().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').split('-');
    if (parts.length && /^\d+$/.test(parts[parts.length - 1])) parts[parts.length - 1] = parts[parts.length - 1].padStart(3, '0');
    return parts.join('-');
  }
  /* Siglas y número. Qué siglas valen no lo decide la app: lo dice la droguería.
     Una sola letra vale solo si le sigue otra sigla (F-ALM-002), no sola (A-001). */
  function isStandardCodeJs(value) {
    return /^([A-Z]{2,12}|[A-Z](?=-[A-Z]))(-[A-Z]{1,12}){0,4}-\d{3,4}$/.test(normalizeCode(value));
  }

  /* ---------------- Siglas de los códigos ----------------
     La primera sigla de tipo dice qué es el documento y la primera de área dónde se usa.
     La app trae las de siempre; cada droguería suma las suyas (dg.siglas) cuando el
     escaneo encuentra una que no conoce, en vez de recodificar el documento con una que
     no le corresponde. */
  var SIGLAS_BASE = {
    POE: { s: 'POE', k: 'tipo' }, F: { s: 'Formato', k: 'tipo' }, FOR: { s: 'Formato', k: 'tipo' }, FORMATO: { s: 'Formato', k: 'tipo' },
    REG: { s: 'Registro', k: 'tipo' }, REGISTRO: { s: 'Registro', k: 'tipo' },
    INS: { s: 'Instructivo', k: 'tipo' }, INSTRUCTIVO: { s: 'Instructivo', k: 'tipo' },
    MAN: { s: 'Manual', k: 'tipo' }, MANUAL: { s: 'Manual', k: 'tipo' }, POL: { s: 'Política', k: 'tipo' },
    ALM: { s: 'Almacén', k: 'area' }, CAL: { s: 'Calidad', k: 'area' }
  };
  function dgActual() { var st = global.BPAPLUS.store; return st && st.dg ? st.dg() : null; }
  function siglasDe(dg) {
    if (dg === undefined) dg = dgActual();
    return Object.assign({}, SIGLAS_BASE, dg && dg.siglas);
  }
  function leerCodigoJs(codigo, siglas) {
    siglas = siglas || siglasDe();
    var out = { tipo: '', area: '', nuevas: [] };
    if (!isStandardCode(codigo)) return out;
    normalizeCode(codigo).split('-').forEach(function (sg) {
      if (/^\d+$/.test(sg)) return;
      var def = siglas[sg];
      if (!def) out.nuevas.push({ sigla: sg });
      else if (!out[def.k]) out[def.k] = def.s;
    });
    /* Qué nombra una desconocida se adivina: la primera es el tipo, salvo que otra ya lo diga. */
    out.nuevas.forEach(function (n, j) { n.k = j === 0 && !out.tipo ? 'tipo' : 'area'; });
    return out;
  }
  function aplicarSiglas(d, siglas) {
    var c = leerCodigo(d.codigo, siglas);
    if (c.tipo) d.tipo = c.tipo;
    if (c.area) d.area = c.area;
    d.role = d.tipo === 'Formato' ? (d._lleno ? 'registro' : 'plantilla') : 'controlado';
    d._nuevas = c.nuevas;
    return d;
  }
  /* «PG: Programa · ALM: Almacén»: qué dice un código sin tener que saberlo de memoria. */
  function significado(codigo, siglas) {
    siglas = siglas || siglasDe();
    return normalizeCode(codigo).split('-').filter(function (sg) { return siglas[sg] && D.normTxt(siglas[sg].s) !== D.normTxt(sg); })
      .map(function (sg) { return sg + ': ' + siglas[sg].s; }).join(' · ');
  }
  /* Opciones de un <select>: las fijas, las que definió la droguería y la actual, con la
     última fija («Otro») al final. Un select sin el valor guardado lo pisa al guardar. */
  function opciones(base, k, actual, dg) {
    var s = siglasDe(dg), out = base.slice(0, -1);
    Object.keys(s).map(function (sg) { return s[sg].k === k ? s[sg].s : ''; }).concat(actual, base.slice(-1))
      .forEach(function (x) { if (x && out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  function safePart(value) { return D.normTxt(value || '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'documento'; }
  function standardNameJs(doc, file, role, version) {
    var ext = (file.name.split('.').pop() || 'pdf').toLowerCase();
    var code = normalizeCode(doc.codigo), date = (doc.fecha || D.isoHoy()).replace(/-/g, '');
    if (role === 'registro') return code + '_' + date + '_' + Date.now() + '.' + ext;
    return code + '_' + safePart(doc.nombre) + '_V' + String(version || doc.version || 1).padStart(2, '0') + '.' + ext;
  }
  /* Versión escrita en el nombre: «REVISION 07», «REV 3», «REG-002-05» o «_V05» (standardName). */
  function versionFromNameJs(name) {
    var s = String(name || ''), m = s.match(/(?:^|[^A-Za-z])(?:REVI[SC]I[OÓ]N|VERSI[OÓ]N|REV\.?)\s*N?[°º]?\s*0*(\d{1,3})(?!\d)/i) ||
      s.match(/(?<![A-Za-z0-9])[A-Z]{2,12}(?:[-_][A-Z]{2,12}){0,3}[-_]\d{3}[-.](\d{1,2})(?!\d)/) ||
      s.match(/_V(\d{1,3})(?=\.[a-z0-9]+$|$)/i);
    return m ? parseInt(m[1], 10) || 0 : 0;
  }
  /* Versión pegada al propio código en el texto, como en el pie de los REG: «…05-06-2028REG-030-04». */
  function versionEnTextoJs(text, codigo) {
    if (!codigo) return 0;
    var partes = String(codigo).split(/[-_ ]+/).map(function (p) { return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    var re = new RegExp(partes.join('[-_ ]?') + '[-.](\\d{1,2})(?!\\d)', 'i');
    var m = String(text || '').match(re);
    return m ? parseInt(m[1], 10) || 0 : 0;
  }
  /* Fin de la vigencia: «Periodo de vigencia: 05-06-2026 – 05-06-2028» vence el 05-06-2028.
     Es la próxima revisión; la fecha de inicio daría el documento por vencido. */
  function finVigenciaJs(text) {
    var m = String(text || '').match(/(?:Fecha|Periodo|Período) de vigencia\s*:?\s*([\s\S]{0,60})/i);
    var fechas = m ? (m[1].match(/\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}|20\d{2}-\d{1,2}-\d{1,2}/g) || []).slice(0, 2) : [];
    return fechas.length ? parseFechaTexto(fechas[fechas.length - 1]) : null;
  }
  function nombreFromFile(name, codigo) {
    var base = name.replace(/\.[^.]+$/, '');
    if (codigo) {
      var head = codigo.split('-').map(function (part) { return /^\d+$/.test(part) ? part.replace(/^0+/, '') : part; }).join('\\W*(?:N\\W*)?0*');
      base = base.replace(new RegExp('^' + head, 'i'), '').trim();
    }
    /* La versión que sigue al código no es parte del nombre: «REVISION 07 …», «-05 …» (REG-002-05). */
    base = base.replace(/^[\s._-]*(?:REVI[SC]I[OÓ]N|VERSI[OÓ]N|REV\.?)\s*N?[°º]?\s*\d{1,3}(?!\d)/i, '').replace(/^[-.]\d{1,2}(?!\d)/, '');
    base = base.replace(/^[\s._-]+/, '').replace(/(?:\s*\(\d+\)|\s+-\s+copia)+$/i, '');   // «… (1)», «… - copia»
    return base.charAt(0).toUpperCase() + base.slice(1);
  }

  /* ---------------- Reconocimiento asistido por el modelo local del navegador ----------------
     Prompt API (Gemini Nano, Chrome 138+): corre en el dispositivo, sin clave, sin
     servidor y sin que el texto del documento salga de la máquina. Solo se usa cuando
     el modelo ya está descargado y cuando el regex se quedó corto; si no está, el
     reconocimiento se queda con lo que sacó el regex y nadie se entera. */
  var AI_SCHEMA = {
    type: 'object',
    properties: {
      codigo: { type: 'string' }, nombre: { type: 'string' },
      tipo: { type: 'string', enum: ['POE', 'Formato', 'Registro', 'Instructivo', 'Manual', 'Otro'] },
      area: { type: 'string' }, version: { type: 'integer' }
    },
    required: ['codigo', 'nombre', 'tipo', 'area', 'version']
  };
  var AI_SYSTEM = 'Sos un asistente documental de Buenas Prácticas de Almacenamiento (Perú). ' +
    'Del texto de un documento devolvés su código tal como está escrito (siglas y número separados por guiones; ' +
    'cadena vacía si no aparece), su título, su tipo, el área responsable y el número de versión. ' +
    'Nunca inventes un código que no esté en el texto.';

  var aiSession = null, aiQueue = Promise.resolve();
  function aiEngine() { return global.LanguageModel || (global.ai && global.ai.languageModel) || null; }
  function aiReady() {
    var LM = aiEngine();
    if (!LM || typeof LM.availability !== 'function') return Promise.resolve(null);
    return Promise.resolve(LM.availability()).then(function (state) {
      /* 'downloadable' se ignora a propósito: bajar el modelo son cientos de MB y eso
         no se dispara por escanear una carpeta. */
      if (state !== 'available') return null;
      if (!aiSession) aiSession = LM.create({ initialPrompts: [{ role: 'system', content: AI_SYSTEM }] });
      return aiSession;
    }).catch(function () { return null; });
  }
  /* ponytail: cola serial — una sesión no acepta dos prompts a la vez, y un lote son
     decenas de archivos. Si algún día son miles, varias sesiones en paralelo. */
  function aiAsk(prompt) {
    var run = aiQueue.then(function () {
      return aiReady().then(function (session) {
        if (!session) return null;
        return session.prompt(prompt, { responseConstraint: AI_SCHEMA, omitResponseConstraintInput: true })
          .then(function (out) { return JSON.parse(out); });
      });
    }).catch(function () { return null; });
    aiQueue = run.catch(function () {});
    return run;
  }
  function aiComplete(base, text) {
    if (!text) return Promise.resolve(base);
    var prompt = 'Archivo: ' + (base._fileName || '') + '\nCarpeta: ' + (base._folderName || '') +
      '\n\n' + String(text).slice(0, 3000);
    return aiAsk(prompt).then(function (out) {
      if (!out) return base;
      /* El modelo copia ejemplos: un código que no está escrito en el documento no se toma. */
      var enTexto = normCodigo(text).indexOf(normCodigo(out.codigo)) >= 0;
      if (!base.codigo && out.codigo && isStandardCode(out.codigo) && enTexto) { base.codigo = normalizeCode(out.codigo); base._origen = 'ia'; }
      if (out.nombre && (!base.nombre || base._origen === 'ia')) base.nombre = String(out.nombre).slice(0, 120);
      if (base.tipo === 'Otro' && out.tipo) base.tipo = out.tipo;
      if (out.area && base.area === 'Almacén') base.area = String(out.area).trim().slice(0, 60);
      if (out.version > 0 && base.version === 1) base.version = out.version;
      base._ia = true;
      return base;
    });
  }

  /* Analiza un archivo de Drive y devuelve los campos sugeridos para un documento */
  /* opts.sinIA: Claude va a clasificar el lote, el modelo local del navegador no hace falta. */
  function analizarArchivo(file, siglas, opts) {
    siglas = siglas || siglasDe();
    opts = opts || {};
    var dg = dgActual(), criterios = (dg && dg.criterios) || D.CRITERIOS_DEFAULT;
    var isDocx = /wordprocessingml/.test(file.mimeType);
    var isXlsx = /spreadsheetml/.test(file.mimeType);
    var isPdf = /application\/pdf/.test(file.mimeType);
    var codigo = codigoFromName(file.name) || codigoFlexible(file.name, siglas);
    /* La carpeta es pista de tipo y de área, nunca de código: varios archivos comparten carpeta. */
    var carpetas = String(file.folderName || '').split(' / ').reverse();
    function tipoDe(texto) {
      var t = tipoFromName(file.name, siglas, criterios);
      for (var i = 0; t === 'Otro' && i < carpetas.length; i++) t = tipoFromName(carpetas[i], siglas, criterios);
      return t === 'Otro' && texto ? tipoFromName(texto.slice(0, 1500), siglas, criterios) : t;
    }
    var base = {
      driveFileId: file.localFile ? undefined : file.id, driveUrl: file.localFile ? undefined : (file.webViewLink || ('https://drive.google.com/file/d/' + file.id + '/view')),
      sourceId: file.id,
      codigo: codigo, nombre: nombreFromFile(file.name, codigo), tipo: tipoDe(''),
      version: versionFromName(file.name) || 1, rev: '', area: areaFromName(file.name, siglas) || areaFromName(String(file.folderName || ''), siglas) || 'Almacén',
      modifiedTime: file.modifiedTime || '', _file: file.localFile || null,
      _fileName: file.name, _folderName: file.folderName || '', _origen: codigo ? 'nombre' : '', _via: 'reglas'
    };
    if (!isDocx && !isXlsx && !isPdf) return Promise.resolve(aplicarSiglas(base, siglas));
    var reader = binary(file).then(function (buf) {
      if (!base._file) base._file = new File([buf], file.name, { type: file.mimeType });
      if (isDocx) return textFromDocx(buf);
      if (isPdf) return textFromPdf(buf);
      return rowsFromXlsx(buf).then(function (rows) { return rows.map(function (r) { return r.join(' | '); }).join('\n'); });
    });
    return reader.then(function (text) {
      var revF = text.match(/Fecha de revisi[oó]n\s*:?\s*([^\n|]+)/i);
      var verM = text.match(/(?<!de\s)(?<!de)\bRevisi[oó]n\s*N?\.?°?\s*:?\s*0*([0-9]{1,3})\b(?!\s*[./]\s*\d)/i) ||
        text.match(/(?<!de\s)(?<!de)\bVersi[oó]n\s*:?\s*0*([0-9]{1,3})\b(?!\s*[./]\s*\d)/i);
      /* «Fecha de revisión» suele ser la de la última revisión: sirve de próxima solo si es futura. */
      var revPasada = parseFechaTexto(revF && revF[1]);
      var revDate = finVigencia(text) || (revPasada && revPasada > D.isoHoy() ? revPasada : null);
      if (!base.codigo) {
        base.codigo = codigoFromName(text);
        if (base.codigo) { base.nombre = nombreFromFile(file.name, base.codigo); base._origen = 'texto'; }
      }
      base.tipo = tipoDe(text);
      base._texto = text.replace(/__BPA_FILLED__/g, '').replace(/\s+/g, ' ').trim().slice(0, 1200);
      base._lleno = /__BPA_FILLED__/.test(text);
      var area = text.match(/(?:Área|Proceso|Unidad)\s*:[ \t]*([^\n|]{3,60})/i);   // con «:»: «Unidades» no es un área
      if (revDate) base.rev = revDate;
      if (area) base.area = area[1].trim();
      if (verM) { var vNum = parseInt(verM[1], 10); base.version = isNaN(vNum) ? 1 : vNum; }
      else if (base.version === 1 && !versionFromName(file.name)) base.version = versionEnTexto(text, base.codigo) || 1;
      /* El regex resuelve la mayoría; el modelo local solo entra donde falló. */
      if (opts.sinIA || (isStandardCode(base.codigo) && aplicarSiglas(base, siglas).tipo !== 'Otro')) return base;
      return aiComplete(base, text);
    }).catch(function () { return base; }).then(function (d) { return aplicarSiglas(d, siglas); });
  }

  /* ---------------- Clasificación con el plan de Claude ----------------
     El runner de esta PC (runner/diapositivas.mjs) lanza `claude` con la suscripción de Claude
     Code: el navegador no puede usarla solo, y la API cobra por token. Sin runner, sin internet
     o si falla, queda lo que sacaron las reglas de arriba. */
  var TANDA = 15;
  function runnerUrl() { return (global.BPAPLUS_CONFIG || {}).runnerUrl || ''; }
  function claudeDisponible() {
    var url = runnerUrl();
    if (!url || (global.navigator && global.navigator.onLine === false)) return Promise.resolve(false);
    return Promise.resolve().then(function () { return fetch(url + '/salud', { signal: AbortSignal.timeout(1500) }); })
      .then(function (r) { return r.ok; }, function () { return false; });
  }
  /* Lo de Claude se toma con las mismas guardas que lo del modelo local: un código que no está
     escrito en el nombre, la carpeta o el texto no se toma. */
  function tomarDeClaude(d, o, siglas, criterios) {
    var cod = String(o.codigo || '').trim();
    if (cod && isStandardCode(cod) && normCodigo(d._fileName + ' ' + d._folderName + ' ' + (d._texto || '')).indexOf(normCodigo(cod)) >= 0) {
      d.codigo = normalizeCode(cod);
      d._origen = normCodigo(d._fileName).indexOf(normCodigo(cod)) >= 0 ? 'nombre' : 'texto';
    }
    if (String(o.nombre || '').trim()) d.nombre = String(o.nombre).trim().slice(0, 120);
    if (String(o.tipo || '').trim()) d.tipo = String(o.tipo).trim().slice(0, 60);
    if (String(o.area || '').trim()) d.area = String(o.area).trim().slice(0, 60);
    if (o.version > 0 && o.version < 1000) d.version = Math.floor(o.version);
    var cat = String(o.categoria || '').trim().slice(0, 60);
    var conocida = criterios.some(function (c) { return D.normTxt(c) === D.normTxt(cat); });
    d._criterioNuevo = cat && !conocida && D.criterioDeDoc({ tipo: d.tipo }, criterios) === D.MISC_LABEL ? cat : '';
    d._sigla = /^[A-Z]{2,6}$/.test(o.sigla || '') ? o.sigla : '';
    d._duda = String(o.duda || '').trim().slice(0, 200);
    d._via = 'claude'; d._ia = false;
    aplicarSiglas(d, siglas);
  }
  /* Por tandas y de a una: cada tanda es un `claude` en la PC. Si una falla (runner cerrado, sin
     sesión, sin internet), lo que falta se queda con las reglas. Devuelve el error, o ''. */
  function clasificarConClaude(drafts, dg, avance) {
    var siglas = siglasDe(dg), criterios = (dg && dg.criterios) || D.CRITERIOS_DEFAULT, hechos = 0, fallo = '';
    var tandas = [];
    for (var i = 0; i < drafts.length; i += TANDA) tandas.push(drafts.slice(i, i + TANDA));
    return tandas.reduce(function (p, tanda) {
      return p.then(function () {
        if (fallo) return;
        var cuerpo = {
          drogueria: (dg && dg.nombre) || '', criterios: criterios, siglas: siglas,
          docs: tanda.map(function (d) { return { i: drafts.indexOf(d), archivo: d._fileName || '', carpeta: d._folderName || '', texto: d._texto || '' }; })
        };
        return fetch(runnerUrl() + '/clasificar', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(150000)
        }).catch(function (e) {
          throw e && e.name === 'TimeoutError' ? e : new Error('se cortó la conexión con el runner');   // no «Failed to fetch»
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok) throw new Error(b.error || 'el runner respondió ' + r.status); return b; });
        }).then(function (b) {
          (b.docs || []).forEach(function (o) { var d = drafts[o && o.i]; if (d && tanda.indexOf(d) >= 0) tomarDeClaude(d, o, siglas, criterios); });
        }).catch(function (e) {
          fallo = e && e.name === 'TimeoutError' ? 'no respondió a tiempo' : (e && e.message) || String(e);
        }).then(function () { hechos += tanda.length; if (avance) avance(hechos, drafts.length); });
      });
    }, Promise.resolve()).then(function () { return fallo; });
  }

  /* ---------------- Código asignado ----------------
     Un documento sin código recibe el siguiente libre: el prefijo que más usan los documentos
     guardados de su tipo (POE-ALM → POE-ALM-014) o, si no hay, sigla de tipo + sigla de área.
     Va a «Revisar» para que se vea, pero no frena el lote. */
  function siglaPara(siglas, k, valor) {
    var v = D.normTxt(valor), mejor = '';
    function peso(sg) { return (sg.length >= 2 && sg.length <= 4 ? 0 : 10) + sg.length; }
    Object.keys(siglas).forEach(function (sg) {
      if (siglas[sg].k === k && D.normTxt(siglas[sg].s) === v && (!mejor || peso(sg) < peso(mejor))) mejor = sg;
    });
    return mejor;
  }
  /* Sigla para un tipo que no tiene: no puede ser una que ya signifique otra cosa
     (PRO = Producción) ni la de otro tipo del lote (Programa y Protocolo no comparten PRO). */
  function siglaNueva(tipo, siglas, usadas) {
    var letras = D.normTxt(tipo).replace(/[^a-z]/g, '').toUpperCase() || 'DOC';
    for (var n = 3; n <= Math.min(6, letras.length); n++) {
      var s = letras.slice(0, n);
      if (!siglas[s] && (!usadas[s] || usadas[s] === tipo)) return s;
    }
    return letras.slice(0, 6);
  }
  function prefijo(codigo) { return normalizeCode(codigo).replace(/-\d+$/, ''); }
  function asignarCodigosJs(drafts, existentes, siglas) {
    var max = {}, porFuente = {}, usadas = {};
    function anotar(c) { if (isStandardCode(c)) { var n = normalizeCode(c), p = prefijo(n); max[p] = Math.max(max[p] || 0, +n.match(/\d+$/)[0]); } }
    existentes.forEach(function (e) { anotar(e.codigo); if (e.sourceId) porFuente[e.sourceId] = e; });
    drafts.forEach(function (d) { anotar(d.codigo); });
    drafts.forEach(function (d) {
      if (isStandardCode(d.codigo)) return;
      /* Ya guardado de un escaneo anterior: conserva su código. */
      var previo = porFuente[d.sourceId];
      if (previo && isStandardCode(previo.codigo)) {
        d.codigo = previo.codigo; aplicarSiglas(d, siglas);
        if (d.tipo === 'Otro') delete d._nuevas;
        return;
      }
      var cuenta = {}, p = '';
      existentes.forEach(function (e) {
        if (!isStandardCode(e.codigo) || D.normTxt(e.tipo) !== D.normTxt(d.tipo)) return;
        var q = prefijo(e.codigo); cuenta[q] = (cuenta[q] || 0) + 1;
        if (!p || cuenta[q] > cuenta[p]) p = q;
      });
      if (!p || d.tipo === 'Otro') {
        var tipo = d.tipo === 'Otro' ? 'Documento' : d.tipo;
        var t = siglaPara(siglas, 'tipo', tipo) ||
          (d._sigla && !siglas[d._sigla] && (!usadas[d._sigla] || usadas[d._sigla] === tipo) ? d._sigla : siglaNueva(tipo, siglas, usadas));
        usadas[t] = tipo;
        var a = siglaPara(siglas, 'area', d.area);
        p = a ? t + '-' + a : t;
      }
      max[p] = (max[p] || 0) + 1;
      d.codigo = p + '-' + String(max[p]).padStart(3, '0');
      d._asignado = true;
      aplicarSiglas(d, siglas);
      /* DOC (sin tipo) la eligió la app: no hay nada que preguntar ni un tipo «Documento» que crear. */
      if (d.tipo === 'Otro') delete d._nuevas;
    });
    return drafts;
  }

  /* ---------------- Guardado de archivos en el Drive del usuario ----------------
     Firebase Storage quedó fuera de alcance: desde el 01/10/2025 un proyecto en el plan
     Spark no accede a ningún bucket, ni siquiera a los que ya existían. Los archivos van
     al Drive de la droguería, que es de donde salieron y donde el usuario ya los sabe
     buscar. El scope de escritura es `drive.file`: solo vemos lo que esta app creó. */

  /* Sin caché en localStorage a propósito: un id guardado sobrevive a que el usuario borre
     la carpeta y ahí toda subida falla con 404. Se resuelve una vez por pestaña. */
  var folderId = null;
  var APP_FOLDER = 'BPA-Plus';
  var uploadQueue = Promise.resolve();
  function appFolder() {
    if (folderId) return Promise.resolve(folderId);
    var q = "name = '" + APP_FOLDER + "' and mimeType = '" + FOLDER_TYPE + "' and trashed = false";
    return api('files', 'q=' + encodeURIComponent(q) + '&fields=' + encodeURIComponent('files(id)'))
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var hit = (data.files || [])[0];
        if (hit) return hit.id;
        return ensureAuth().then(function (token) {
          return fetch('https://www.googleapis.com/drive/v3/files', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=UTF-8' },
            body: JSON.stringify({ name: APP_FOLDER, mimeType: FOLDER_TYPE })
          }).then(function (res) {
            if (!res.ok) throw new Error('No se pudo crear la carpeta ' + APP_FOLDER + ' en Drive');
            return res.json();
          }).then(function (f) { return f.id; });
        });
      }).then(function (id) { folderId = id; return id; });
  }

  /* `sesion`: un 404 también se reintenta (la sesión de subida venció; `run` abre otra). */
  function driveRequest(run, label, sesion, attempt) {
    attempt = attempt || 0;
    return run().then(function (res) {
      if (res.ok) return res;
      return res.text().then(function (body) {
        var retryable = (sesion && res.status === 404) || res.status === 429 || res.status >= 500 || /(?:user)?rateLimitExceeded|backendError/i.test(body);
        if (retryable && attempt < 4) {
          return new Promise(function (resolve) { setTimeout(resolve, Math.pow(2, attempt) * 1000 + Math.random() * 500); })
            .then(function () { return driveRequest(run, label, sesion, attempt + 1); });
        }
        var message = body;
        try { message = JSON.parse(body).error.message || body; } catch (e) {}
        throw new Error(label + ' (' + res.status + '): ' + String(message || 'error de Google Drive').slice(0, 180));
      });
    });
  }

  /* Resumable en un solo PUT. `uploadType=multipart` corta en 5 MB y acá se admiten 25.
     Si el PUT falla, el reintento abre una sesión nueva. */
  function driveUpload(file, name) {
    var contentType = mimeFromFile(file) || 'application/octet-stream';
    return driveRequest(function () {
      return appFolder().then(function (parent) {
        return ensureAuth().then(function (token) {
          return driveRequest(function () { return fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
            method: 'POST',
            headers: {
              Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=UTF-8',
              'X-Upload-Content-Type': contentType, 'X-Upload-Content-Length': file.size
            },
            body: JSON.stringify({ name: name, mimeType: contentType, parents: [parent] })
          }); }, 'No se pudo iniciar la subida');
        });
      }).then(function (res) {
        var session = res.headers.get('Location');
        if (!session) throw new Error('Drive no devolvió la sesión de subida');
        var headers = { 'Content-Type': contentType };
        if (file.size) headers['Content-Range'] = 'bytes 0-' + (file.size - 1) + '/' + file.size;
        return fetch(session, { method: 'PUT', headers: headers, body: file });
      });
    }, 'No se pudo subir el archivo', true).then(function (res) { return res.json(); }).then(function (f) {
      return {
        driveId: f.id, name: name || file.name, originalName: file.name,
        size: file.size, contentType: contentType, uploadedAt: Date.now(),
        driveUrl: 'https://drive.google.com/file/d/' + f.id + '/view'
      };
    });
  }

  /* Único punto de subida. Drive guarda plano dentro de la carpeta de la app. */
  function subirArchivo(file, name) {
    /* ponytail: una cola por pestaña; separar por cuenta solo si se permiten sesiones simultáneas. */
    var job = uploadQueue.catch(function () {}).then(function () {
      return driveUpload(file, name || file.name);
    });
    uploadQueue = job;
    return job;
  }
  /* Todo el mundo sube por el export, incluidos storeFile y storeMaterial acá abajo:
     así hay un solo punto que sustituir —lo hace el harness— en vez de una copia
     interna que se escapa. */
  function subir(file, name) { return global.BPAPLUS.drive.subirArchivo(file, name); }

  function storeFile(dgId, doc, file, role, version) {
    role = role || (doc.tipo === 'Formato' ? 'plantilla' : 'controlado');
    version = +version || +doc.version || 1;
    var name = standardName(doc, file, role, version);
    return subir(file, name).then(function (meta) {
      if (role === 'registro') {
        return Object.assign({}, doc, {
          role: doc.file ? (doc.role || 'plantilla') : 'plantilla',
          templateMissing: !doc.file,
          records: (doc.records || []).concat(meta)
        });
      }
      return Object.assign(ponerVigente(doc, meta, version), { role: role, templateMissing: false });
    });
  }
  /* Todo camino que cambia el archivo vigente pasa por aquí (reemplazo, reescaneo, carpeta de
     Sentinel). `doc.version` es la de la ficha antes del cambio. Con una versión mayor, el
     anterior queda en «Versiones anteriores»; con la misma (una corrección), el que subió BPA
     Plus va a la papelera de Drive para que no quede suelto con el texto viejo. */
  function ponerVigente(doc, meta, version) {
    var viejo = doc.file, otro = viejo && viejo.driveId !== meta.driveId;
    var archivar = otro && version > (+doc.version || 1);
    if (otro && !archivar) papelera(viejo);
    return Object.assign({}, doc, {
      version: version, file: meta,
      history: archivar ? (doc.history || []).concat(viejo) : (doc.history || [])
    });
  }
  /* Papelera de Drive, no borrado: se recupera durante 30 días. Solo archivos que subió BPA Plus
     (`uploadedAt`); un archivo vinculado del cliente no se toca. Sin sesión de Google no la pide. */
  function papelera(meta) {
    if (!meta.driveId || !meta.uploadedAt || !isConnected()) return Promise.resolve();
    return fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(meta.driveId), {
      method: 'PATCH', headers: { Authorization: 'Bearer ' + state.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true })
    }).catch(function () {});
  }
  /* Un documento puede tener varios archivos: `file` es el principal (el vigente, el que
     versiona) y `anexos` el resto. Todo lo que ya lee `d.file` sigue funcionando igual. */
  function archivos(doc) { return doc ? [doc.file].concat(doc.anexos || []).filter(Boolean) : []; }

  /* El nombre en Drive empieza con el código de la ficha (standardName). Si la ficha cambia de
     código o de nombre, sus archivos se renombran: si no, quedan con un código que ya no es el
     suyo. Solo se tocan los que siguen ese patrón; un original del cliente se deja como está. */
  function nombreNuevo(doc, f, versionado) {
    var m = String(f.name || '').match(/^([A-Z0-9]+(?:-[A-Z0-9]+)*)_(.+?)(?:_V(\d{2,}))?(\.[A-Za-z0-9]{1,5})$/);
    if (!m || !isStandardCode(m[1])) return f.name;
    if (versionado && m[3]) return standardName(doc, f, 'controlado', +m[3]);
    return normalizeCode(doc.codigo) + '_' + m[2] + (m[3] ? '_V' + m[3] : '') + m[4];
  }
  function renombrarArchivos(doc) {
    var listas = ['file', 'history', 'anexos', 'records'], out = Object.assign({}, doc), cambios = [];
    listas.forEach(function (k) {
      if (!doc[k]) return;
      var lista = [].concat(doc[k]).map(function (f) {
        var name = f && f.driveId ? nombreNuevo(doc, f, k === 'file' || k === 'history') : '';
        if (!name || name === f.name) return f;
        var g = Object.assign({}, f, { name: name }); cambios.push({ antes: f.name, g: g }); return g;
      });
      out[k] = k === 'file' ? lista[0] : lista;
    });
    var r = { doc: out, renombrados: 0, fallidos: 0, error: '' };
    if (!cambios.length) return Promise.resolve(r);
    function fallo(c, err) { c.g.name = c.antes; r.fallidos++; r.error = err && err.message || String(err); }
    return ensureAuth().then(function (token) {
      return cambios.reduce(function (p, c) {
        return p.then(function () {
          return driveRequest(function () {
            return fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(c.g.driveId) + '?fields=id', {
              method: 'PATCH', body: JSON.stringify({ name: c.g.name }),
              headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=UTF-8' }
            });
          }, 'No se pudo renombrar ' + c.antes).then(function () { r.renombrados++; }, function (err) { fallo(c, err); });
        });
      }, Promise.resolve());
    }, function (err) { cambios.forEach(function (c) { fallo(c, err); }); }).then(function () { return r; });
  }
  function sinArchivo(doc, index) {
    var resto = archivos(doc).filter(function (_, i) { return i !== index; });
    return Object.assign({}, doc, { file: resto[0] || null, anexos: resto.slice(1) });
  }
  function storeAnexo(dgId, doc, file) {
    var ext = (file.name.split('.').pop() || 'pdf').toLowerCase();
    var name = normalizeCode(doc.codigo) + '_' + safePart(file.name.replace(/\.[^.]+$/, '')) + '.' + ext;
    return subir(file, name)
      .then(function (meta) { return Object.assign({}, doc, { anexos: (doc.anexos || []).concat(meta) }); });
  }
  /* Varios archivos de una vez, uno tras otro. Los registros se apilan como siempre; si no,
     el primero es el vigente y los demás quedan como anexos. `agregar` no reemplaza el
     vigente: todo va a anexos (o al vigente si todavía no hay). Si uno falla, devuelve lo
     ya subido para guardarlo en vez de dejarlo huérfano en Drive. */
  function storeFiles(dgId, doc, files, role, version, agregar) {
    var out = { doc: doc, subidos: 0, error: null };
    return files.reduce(function (p, file) {
      return p.then(function () {
        if (out.error) return;
        var anexo = role !== 'registro' && (agregar ? out.doc.file : out.subidos > 0);
        return (anexo ? storeAnexo(dgId, out.doc, file) : storeFile(dgId, out.doc, file, role, version))
          .then(function (d) { out.doc = d; out.subidos++; }, function (e) { out.error = e; });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  /* Material de una capacitación (presentación, manual, lo que se usó para dictarla). */
  function storeMaterial(dgId, capId, file) { return subir(file, file.name); }
  /* Texto de un archivo ya guardado en la nube. Reusa los lectores del escaneo
     de documentos. El .pptx no tiene lector: devuelve '' y la evaluación se
     genera solo con el tema. */
  function textoDeArchivo(meta) {
    if (!meta || !meta.driveId) return Promise.resolve('');
    var n = (meta.name || meta.originalName || '').toLowerCase();
    return downloadBinary(meta.driveId).then(function (buf) {
      if (/\.docx$/.test(n)) return textFromDocx(buf);
      if (/\.pdf$/.test(n)) return textFromPdf(buf);
      if (/\.xlsx$/.test(n)) return rowsFromXlsx(buf).then(function (rows) {
        return rows.map(function (r) { return r.join(' | '); }).join('\n');
      });
      return '';
    }).catch(function () { return ''; });
  }
  /* Material para generar la evaluación. Un PDF corto viaja entero (Claude lee tablas,
     imágenes y escaneos que la extracción de texto pierde); el resto, como texto. Los
     topes de páginas y de tamaño son topes de costo por evaluación. */
  var PDF_EVAL_MAX_PAGINAS = 30, PDF_EVAL_MAX_BYTES = 10 * 1024 * 1024;
  function materialEvaluacion(meta) {
    var n = (meta && (meta.name || meta.originalName) || '').toLowerCase();
    if (!meta || !meta.driveId || !/\.pdf$/.test(n)) return textoDeArchivo(meta).then(function (t) { return { material: t }; });
    return downloadBinary(meta.driveId).then(function (buf) {
      var copia = buf.slice(0); // pdf.js puede quedarse con el buffer que recibe
      if (buf.byteLength > PDF_EVAL_MAX_BYTES) return textFromPdf(copia).then(function (t) { return { material: t }; });
      return pdfDoc(buf).then(function (pdf) {
        if (pdf.numPages > PDF_EVAL_MAX_PAGINAS) return textFromPdf(copia).then(function (t) { return { material: t }; });
        return new Promise(function (resolve, reject) {
          var fr = new FileReader();
          fr.onload = function () { resolve({ pdf: String(fr.result).split(',')[1] || '' }); };
          fr.onerror = reject;
          fr.readAsDataURL(new Blob([copia], { type: 'application/pdf' }));
        });
      });
    }).catch(function () { return { material: '' }; });
  }
  function downloadStored(meta) {
    if (!meta || !meta.driveId) return Promise.reject(new Error('El archivo no está disponible.'));
    return downloadBinary(meta.driveId).then(function (buf) {
      var blob = new Blob([buf], { type: meta.contentType || 'application/octet-stream' });
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = meta.name || 'documento'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });
  }

  /* Rellena el XLSX original: conserva hojas, celdas fusionadas, anchos y estilos
     que SheetJS puede leer/escribir, en vez de reconstruir el formato en HTML. */
  function exportarFormatoXlsx(fmt, documentos, nombre) {
    var meta = fmt && fmt.archivo, fileName = meta && (meta.name || meta.originalName) || '';
    var layout = fmt;
    if (!meta || !/\.xlsx$/i.test(fileName)) return Promise.resolve(false);

    function setCell(ws, row, col, value) {
      if (row == null || col == null) return;
      var addr = XLSX.utils.encode_cell({ r: row, c: col });
      ws[addr] = Object.assign({}, ws[addr] || {}, { v: value == null ? '' : value, t: typeof value === 'number' ? 'n' : 's' });
      var range = XLSX.utils.decode_range(ws['!ref'] || addr);
      range.e.r = Math.max(range.e.r, row); range.e.c = Math.max(range.e.c, col);
      ws['!ref'] = XLSX.utils.encode_range(range);
    }
    function fill(ws, doc) {
      (layout.campos || []).forEach(function (field) {
        if (!field.key) return;
        var v = doc.valores[field.key];
        setCell(ws, field.row, field.col, field.enCelda ? field.label + ': ' + (v == null ? '' : v) : v);
      });
      var start = (+layout.filaTabla || 0) + 1;
      (doc.filas || []).forEach(function (row, i) {
        (layout.columnas || []).forEach(function (col, j) {
          var column = col.col == null ? j : col.col;
          var source = XLSX.utils.encode_cell({ r: start, c: column });
          var target = XLSX.utils.encode_cell({ r: start + i, c: column });
          if (!ws[target] && ws[source]) ws[target] = Object.assign({}, ws[source]);
          var value = col.key === 'indice' ? i + 1 : (col.key ? row[col.key] : '');
          setCell(ws, start + i, column, value);
        });
        if (i && ws['!rows'] && ws['!rows'][start]) ws['!rows'][start + i] = Object.assign({}, ws['!rows'][start]);
      });
    }
    function sheetName(name, index) {
      return String(name || ('Participante ' + (index + 1))).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31) || ('Participante ' + (index + 1));
    }

    return Promise.all([downloadBinary(meta.driveId), loadScript(XLSX_SRC)]).then(function (result) {
      var wb = XLSX.read(result[0], { type: 'array', cellStyles: true });
      var base = wb.Sheets[wb.SheetNames[0]];
      if (fmt.filaTabla == null || !(fmt.columnas || []).some(function (c) { return c.col != null; })) {
        var rows = XLSX.utils.sheet_to_json(base, { header: 1, defval: '', raw: false, dateNF: 'dd/mm/yyyy' });
        (base['!merges'] || []).forEach(function (merge) {
          var cell = base[XLSX.utils.encode_cell(merge.s)], value = cell ? cell.v : '';
          for (var r = merge.s.r; r <= merge.e.r; r++) for (var c = merge.s.c; c <= merge.e.c; c++) {
            rows[r] = rows[r] || []; if (rows[r][c] === '' || rows[r][c] == null) rows[r][c] = value;
          }
        });
        var parsed = global.BPAPLUS.formatos.parse({ rows: rows, text: rows.map(function (r) { return r.join(' '); }).join('\n') }, fileName, fmt.modulo);
        function keepKeys(found, configured) {
          return found.map(function (item) {
            var old = (configured || []).filter(function (x) { return x.label === item.label; })[0];
            return Object.assign({}, item, old ? { key: old.key } : {});
          });
        }
        layout = Object.assign({}, fmt, { filaTabla: parsed.filaTabla, campos: keepKeys(parsed.campos, fmt.campos), columnas: keepKeys(parsed.columnas, fmt.columnas) });
      }
      if ((documentos || []).length > 1) {
        /* ponytail: una hoja base por participante; formatos XLSX de varias hojas se
           duplican completos cuando aparezca un caso real que lo necesite. */
        wb = { SheetNames: [], Sheets: {} };
        documentos.forEach(function (doc, i) {
          var name = sheetName(doc.nombreHoja, i), unique = name;
          while (wb.Sheets[unique]) unique = name.slice(0, 28) + '-' + (i + 1);
          wb.SheetNames.push(unique); wb.Sheets[unique] = structuredClone(base); fill(wb.Sheets[unique], doc);
        });
      } else fill(base, documentos[0] || { valores: {}, filas: [] });
      var blob = new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellStyles: true })], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = nombre || fileName; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    });
  }

  function exportarFormatoDocx(fmt, documentos, nombre) {
    var meta = fmt && fmt.archivo, fileName = meta && (meta.name || meta.originalName) || '';
    if (!meta || !/\.docx$/i.test(fileName)) return Promise.resolve(false);
    var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

    function direct(node, name) {
      return Array.prototype.filter.call(node.children || [], function (x) { return x.localName === name; });
    }
    function text(node) {
      return Array.prototype.map.call(node.getElementsByTagNameNS(W, 't'), function (x) { return x.textContent; }).join('');
    }
    function setText(node, value) {
      var ts = node.getElementsByTagNameNS(W, 't'), first = ts[0];
      if (!first) {
        var p = node.getElementsByTagNameNS(W, 'p')[0] || node.appendChild(document.createElementNS(W, 'w:p'));
        var r = p.appendChild(document.createElementNS(W, 'w:r'));
        first = r.appendChild(document.createElementNS(W, 'w:t'));
      }
      first.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
      first.textContent = value == null ? '' : String(value);
      for (var i = 1; i < ts.length; i++) ts[i].textContent = '';
    }
    function norm(value) { return D.normTxt(value || '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
    function fillProgram(xml, doc) {
      var body = xml.getElementsByTagNameNS(W, 'body')[0], children = direct(body, 'p').concat(direct(body, 'tbl'));
      var start = -1, bodyChildren = Array.prototype.slice.call(body.children || []);
      bodyChildren.forEach(function (node, i) {
        if (start < 0 && node.getElementsByTagNameNS(W, 'br').length && Array.prototype.some.call(node.getElementsByTagNameNS(W, 'br'), function (b) { return b.getAttributeNS(W, 'type') === 'page'; })) start = i;
      });
      if (start < 0 || !bodyChildren.slice(start).some(function (n) { return norm(text(n)).indexOf('programa de capacitacion') >= 0; })) return;
      var end = bodyChildren.findIndex(function (n, i) { return i > start && n.localName === 'sectPr'; });
      if (end < 0) end = bodyChildren.length;
      var template = bodyChildren.slice(start, end).map(function (n) { return n.cloneNode(true); });
      var participants = doc.filas && doc.filas.length ? doc.filas : [{}], values = doc.valores || {}, extras = doc.datosFormato || {};

      function fillPage(nodes, participant) {
        nodes.forEach(function (node) {
          if (node.localName !== 'p') return;
          var current = norm(text(node));
          if (current.indexOf('nombre') === 0) setText(node, 'NOMBRE: ' + (participant.nombre || ''));
          else if (current.indexOf('cargo') === 0 && current.indexOf('fecha') >= 0) setText(node, 'CARGO: ' + (participant.cargo || '') + '\t\tFECHA: ' + (values.fecha || ''));
        });
        nodes.forEach(function (node) {
          Array.prototype.forEach.call(node.localName === 'tbl' ? [node] : node.getElementsByTagNameNS(W, 'tbl'), function (table) {
            var rows = direct(table, 'tr'); if (!rows.length) return;
            var headerCells = direct(rows[0], 'tc'), headers = headerCells.map(function (c) { return norm(text(c)); });
            if (headers.some(function (h) { return h.indexOf('temas de capacitacion') >= 0; }) && rows[1]) {
              var cells = direct(rows[1], 'tc');
              headers.forEach(function (h, i) {
                if (!cells[i]) return;
                if (/^n$|^nro$|^numero$/.test(h)) setText(cells[i], '1');
                else if (h.indexOf('temas de capacitacion') >= 0) setText(cells[i], values.tema || '');
                else if (h === 'fecha') setText(cells[i], values.fecha || '');
                else if (h.indexOf('observacion') >= 0) setText(cells[i], extras.observacion || '');
              });
              return;
            }
            rows.forEach(function (row) {
              var cells = direct(row, 'tc'), label = norm(cells[0] ? text(cells[0]) : '');
              if (cells.length < 2) return;
              var score = participant.nota === '' || participant.nota == null ? null : +participant.nota;
              var limit = extras.notaAprobatoria === '' || extras.notaAprobatoria == null ? 11 : +extras.notaAprobatoria;
              if (label === 'personal aprobado') setText(cells[1], score == null ? 'SI (   )     NO (   )' : (score >= limit ? 'SI ( X )     NO (   )' : 'SI (   )     NO ( X )'));
              else if (label === 'personal en observacion') setText(cells[1], score == null ? 'SI (   )     NO (   )' : (score < limit ? 'SI ( X )     NO (   )' : 'SI (   )     NO ( X )'));
              else if (/^otros?$/.test(label)) setText(cells[1], extras.otros || '');
              else if (label.indexOf('calificacion') === 0) setText(cells[1], score == null ? '' : score + ' / 20');
            });
          });
        });
      }

      fillPage(bodyChildren.slice(start, end), participants[0]);
      for (var i = 1; i < participants.length; i++) {
        var page = template.map(function (n) { return n.cloneNode(true); });
        fillPage(page, participants[i]);
        page.forEach(function (n) { body.insertBefore(n, bodyChildren[end]); });
      }
    }
    function fillAttendance(xml, doc) {
      var definitions = (fmt.columnas || []).filter(function (c) { return c.label && c.key; });
      var tables = xml.getElementsByTagNameNS(W, 'tbl'), best = null;
      Array.prototype.forEach.call(tables, function (candidate) {
        direct(candidate, 'tr').forEach(function (row, rowIndex) {
          var cells = direct(row, 'tc'), used = {}, mapping = [];
          definitions.forEach(function (definition, fallbackIndex) {
            var label = norm(definition.label), found = -1;
            cells.forEach(function (cell, cellIndex) {
              var value = norm(text(cell));
              if (found < 0 && !used[cellIndex] && value && (value === label || value.indexOf(label) >= 0 || label.indexOf(value) >= 0)) found = cellIndex;
            });
            if (found >= 0) used[found] = true;
            mapping.push({ definition: definition, col: found >= 0 ? found : fallbackIndex, matched: found >= 0 });
          });
          var score = mapping.filter(function (m) { return m.matched; }).length;
          if (!best || score > best.score) best = { table: candidate, row: rowIndex, mapping: mapping, score: score };
        });
      });
      if (!best || !best.mapping.some(function (m) { return m.definition.key === 'nombre' && m.matched; })) {
        throw new Error('No se encontró la columna configurada como Nombre del participante. Revisa la adaptación del formato.');
      }
      var table = best.table, rows = direct(table, 'tr'), header = best.row, mapping = best.mapping;
      var footer = rows.length, maxCol = Math.max.apply(null, mapping.map(function (m) { return m.col; }));
      var indexMap = mapping.filter(function (m) { return m.definition.key === 'indice'; })[0];
      for (var ri = header + 1; ri < rows.length; ri++) {
        var rowCells = direct(rows[ri], 'tc'), rowText = norm(text(rows[ri]));
        var indexValue = indexMap && rowCells[indexMap.col] ? norm(text(rowCells[indexMap.col])) : '';
        if (rowCells.length <= maxCol || /director tecnico|responsable|firma del|expositor/.test(rowText) || (indexValue && !/^\d+$/.test(indexValue))) {
          footer = ri; break;
        }
      }
      var values = doc.valores || {};
      function fillField(container, field) {
        var label = norm(field.label), current = norm(text(container));
        if (!label || current.indexOf(label) !== 0) return false;
        var own = text(container).match(/^\s*([^:]+):/);
        var original = own && norm(own[1]) === label ? own[1].trim() : String(field.label).replace(/[:\s]+$/, '');
        setText(container, original + ': ' + (values[field.key] == null ? '' : values[field.key]));
        return true;
      }
      var campos = (fmt.campos || []).filter(function (field) { return field.label && field.key; });
      // Formatos cargados antes de leer «TEMA: valor de ejemplo» no tienen el campo y el tema del modelo quedaba fijo.
      if (!campos.some(function (field) { return field.key === 'tema'; })) campos.push({ label: 'Tema', key: 'tema' });
      campos.forEach(function (field) {
        var filled = false;
        rows.slice(0, header).some(function (row) {
          return direct(row, 'tc').some(function (cell) { if (fillField(cell, field)) { filled = true; return true; } return false; });
        });
        if (filled) return;
        var body = xml.getElementsByTagNameNS(W, 'body')[0];
        direct(body, 'p').some(function (p) {
          if (p.compareDocumentPosition(table) & 4) { if (fillField(p, field)) { filled = true; return true; } }
          return false;
        });
      });
      var participants = doc.filas || [], dataRows = rows.slice(header + 1, footer);
      if (!dataRows.length) throw new Error('El formato no deja filas para participantes debajo de la cabecera configurada.');
      while (participants.length > dataRows.length) {
        var clone = dataRows[dataRows.length - 1].cloneNode(true);
        table.insertBefore(clone, rows[footer]); dataRows.push(clone);
      }
      var firstIndex = indexMap && direct(dataRows[0], 'tc')[indexMap.col];
      var pad = firstIndex ? (text(firstIndex).match(/\d+/) || [''])[0].length : 1;
      dataRows.forEach(function (row, index) {
        var cells = direct(row, 'tc'), participant = participants[index] || {};
        mapping.forEach(function (m) {
          var cell = cells[m.col]; if (!cell) return;
          var key = m.definition.key;
          if (key === 'indice') { if (participant.nombre) setText(cell, String(index + 1).padStart(pad, '0')); return; }
          var value = participant[key]; setText(cell, value == null ? '' : value);
        });
      });
      fillProgram(xml, doc);
    }
    function fillEvaluation(xml, doc) {
      var values = doc.valores || {};
      Array.prototype.forEach.call(xml.getElementsByTagNameNS(W, 'p'), function (p) {
        var current = norm(text(p));
        if (current.indexOf('nombre') === 0) setText(p, 'NOMBRE: ' + (values.nombre || ''));
        else if (current.indexOf('cargo') === 0 && current.indexOf('fecha') >= 0) setText(p, 'CARGO: ' + (values.cargo || '') + '\t\tFECHA: ' + (values.fecha || ''));
      });
      Array.prototype.forEach.call(xml.getElementsByTagNameNS(W, 'tr'), function (row) {
        var cells = direct(row, 'tc');
        if (norm(text(row)).indexOf('calificacion') === 0 && cells[1]) setText(cells[1], values.nota == null ? '' : values.nota);
      });
    }
    function filledBytes(buffer, doc) {
      return JSZip.loadAsync(buffer).then(function (zip) {
        return zip.file('word/document.xml').async('string').then(function (source) {
          var xml = new DOMParser().parseFromString(source, 'application/xml');
          if (fmt.modulo === 'evaluaciones') fillEvaluation(xml, doc); else fillAttendance(xml, doc);
          zip.file('word/document.xml', new XMLSerializer().serializeToString(xml), { createFolders: false });
          return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
        });
      });
    }
    function download(blob, outputName) {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = outputName; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    return Promise.all([downloadBinary(meta.driveId), loadScript(JSZIP_SRC)]).then(function (result) {
      var buffer = result[0], docs = documentos || [];
      if (docs.length <= 1) return filledBytes(buffer, docs[0] || { valores: {}, filas: [] }).then(function (bytes) {
        download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), nombre + '.docx');
        return true;
      });
      var outer = new JSZip();
      return Promise.all(docs.map(function (doc, i) {
        return filledBytes(buffer, doc).then(function (bytes) {
          var person = String(doc.nombreHoja || ('participante-' + (i + 1))).replace(/[^a-z0-9 _-]/gi, '').trim() || ('participante-' + (i + 1));
          outer.file(person + '.docx', bytes);
        });
      })).then(function () { return outer.generateAsync({ type: 'blob', compression: 'DEFLATE' }); })
        .then(function (blob) { download(blob, nombre + '.zip'); return true; });
    });
  }


  /* Programa anual (REG-028…037) lleno sobre su DOCX: cada fila cuyo primer texto contiene una
     clave recibe P/X/R en sus 12 últimas celdas (los meses); la celda «2026» toma el año.
     `filas` = [{ claves: [texto normalizado], meses: ['P','',...] }]. Devuelve { blob, faltan }. */
  function programaAnual(meta, filas, anio) {
    return Promise.all([downloadBinary(meta.driveId), loadScript(JSZIP_SRC)]).then(function (res) { return llenarPrograma(res[0], filas, anio); });
  }
  function llenarPrograma(buffer, filas, anio) {
    var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    var normal = global.BPAPLUS.calendario.normal;
    function txt(n) { return Array.prototype.map.call(n.getElementsByTagNameNS(W, 't'), function (x) { return x.textContent; }).join(''); }
    function put(cell, v) {
      var t = cell.getElementsByTagNameNS(W, 't')[0];
      if (!t) {
        var p = cell.getElementsByTagNameNS(W, 'p')[0] || cell.appendChild(cell.ownerDocument.createElementNS(W, 'w:p'));
        var r = p.appendChild(cell.ownerDocument.createElementNS(W, 'w:r'));
        var pr = p.getElementsByTagNameNS(W, 'pPr')[0], jc = cell.ownerDocument.createElementNS(W, 'w:jc');
        if (!pr) { pr = cell.ownerDocument.createElementNS(W, 'w:pPr'); p.insertBefore(pr, p.firstChild); }
        jc.setAttributeNS(W, 'w:val', 'center'); pr.appendChild(jc);
        t = r.appendChild(cell.ownerDocument.createElementNS(W, 'w:t'));
      }
      t.textContent = v;
    }
    return loadScript(JSZIP_SRC).then(function () {
      return JSZip.loadAsync(buffer).then(function (zip) {
        return zip.file('word/document.xml').async('string').then(function (src) {
          var xml = new DOMParser().parseFromString(src, 'application/xml'), usadas = {};
          Array.prototype.forEach.call(xml.getElementsByTagNameNS(W, 'tr'), function (tr) {
            var celdas = Array.prototype.filter.call(tr.children, function (c) { return c.localName === 'tc'; });
            celdas.forEach(function (c) { if (/^\s*20\d\d\s*$/.test(txt(c))) put(c, String(anio)); });
            if (celdas.length < 13) return;
            var nombre = normal(txt(celdas[0])), meses = celdas.slice(-12);
            filas.forEach(function (f, i) {
              if (!f.claves.some(function (k) { return nombre.indexOf(k) >= 0; })) return;
              usadas[i] = true;
              f.meses.forEach(function (v, m) { if (v) put(meses[m], v); });
            });
          });
          zip.file('word/document.xml', new XMLSerializer().serializeToString(xml));
          return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }).then(function (blob) {
            return { blob: blob, faltan: filas.filter(function (_, i) { return !usadas[i]; }).map(function (f) { return f.nombre; }) };
          });
        });
      });
    });
  }

  /* ZIP de archivos guardados (`entradas` = [{ path, meta }]). La autorización va primero y una
     sola vez: con las descargas en paralelo cada una abriría su propia ventana de Google.
     Un archivo que ya no está en Drive no frena a los demás; se devuelve cuántos faltaron.
     ponytail: todo se arma en memoria; con expedientes de cientos de MB, pasar a un ZIP por streaming. */
  function descargarZip(entradas, nombre) {
    var faltan = 0;
    return ensureAuth().then(function () { return loadScript(JSZIP_SRC); }).then(function () {
      var zip = new JSZip();
      return Promise.all(entradas.map(function (e) {
        return downloadBinary(e.meta.driveId).then(function (buf) { zip.file(e.path, buf); }, function () { faltan++; });
      })).then(function () {
        if (faltan === entradas.length) throw new Error('No se pudo descargar ningún archivo de Drive.');
        return zip.generateAsync({ type: 'blob' });
      });
    }).then(function (blob) {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return faltan;
    });
  }

  function exportarFormato(fmt, documentos, nombre) {
    var fileName = fmt && fmt.archivo && (fmt.archivo.name || fmt.archivo.originalName) || '';
    if (/\.docx$/i.test(fileName)) return exportarFormatoDocx(fmt, documentos, nombre);
    return exportarFormatoXlsx(fmt, documentos, nombre + '.xlsx');
  }
  function camposRequeridos(fmt) {
    if (fmt && fmt.requeridos) return Promise.resolve(fmt.requeridos);
    var meta = fmt && fmt.archivo;
    if (!meta || !/\.docx$/i.test(meta.name || meta.originalName || '') || !meta.driveId) return Promise.resolve([]);
    return downloadBinary(meta.driveId).then(function (buf) {
      var file = new File([buf], meta.name || meta.originalName, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      return leerFormato(file);
    }).then(function (read) {
      var F = global.BPAPLUS.formatos;
      return F && F.detectarRequeridos ? F.detectarRequeridos(read, 'capacitaciones') : [];
    });
  }
  function previewStored(meta) {
    if (!meta || !meta.driveId) return Promise.reject(new Error('El archivo no está disponible.'));
    var name = meta.name || meta.originalName || 'Documento';
    var m = UI.dialog({
      title: name,
      wide: true,
      body: '<iframe class="file-preview" title="Vista previa de ' + UI.esc(name) + '" src="https://drive.google.com/file/d/' + encodeURIComponent(meta.driveId) + '/preview" allow="autoplay"></iframe>',
      footer: '<button class="btn btn-ghost" data-close>Cerrar</button><button class="btn btn-primary" data-preview-download>Descargar</button>',
      onMount: function (root) {
        root.querySelector('[data-preview-download]').onclick = function () {
          downloadStored(meta).catch(function (error) { UI.note(error.message || error); });
        };
      }
    });
    m.el.classList.add('file-preview-dialog');
    return Promise.resolve(m);
  }
  function deleteStored(meta) {
    if (!meta || !meta.driveId) return Promise.resolve();
    return ensureAuth().then(function (token) {
      return fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(meta.driveId), {
        method: 'DELETE', headers: { Authorization: 'Bearer ' + token }
      }).then(function (r) {
        if (!r.ok && r.status !== 404) throw new Error('No se pudo eliminar el archivo de Google Drive (' + r.status + ').');
      });
    });
  }
  /* `opts.agregar` (documentos de inspección, adjuntos): suma archivos sin reemplazar el
     vigente y sin preguntar uso ni versión. */
  function filePanel(doc, dgId, onSave, opts) {
    var agregar = !!(opts && opts.agregar);
    var defaultRole = doc.tipo === 'Formato' ? 'plantilla' : 'controlado';
    var m = UI.dialog({
      title: agregar ? (doc.file ? 'Agregar archivos' : 'Cargar archivos') : (doc.file ? 'Reemplazar archivo' : 'Cargar archivo'),
      body: (agregar ? '' : '<p class="dialog-note">Con una versión mayor, la anterior queda en «Versiones anteriores»; con la misma versión, el archivo anterior va a la papelera de Drive. Si eliges varios archivos, el primero queda como vigente y los demás como anexos. Los formatos llenados se archivan como registros y no sustituyen la plantilla vacía.</p>') +
        '<div class="field"><label for="df_file">PDF, Word o Excel (máximo 25 MB cada uno)</label><input class="inp" id="df_file" type="file" accept=".pdf,.doc,.docx,.xlsx" multiple required></div>' +
        (agregar ? '' : '<div class="grid-2"><div class="field"><label for="df_role">Uso del archivo</label><select class="inp" id="df_role">' +
          '<option value="controlado"' + (defaultRole === 'controlado' ? ' selected' : '') + '>Documento controlado</option>' +
          '<option value="plantilla"' + (defaultRole === 'plantilla' ? ' selected' : '') + '>Plantilla vacía</option>' +
          '<option value="registro">Formato llenado</option></select></div>' +
        '<div class="field"><label for="df_version">Versión</label><input class="inp mono" id="df_version" type="number" min="1" value="' + (+(doc.version || 1) + (doc.file ? 1 : 0)) + '"></div></div>'),
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="df_save">Subir</button>',
      onMount: function (root) {
        root.querySelector('#df_save').onclick = function () {
          var files = Array.prototype.slice.call(root.querySelector('#df_file').files);
          var role = agregar ? 'controlado' : root.querySelector('#df_role').value;
          var version = agregar ? doc.version : +root.querySelector('#df_version').value || doc.version;
          if (!files.length) { UI.note('Selecciona al menos un archivo.'); return; }
          if (files.some(function (f) { return !LEAF_TYPES.test(mimeFromFile(f)) || f.size >= 25 * 1024 * 1024; })) { UI.note('Usa PDF, DOC, DOCX o XLSX de menos de 25 MB cada uno.'); return; }
          var btn = root.querySelector('#df_save'); btn.disabled = true; btn.textContent = 'Subiendo…';
          storeFiles(dgId, doc, files, role, version, agregar).then(function (r) {
            if (!r.subidos) throw r.error;
            return Promise.resolve(onSave(r.doc)).then(function () {
              m.close();
              var n = r.subidos;
              UI.note(r.error ? 'Se subieron ' + n + ' de ' + files.length + '. ' + (r.error.message || r.error)
                : role === 'registro' ? (n > 1 ? n + ' registros archivados' : 'Registro archivado')
                : agregar ? (n > 1 ? n + ' archivos cargados' : 'Archivo cargado')
                : 'Archivo vigente actualizado' + (n > 1 ? ' · ' + (n - 1) + (n === 2 ? ' anexo' : ' anexos') : ''));
            });
          }).catch(function (error) { btn.disabled = false; btn.textContent = 'Subir'; UI.note('No se pudo subir: ' + (error.message || error)); });
        };
      }
    });
  }

  function withAuth(run) {
    ensureAuth().then(run).catch(function (e) {
      UI.note('Google Drive: ' + (e && e.message || 'no se pudo conectar'));
    });
  }

  /* ------------------------------ Importar carpeta / búsqueda ------------------------------ */
  function importPanel(onImport, existingDocs) {
      var m = UI.dialog({
        title: 'Escanear documentos BPA', wide: true,
        body:
          '<p class="dialog-note" id="im_via">Comprobando si Claude puede clasificar…</p>' +
          '<div class="field"><label for="im_local">Carpeta o archivos del dispositivo</label><input class="inp" id="im_local" type="file" accept=".pdf,.doc,.docx,.xlsx" webkitdirectory multiple><div class="hint">Lee PDF con texto, Word y Excel. Los Word .doc antiguos se identifican por el nombre. Cada original se guarda automáticamente en tu Drive.</div></div>' +
          '<div class="section-title">O seleccionar desde Google Drive</div>' +
          '<div class="grid-2"><div class="field"><label for="im_folder">Carpeta «BPA Plus» de Sentinel</label><select class="inp" id="im_folder"><option value="">Elige el cliente…</option></select><div class="hint">Sentinel la llena con «Preparar para BPA Plus».</div></div>' +
          '<div class="field"><label for="im_q">… o buscar por nombre</label><input class="inp" id="im_q" placeholder="POE, Registro…"></div></div>' +
          '<button class="btn btn-ghost btn-sm" id="im_go" type="button">' + UI.icon('search', 14) + ' Buscar</button>' +
          '<div id="im_results" style="margin-top:14px"></div>',
        footer: '<button class="btn btn-ghost" data-close>Cerrar</button><button class="btn btn-primary" id="im_add" disabled>Agregar seleccionados (0)</button>',
        onMount: function (root) {
          var found = [];
          var conClaude = claudeDisponible();
          conClaude.then(function (ok) {
            root.querySelector('#im_via').textContent = ok
              ? 'Clasifica Claude con tu plan (runner de esta PC). Si no responde, clasifican las reglas de la app.'
              : 'Clasifican las reglas de la app. Para que clasifique Claude con tu plan, abre el runner en esta PC (runner/iniciar.cmd) y vuelve a abrir este panel.';
          });
          function renderResults() {
            var box = root.querySelector('#im_results');
            if (!found.length) { box.innerHTML = '<div class="row-empty">Sin resultados todavía.</div>'; return; }
            box.innerHTML = '<div class="list">' + found.map(function (f, i) {
              return '<label class="drive-pick"><input type="checkbox" class="im-chk" data-i="' + i + '" checked>' +
                '<span class="drive-pick-name">' + UI.esc(f.name) + (f.folderName ? ' <span class="drive-pick-folder">· ' + UI.esc(f.folderName) + '</span>' : '') + '</span>' +
                '<span class="drive-pick-date">' + (f.modifiedTime ? UI.esc(f.modifiedTime.slice(0, 10)) : '') + '</span></label>';
            }).join('') + '</div>';
            updateCount();
          }
          function updateCount() {
            var n = root.querySelectorAll('.im-chk:checked').length;
            var btn = root.querySelector('#im_add'); btn.disabled = !n; btn.textContent = 'Agregar seleccionados (' + n + ')';
          }
          root.querySelector('#im_results').addEventListener('change', updateCount);
          /* La lista de clientes se pide al tocar el selector: abrir el panel para un archivo local
             no debe pedir Google. */
          var sel = root.querySelector('#im_folder'), cargadas = false;
          sel.onfocus = function () {
            if (cargadas) return;
            cargadas = true;
            withAuth(function () {
              carpetasSentinel().then(function (l) {
                sel.innerHTML = '<option value="">' + (l.length ? 'Elige el cliente…' : 'Sentinel aún no preparó ninguna carpeta') + '</option>' +
                  l.map(function (c) { return '<option value="' + UI.esc(c.id) + '">' + UI.esc(c.cliente) + '</option>'; }).join('');
              }).catch(function (e) { cargadas = false; UI.note('Google Drive: ' + (e && e.message || e)); });
            });
          };
          root.querySelector('#im_local').onchange = function (event) {
            found = localFiles(event.target.files); renderResults();
          };
          root.querySelector('#im_go').onclick = function () {
            withAuth(function () {
              var box = root.querySelector('#im_results'); box.innerHTML = '<div class="row-empty">Buscando…</div>';
              var q = root.querySelector('#im_q').value.trim();
              var folderId = sel.value || null;
              var task = folderId ? filesInFolder(folderId) : searchFiles(q);
              task.then(function (files) { found = files; renderResults(); })
                .catch(function (e) { box.innerHTML = '<div class="row-empty">Error: ' + UI.esc(e.message || e) + '</div>'; });
            });
          };
          root.querySelector('#im_add').onclick = function () {
            var picked = Array.prototype.map.call(root.querySelectorAll('.im-chk:checked'), function (c) { return found[+c.dataset.i]; });
            var btn = root.querySelector('#im_add'); btn.disabled = true;
            var hechos = 0, total = picked.length, siglas = siglasDe(), claude = false;
            btn.textContent = 'Analizando 0/' + total + '…';
            conClaude.then(function (ok) {
              claude = ok;
              return Promise.all(picked.map(function (f) {
                return analizarArchivo(f, siglas, { sinIA: ok }).then(function (d) { btn.textContent = 'Analizando ' + (++hechos) + '/' + total + '…'; return d; });
              }));
            }).then(function (drafts) {
              if (!claude) return drafts;
              btn.textContent = 'Clasificando con Claude 0/' + total + '…';
              return clasificarConClaude(drafts, dgActual(), function (n) { btn.textContent = 'Clasificando con Claude ' + n + '/' + total + '…'; })
                .then(function (fallo) {
                  if (fallo) UI.note('Claude no clasificó todo (' + fallo + '). Lo que faltaba lo clasificaron las reglas de la app.', { duration: 10000 });
                  return drafts;
                });
            }).then(function (drafts) {
              asignarCodigos(drafts, existingDocs || [], siglas);
              m.close(); siglasPanel(drafts, function () { reviewPanel(drafts, onImport, existingDocs); });
            });
          };
        }
      });
  }

  /* ------------------------------ Siglas nuevas ------------------------------ */
  /* Sugerencia para una sigla de tipo: la primera palabra más repetida en los nombres que
     empieza con su misma letra («PG» → «Programa»). El nombre dice qué es un documento,
     rara vez dónde se usa: para un área no se sugiere nada. */
  function sugerirSigla(g) {
    if (g.k !== 'tipo') return '';
    /* La sigla de un código asignado la armó la app desde el tipo: ya se sabe qué significa. */
    var asig = g.docs.filter(function (d) { return d._asignado && d.tipo && d.tipo !== 'Otro'; })[0];
    if (asig) return asig.tipo;
    var cuenta = {}, mejor = '';
    g.docs.forEach(function (d) {
      var w = (String(d.nombre || '').match(/^[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/) || [''])[0];
      if (!w || D.normTxt(w).charAt(0) !== g.sigla.charAt(0).toLowerCase()) return;
      w = w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      cuenta[w] = (cuenta[w] || 0) + 1;
      if (!mejor || cuenta[w] > cuenta[mejor]) mejor = w;
    });
    return mejor;
  }

  /* Antes de revisar el lote: las siglas de los códigos que nadie definió todavía. Se dice
     una vez por droguería qué significan y si son una categoría de documentos o un área;
     lo que quede en blanco no frena nada, el documento se guarda con su código tal cual. */
  function siglasPanel(drafts, next) {
    var porSigla = {};
    drafts.forEach(function (d) {
      (d._nuevas || []).forEach(function (n) {
        (porSigla[n.sigla] || (porSigla[n.sigla] = { sigla: n.sigla, k: n.k, docs: [] })).docs.push(d);
      });
    });
    var grupos = Object.keys(porSigla).sort().map(function (k) { return porSigla[k]; });
    /* Categorías en las que Claude ubicó documentos y que la droguería todavía no tiene. */
    var porCat = {};
    drafts.forEach(function (d) { if (d._criterioNuevo) (porCat[d._criterioNuevo] || (porCat[d._criterioNuevo] = [])).push(d); });
    var cats = Object.keys(porCat).sort();
    if (!grupos.length && !cats.length) return next();
    var tituloSiglas = grupos.length === 1 ? 'Una sigla nueva en los códigos' : grupos.length + ' siglas nuevas en los códigos';
    var tituloCats = cats.length === 1 ? 'Una categoría nueva' : cats.length + ' categorías nuevas';
    var m = UI.dialog({
      title: grupos.length && cats.length ? 'Categorías y siglas nuevas' : cats.length ? tituloCats : tituloSiglas, wide: true,
      body:
        (cats.length ? '<p class="dialog-note">Claude ubicó estos documentos en categorías que la droguería todavía no tiene. Las marcadas se suman a los criterios de clasificación; las desmarcadas quedan en «Otros».</p>' +
          '<div class="rv-list">' + cats.map(function (c, i) {
            return '<label class="rv-card cat-row"><input type="checkbox" class="cat-ok" data-c="' + i + '" checked> <b>' + UI.esc(c) + '</b> <small>' +
              porCat[c].length + ' documento(s) · ' + UI.esc(porCat[c].slice(0, 3).map(function (d) { return d.nombre || d._fileName || ''; }).join(' · ')) + '</small></label>';
          }).join('') + '</div>' : '') +
        (grupos.length ? '<p class="dialog-note">Estas siglas no son de las que la app ya conoce. Escribe qué significan y si nombran una categoría de documentos o un área: quedan guardadas para esta droguería. Las que dejes en blanco no se cambian; el documento se guarda con su código tal cual.</p>' : '') +
        '<div class="rv-list">' + grupos.map(function (g, i) {
          var sug = sugerirSigla(g);
          return '<div class="rv-card sg-row" data-i="' + i + '">' +
            '<div class="sg-head"><b class="mono">' + UI.esc(g.sigla) + '</b><small>' + g.docs.length + ' documento(s) · ' +
              UI.esc(g.docs.slice(0, 3).map(function (d) { return d.codigo + ' ' + (d.nombre || d._fileName || ''); }).join(' · ')) + '</small></div>' +
            '<div class="grid-2">' +
              '<div class="field"><label>Significado</label><input class="inp sg-s" value="' + UI.esc(sug) + '" placeholder="' + (g.k === 'tipo' ? 'ej. Programa' : 'ej. Dirección Técnica') + '">' +
                (sug ? '<div class="hint">Sugerido por los documentos.</div>' : '') + '</div>' +
              '<div class="field"><label>Es</label><select class="inp sg-k">' +
                '<option value="tipo"' + (g.k === 'tipo' ? ' selected' : '') + '>Categoría de documentos</option>' +
                '<option value="area"' + (g.k === 'area' ? ' selected' : '') + '>Área</option></select></div>' +
            '</div></div>';
        }).join('') + '</div>',
      footer: '<button class="btn btn-ghost" id="sg_skip">Omitir</button><button class="btn btn-primary" id="sg_save">Guardar y continuar</button>',
      onMount: function (root) {
        root.querySelector('#sg_skip').onclick = function () { m.close(); next(); };
        root.querySelector('#sg_save').onclick = function () {
          var nuevas = {};
          Array.prototype.forEach.call(root.querySelectorAll('.sg-row'), function (r) {
            var s = r.querySelector('.sg-s').value.trim().slice(0, 60);
            if (s) nuevas[grupos[+r.dataset.i].sigla] = { s: s, k: r.querySelector('.sg-k').value };
          });
          var aceptadas = cats.filter(function (c, i) { return root.querySelector('.cat-ok[data-c="' + i + '"]').checked; });
          m.close();
          var dg = dgActual();
          if ((Object.keys(nuevas).length || aceptadas.length) && dg && dg.id) {
            /* Una categoría nueva solo si ningún criterio existente ya la nombra. */
            var criterios = (dg.criterios || D.CRITERIOS_DEFAULT).slice();
            aceptadas.forEach(function (c) { if (D.criterioDeDoc({ tipo: singular(c) }, criterios) === D.MISC_LABEL) criterios.push(c); });
            Object.keys(nuevas).forEach(function (sg) {
              var n = nuevas[sg];
              if (n.k === 'tipo' && D.criterioDeDoc({ tipo: n.s }, criterios) === D.MISC_LABEL) criterios.push(n.s);
            });
            dg = Object.assign({}, dg, { siglas: Object.assign({}, dg.siglas, nuevas), criterios: criterios });
            global.BPAPLUS.store.save('droguerias', dg).catch(function () {});   // save() ya avisa del fallo
            var siglas = siglasDe(dg);
            drafts.forEach(function (d) { aplicarSiglas(d, siglas); });
          }
          next();
        };
      }
    });
  }

  /* ------------------------------ Revisión antes de guardar ------------------------------ */
  /* Normaliza un código para comparar (mismo documento aunque venga de
     carpetas distintas, ej. "POE 026" vs "poe-026") */
  function normCodigo(c) { return D.normTxt(c || '').replace(/[^a-z0-9]/g, ''); }

  /* Por qué una ficha necesita ojo humano. Cadena vacía = lista para guardar. */
  function revisionPendiente(d) {
    if (!isStandardCode(d.codigo)) return 'Sin código — escribilo como figura en el documento. Si no tiene, asignale uno que no use otro documento.';
    if (d._asignado) return 'No se encontró su código: la app le asignó el siguiente libre. Confírmalo o escribe el que figura en el documento.';
    if (d._origen === 'texto' && d._nuevas && d._nuevas.length) return 'Código leído dentro del documento, con siglas que no se conocen — confirmá que sea el suyo.';
    if (!String(d.nombre || '').trim()) return 'Sin nombre — escribilo.';
    if (d._duda) return 'Claude pide confirmar: ' + d._duda;
    if (d._ia) return 'Completado por el modelo local del navegador — confirmá los datos.';
    return '';
  }
  /* De dónde salió cada dato: quien revisa 46 fichas necesita saber en cuál confiar. */
  function procedencia(d) {
    var bits = [d._via === 'claude' ? 'clasificado por Claude' : 'clasificado por reglas locales',
      d._asignado ? 'código asignado por la app'
      : d._origen === 'nombre' ? 'código del nombre del archivo'
      : d._origen === 'texto' ? 'código leído dentro del documento'
      : d._origen === 'ia' ? 'código sugerido por el modelo local'
      : 'sin código detectado'];
    if (d.rev) bits.push('próxima revisión leída');
    if (d.version > 1) bits.push('versión ' + d.version + ' leída');
    var sig = significado(d.codigo); if (sig) bits.push(sig);
    if (d._mergedFrom && d._mergedFrom.length > 1) bits.push('fusionado de ' + d._mergedFrom.length + ' duplicados');
    return bits.join(' · ');
  }

  function reviewPanel(drafts, onImport, existingDocs) {
    existingDocs = existingDocs || [];
    var existingByCode = {}, existingBySource = {}, claimedExisting = {};
    existingDocs.forEach(function (d) {
      var key = normCodigo(d.codigo); if (key) existingByCode[key] = d;
      if (d.sourceId) existingBySource[d.sourceId] = d;
    });

    var TYPES = ['POE', 'Formato', 'Registro', 'Instructivo', 'Manual', 'Otro'];
    var ROLES = [{ v: 'controlado', l: 'Documento controlado' }, { v: 'plantilla', l: 'Plantilla vacía' }, { v: 'registro', l: 'Formato llenado' }];

    /* Una ficha por documento: el resumen se lee de un vistazo y los campos solo
       se despliegan si hacen falta (<details> nativo, sin JS de acordeón). */
    function cardHtml(d, i) {
      var codeKey = normCodigo(d.codigo), match = existingBySource[d.sourceId];
      if (!match && codeKey && existingByCode[codeKey] && !claimedExisting[existingByCode[codeKey].id]) match = existingByCode[codeKey];
      if (match) claimedExisting[match.id] = true;
      /* Actualizar una ficha cambia su archivo, no cómo está clasificada: tipo, uso y área
         vienen de la ficha (el escaneo solo los adivina). La fecha también, si el archivo
         no trae vigencia (`rev` vacío = no se leyó). */
      if (match) d = Object.assign({}, d, {
        tipo: match.tipo || d.tipo, role: match.role || d.role, area: match.area || d.area, rev: d.rev || match.rev || ''
      });
      var aviso = revisionPendiente(d);
      var estado = aviso ? 'revisar' : match ? 'actualiza' : 'nuevo';
      var etiqueta = aviso ? 'Revisar' : match ? 'Actualiza el existente' : 'Nuevo';
      var role = d.role || (d.tipo === 'Formato' ? 'plantilla' : 'controlado');
      return '<details class="rv-card ' + estado + '"' + (aviso ? ' open' : '') +
          ' data-i="' + i + '" data-existing="' + (match ? match.id : '') + '">' +
        '<summary class="rv-sum">' +
          '<span class="rv-dot ' + estado + '"></span>' +
          '<span class="rv-sum-txt">' +
            '<span class="rv-sum-top"><b class="mono">' + UI.esc(d.codigo || 'sin código') + '</b>' +
              '<span class="rv-sum-name">' + UI.esc(d.nombre || d._fileName || '') + '</span></span>' +
            '<small class="rv-sum-meta">' + UI.esc(d.tipo + ' · ' + (d.area || 'Almacén') + ' · v' + d.version) +
              (d._folderName ? UI.esc(' · ' + d._folderName) : '') + '</small>' +
          '</span>' +
          '<span class="rv-badge ' + estado + '">' + etiqueta + '</span>' +
          '<span class="rv-chev">' + UI.icon('chevron', 15) + '</span>' +
        '</summary>' +
        '<div class="rv-fields">' +
          (aviso ? '<div class="rv-aviso">' + UI.esc(aviso) + '</div>' : '') +
          '<div class="rv-origen">' + UI.esc(d._fileName || '') + ' — ' + UI.esc(procedencia(d)) + '</div>' +
          '<div class="grid-2">' +
            '<div class="field"><label>Código</label><input class="inp mono rv-codigo" value="' + UI.esc(d.codigo) + '" placeholder="Siglas y número"></div>' +
            '<div class="field"><label>Tipo</label><select class="inp rv-tipo">' +
              opciones(TYPES, 'tipo', d.tipo).map(function (t) { return '<option' + (t === d.tipo ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
          '</div>' +
          '<div class="field"><label>Nombre</label><input class="inp rv-nombre" value="' + UI.esc(d.nombre) + '" placeholder="Nombre del documento"></div>' +
          '<div class="grid-2">' +
            '<div class="field"><label>Uso del archivo</label><select class="inp rv-role">' +
              ROLES.map(function (r) { return '<option value="' + r.v + '"' + (r.v === role ? ' selected' : '') + '>' + r.l + '</option>'; }).join('') + '</select></div>' +
            '<div class="field"><label>Área</label><input class="inp rv-area" value="' + UI.esc(d.area || 'Almacén') + '" placeholder="Área"></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="field"><label>Versión</label><input class="inp mono rv-version" type="number" min="1" value="' + UI.esc(d.version) + '"></div>' +
            '<div class="field"><label>Próxima revisión / vencimiento</label><input class="inp rv-rev" type="date" value="' + UI.esc(d.rev) + '"></div>' +
          '</div>' +
          '<button class="link-btn rv-rm" type="button" data-rm>' + UI.icon('trash', 14) + ' Quitar del lote</button>' +
        '</div>' +
      '</details>';
    }

    var pendientes = [], listos = [];
    drafts.forEach(function (d, i) { (revisionPendiente(d) ? pendientes : listos).push(cardHtml(d, i)); });

    var m = UI.dialog({
      title: 'Revisar ' + drafts.length + ' documento(s)', wide: true,
      body:
        '<div class="rv-resumen">' +
          '<span class="rv-resumen-n">' + listos.length + '</span> listos para guardar' +
          (pendientes.length ? ' · <span class="rv-resumen-n warn">' + pendientes.length + '</span> necesitan un dato' : '') +
        '</div>' +
        '<p class="dialog-note">Cada archivo seleccionado se revisa y conserva como documento.</p>' +
        (pendientes.length
          ? '<div class="section-title">Necesitan tu revisión <span class="section-count">' + pendientes.length + '</span></div>' +
            '<div class="rv-list">' + pendientes.join('') + '</div>'
          : '') +
        (listos.length
          ? '<details class="rv-group"' + (pendientes.length ? '' : ' open') + '>' +
              '<summary class="rv-group-sum">Listos para guardar <span class="section-count">' + listos.length + '</span> — ábrelo solo si quieres corregir algo</summary>' +
              '<div class="rv-list">' + listos.join('') + '</div>' +
            '</details>'
          : ''),
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="rv_save">Guardar ' + drafts.length + ' en Documentos</button>',
      onMount: function (root) {
        var save = root.querySelector('#rv_save');
        function recount() {
          var n = root.querySelectorAll('.rv-card').length;
          save.disabled = !n; save.textContent = 'Guardar ' + n + ' en Documentos';
        }
        root.querySelector('.dialog-body').addEventListener('click', function (e) {
          var b = e.target.closest('[data-rm]');
          if (b) { e.preventDefault(); b.closest('.rv-card').remove(); recount(); }
        });
        save.onclick = function () {
          var invalid = null, motivo = '', vistos = {};
          function marcar(r, texto) { if (!invalid) { invalid = r; motivo = texto; } return null; }
          var results = Array.prototype.map.call(root.querySelectorAll('.rv-card'), function (r) {
            var d = drafts[+r.dataset.i];
            var vNum = parseInt(r.querySelector('.rv-version').value.trim(), 10);
            var code = normalizeCode(r.querySelector('.rv-codigo').value);
            if (!isStandardCode(code)) return marcar(r, 'Falta el código: siglas y número, como figura en el documento.');
            /* Un código es de un solo documento: repetirlo es cómo 19 formatos terminaron con el del
               ejemplo. Los formatos llenados sí llevan el código de su plantilla. */
            if (r.querySelector('.rv-role').value !== 'registro') {
              var otro = existingByCode[normCodigo(code)];
              if (vistos[code]) return marcar(r, code + ' está dos veces en el lote. Cada documento lleva su propio código; si es el mismo, quita uno.');
              if (otro && otro.id !== r.dataset.existing) return marcar(r, code + ' ya es el código de «' + otro.nombre + '». Cada documento lleva el suyo.');
              vistos[code] = true;
            }
            return Object.assign({}, d, {
              codigo: code,
              nombre: r.querySelector('.rv-nombre').value.trim() || d.nombre,
              tipo: r.querySelector('.rv-tipo').value,
              role: r.querySelector('.rv-role').value,
              area: r.querySelector('.rv-area').value.trim() || 'Almacén',
              version: isNaN(vNum) ? 1 : vNum,
              rev: r.querySelector('.rv-rev').value || D.isoDesdeHoy(365),
              existingId: r.dataset.existing || null
            });
          });
          if (invalid) {
            var group = invalid.closest('.rv-group'); if (group) group.open = true;
            invalid.open = true;
            if (invalid.scrollIntoView) invalid.scrollIntoView({ block: 'center' });
            invalid.querySelector('.rv-codigo').focus();
            UI.note(motivo, { duration: 8000 });
            return;
          }
          m.close();
          if (onImport) onImport(results.filter(Boolean));
        };
      }
    });
  }

  /* ------------------------------ Importar cronograma ------------------------------ */
  function cronogramaPanel(onImport, existingCaps, existingInspecciones, kindHint) {
      var esInsp = kindHint === 'inspecciones';
      var m = UI.dialog({
        title: esInsp ? 'Importar cronograma de autoinspecciones' : 'Importar cronograma', wide: true,
        body:
          '<p class="dialog-note">' + (esInsp
            ? 'Se leen las áreas y sus fechas programadas. Si la hoja mezcla capacitaciones y autoinspecciones, se importan ambas.'
            : 'Se leen temas, áreas y fechas. Si la hoja mezcla capacitaciones y autoinspecciones, se importan ambas.') +
          ' Sirve Excel, Word, PDF, texto o una foto del cronograma; con internet lo lee Claude.</p>' +
          '<div class="field"><label for="cr_file">Archivos del dispositivo</label><input class="inp" id="cr_file" type="file" multiple accept=".xlsx,.xls,.xlsm,.ods,.csv,.docx,.pdf,.txt,image/*"></div>' +
          '<div class="section-title">O seleccionar desde Google Drive</div>' +
          '<div class="field"><label for="cr_q">Archivo (URL, ID o nombre)</label><input class="inp" id="cr_q" value="CRONOGRAMA" placeholder="REGISTRO 005 CRONOGRAMA..."></div>' +
          '<button class="btn btn-ghost btn-sm" id="cr_go" type="button">' + UI.icon('search', 14) + ' Buscar</button>' +
          '<div id="cr_results" style="margin-top:14px"></div>',
        footer: '<button class="btn btn-ghost" data-close>Cerrar</button>',
        onMount: function (root) {
          function render(files) {
            var box = root.querySelector('#cr_results');
            files = files.filter(function (file) { return file.mimeType !== FOLDER_TYPE; });
            box.innerHTML = files.length ? '<div class="list">' + files.map(function (file, i) {
              return '<button class="drive-pick" data-cr-pick="' + i + '"><span class="drive-pick-name">' + UI.esc(file.name) + '</span>' +
                '<span class="drive-pick-date">Analizar</span></button>';
            }).join('') + '</div>' : '<div class="row-empty">No se encontraron archivos.</div>';
            box.querySelectorAll('[data-cr-pick]').forEach(function (button) {
              button.onclick = function () {
                var file = files[+button.dataset.crPick];
                box.innerHTML = '<div class="row-empty">Analizando ' + UI.esc(file.name) + '…</div>';
                analizarCronograma(file, kindHint).then(function (drafts) {
                  m.close(); reviewCronograma(drafts, onImport, existingCaps, existingInspecciones);
                }).catch(function (error) { box.innerHTML = '<div class="row-empty">Error: ' + UI.esc(error.message || error) + '</div>'; });
              };
            });
          }
          root.querySelector('#cr_file').onchange = function (event) {
            var files = localFiles(event.target.files, true), box = root.querySelector('#cr_results');
            if (!files.length) { box.innerHTML = '<div class="row-empty">Selecciona un archivo.</div>'; return; }
            box.innerHTML = '<div class="row-empty">Analizando ' + UI.esc(files.map(function (f) { return f.name; }).join(', ')) + '…</div>';
            /* Varios cronogramas van a una sola revisión; reviewCronograma ya quita repetidos. */
            Promise.all(files.map(function (file) { return analizarCronograma(file, kindHint); })).then(function (all) {
              var drafts = { capacitaciones: [], inspecciones: [], via: 'claude', aviso: '' };
              all.forEach(function (d) {
                drafts.capacitaciones = drafts.capacitaciones.concat(d.capacitaciones || []); drafts.inspecciones = drafts.inspecciones.concat(d.inspecciones || []);
                if (d.via !== 'claude') drafts.via = 'local';
                if (d.aviso && drafts.aviso.indexOf(d.aviso) < 0) drafts.aviso += (drafts.aviso ? ' ' : '') + d.aviso;
              });
              m.close(); reviewCronograma(drafts, onImport, existingCaps, existingInspecciones);
            }).catch(function (error) { box.innerHTML = '<div class="row-empty">Error: ' + UI.esc(error.message || error) + '</div>'; });
          };
          root.querySelector('#cr_go').onclick = function () {
            withAuth(function () {
              var box = root.querySelector('#cr_results'); box.innerHTML = '<div class="row-empty">Buscando…</div>';
              var query = root.querySelector('#cr_q').value.trim(), id = extractIdFromUrl(query);
              (id ? fileMeta(id).then(function (file) { return [file]; }) : searchFiles(query, 30, true))
                .then(render).catch(function (error) { box.innerHTML = '<div class="row-empty">Error: ' + UI.esc(error.message || error) + '</div>'; });
            });
          };
        }
      });
  }

  function uniqueBy(items, keyOf) {
    var seen = {};
    return items.filter(function (item) { var key = keyOf(item); if (!key || seen[key]) return false; seen[key] = true; return true; });
  }

  function reviewCronograma(drafts, onImport, existingCaps, existingInspecciones) {
    function capKey(c) { return D.normTxt((c.tema || '') + '|' + (c.area || '') + '|' + (c.fecha || '')); }
    function inspKey(i) { return D.normTxt((i.area || '') + '|' + (i.prog || '')); }
    var caps = uniqueBy(drafts.capacitaciones || [], capKey), inspecciones = uniqueBy(drafts.inspecciones || [], inspKey);
    var capsExisting = {}, inspExisting = {};
    (existingCaps || []).forEach(function (c) { capsExisting[capKey(c)] = c; });
    (existingInspecciones || []).forEach(function (i) { inspExisting[inspKey(i)] = i; });

    function capRow(c, i) {
      var existing = capsExisting[capKey(c)];
      return '<div class="mini-row drive-row cron-cap" data-i="' + i + '" data-existing="' + (existing ? existing.id : '') + '">' +
        '<input class="inp cr-tema" value="' + UI.esc(c.tema) + '" placeholder="Tema">' +
        '<input class="inp cr-area" value="' + UI.esc(c.area) + '" placeholder="Área">' +
        '<input class="inp cr-frec" value="' + UI.esc(c.frec) + '" placeholder="Frecuencia" style="max-width:120px">' +
        '<input class="inp cr-fecha" type="date" value="' + UI.esc(c.fecha) + '" style="max-width:150px">' +
        '<button class="icon-btn del" type="button" data-rm aria-label="Quitar">' + UI.icon('x', 16) + '</button></div>';
    }
    function inspRow(i, index) {
      var existing = inspExisting[inspKey(i)];
      return '<div class="mini-row drive-row cron-insp" data-i="' + index + '" data-existing="' + (existing ? existing.id : '') + '">' +
        '<input class="inp cr-area" value="' + UI.esc(i.area) + '" placeholder="Área">' +
        '<input class="inp cr-fecha" type="date" value="' + UI.esc(i.prog) + '" style="max-width:150px">' +
        '<button class="icon-btn del" type="button" data-rm aria-label="Quitar">' + UI.icon('x', 16) + '</button></div>';
    }
    var m = UI.dialog({
      title: 'Revisar cronograma', wide: true, pagina: true,
      body: '<p class="dialog-note">' + (drafts.via === 'claude' ? 'Leído por Claude. ' : '') + UI.esc(drafts.aviso || '') +
        ' Revisa temas, áreas y fechas antes de guardar.</p>' +
        '<div class="section-title">Capacitaciones (' + caps.length + ')</div><div id="cr_caps">' + (caps.map(capRow).join('') || '<div class="row-empty">No detectadas.</div>') + '</div>' +
        '<div class="section-title">Autoinspecciones (' + inspecciones.length + ')</div><div id="cr_insp">' + (inspecciones.map(inspRow).join('') || '<div class="row-empty">No detectadas.</div>') + '</div>',
      footer: '<button class="btn btn-ghost" data-close>Cancelar</button><button class="btn btn-primary" id="cr_save">Guardar cronograma</button>',
      onMount: function (root) {
        root.onclick = function (event) { var button = event.target.closest('[data-rm]'); if (button) button.closest('.drive-row').remove(); };
        root.querySelector('#cr_save').onclick = function () {
          var out = { capacitaciones: [], inspecciones: [] };
          root.querySelectorAll('.cron-cap').forEach(function (row) {
            var source = caps[+row.dataset.i];
            out.capacitaciones.push(Object.assign({}, source, {
              tema: row.querySelector('.cr-tema').value.trim(), area: row.querySelector('.cr-area').value.trim() || 'Almacén',
              frec: row.querySelector('.cr-frec').value.trim() || 'Anual', fecha: row.querySelector('.cr-fecha').value || D.isoHoy(),
              existingId: row.dataset.existing || null
            }));
          });
          root.querySelectorAll('.cron-insp').forEach(function (row) {
            var source = inspecciones[+row.dataset.i];
            out.inspecciones.push(Object.assign({}, source, {
              area: row.querySelector('.cr-area').value.trim() || 'Almacén general', prog: row.querySelector('.cr-fecha').value || D.isoHoy(),
              existingId: row.dataset.existing || null
            }));
          });
          m.close(); if (onImport) onImport(out);
        };
      }
    });
  }

  /* ------------------------------ Vincular un documento existente ------------------------------ */
  function linkPanel(doc, onLinked) {
    withAuth(function () {
      var m = UI.dialog({
        title: 'Vincular a Google Drive',
        body:
          '<div class="field"><label for="lk_q">Buscar archivo por nombre</label><input class="inp" id="lk_q" value="' + UI.esc(doc.codigo || '') + '"></div>' +
          '<button class="btn btn-ghost btn-sm" id="lk_go" type="button">' + UI.icon('search', 14) + ' Buscar</button>' +
          '<div id="lk_results" style="margin-top:12px"></div>',
        footer: '<button class="btn btn-ghost" data-close>Cerrar</button>',
        onMount: function (root) {
          function search() {
            var box = root.querySelector('#lk_results'); box.innerHTML = '<div class="row-empty">Buscando…</div>';
            searchFiles(root.querySelector('#lk_q').value.trim(), 15).then(function (files) {
              box.innerHTML = files.length ? '<div class="list">' + files.map(function (f, i) {
                return '<div class="row-foot" style="padding:8px 0;border-bottom:1px solid var(--border)"><span class="row-plain" style="flex:1">' + UI.esc(f.name) + '</span>' +
                  '<button class="link-btn" data-pick="' + i + '">Vincular</button></div>';
              }).join('') + '</div>' : '<div class="row-empty">Sin resultados.</div>';
              box.querySelectorAll('[data-pick]').forEach(function (btn) {
                btn.onclick = function () {
                  var f = files[+btn.dataset.pick];
                  onLinked({ driveFileId: f.id, driveUrl: f.webViewLink || ('https://drive.google.com/file/d/' + f.id + '/view') });
                  m.close(); UI.note('Documento vinculado a Drive');
                };
              });
            });
          }
          root.querySelector('#lk_go').onclick = search;
          search();
        }
      });
    });
  }

  /* ----- Núcleo en Rust (js/nucleo.js) -----
     Códigos del escaneo y lector del cronograma: Rust si ya cargó; si no, o si un valor no
     viaja, la versión JS de arriba (…Js). Dan lo mismo: rust/ra/fase6-rs (rust-anything gate).
     A Rust van solo los campos que lee cada función, nunca el archivo (File) ni el borrador entero. */
  function rust(f, args) { return D.rust ? D.rust(f, args) : undefined; }
  function o(r, js) { return r === undefined ? js() : r; }
  function campos(x, ks) { var c = {}; ks.forEach(function (k) { if (x[k] !== undefined) c[k] = x[k]; }); return c; }
  function normalizeCode(v) { return o(rust('normalizeCode', [v]), function () { return normalizeCodeJs(v); }); }
  function isStandardCode(v) { return o(rust('isStandardCode', [v]), function () { return isStandardCodeJs(v); }); }
  function codigoFromName(n) { return o(rust('codigoFromName', [n]), function () { return codigoFromNameJs(n); }); }
  function codigoFlexible(n, sg) { return o(rust('codigoFlexible', [n, sg]), function () { return codigoFlexibleJs(n, sg); }); }
  function leerCodigo(c, sg) { sg = sg || siglasDe(); return o(rust('leerCodigo', [c, sg]), function () { return leerCodigoJs(c, sg); }); }
  function versionFromName(n) { return o(rust('versionFromName', [n]), function () { return versionFromNameJs(n); }); }
  function versionEnTexto(t, c) { return o(rust('versionEnTexto', [t, c]), function () { return versionEnTextoJs(t, c); }); }
  function finVigencia(t) { return o(rust('finVigencia', [t]), function () { return finVigenciaJs(t); }); }
  function parseFechaTexto(s) { return o(rust('parseFechaTexto', [s]), function () { return parseFechaTextoJs(s); }); }
  function tipoFromName(n, sg, cr) { return o(rust('tipoFromName', [n, sg, cr]), function () { return tipoFromNameJs(n, sg, cr); }); }
  function areaFromName(n, sg) { return o(rust('areaFromName', [n, sg]), function () { return areaFromNameJs(n, sg); }); }
  function standardName(doc, file, role, version) {
    var r = rust('standardName', [campos(doc, ['codigo', 'fecha', 'nombre', 'version']), file.name, role, version, Date.now()]);
    return o(r, function () { return standardNameJs(doc, file, role, version); });
  }
  /* Rust devuelve los borradores con su código; aquí se copian a los originales (el escaneo los
     sigue usando). Un borrador que ya tenía código vuelve sin `role`: no se toca. */
  function asignarCodigos(drafts, existentes, siglas) {
    var r = Array.isArray(drafts) && Array.isArray(existentes) && siglas ? rust('asignarCodigos', [
      drafts.map(function (d) { return campos(d, ['codigo', 'sourceId', 'tipo', 'area', '_sigla', '_lleno']); }),
      existentes.map(function (e) { return campos(e, ['codigo', 'sourceId', 'tipo']); }), siglas]) : undefined;
    if (r === undefined) return asignarCodigosJs(drafts, existentes, siglas);
    r.forEach(function (n, i) {
      if (!('role' in n)) return;
      ['codigo', '_asignado', 'tipo', 'area', 'role', '_nuevas'].forEach(function (k) { if (k in n) drafts[i][k] = n[k]; else if (k === '_nuevas') delete drafts[i][k]; });
    });
    return drafts;
  }
  function analizarFilasCronograma(rows, file, kindHint) {
    var ok = Array.isArray(rows) && rows.every(function (r) { return !r || Array.isArray(r); }) && typeof file.id === 'string';
    var r = ok ? rust('analizarFilasCronograma', [rows, campos(file, ['id', 'name', 'webViewLink']), kindHint]) : undefined;
    return o(r, function () { return analizarFilasCronogramaJs(rows, file, kindHint); });
  }

  global.BPAPLUS = global.BPAPLUS || {};
  global.BPAPLUS.drive = {
    importPanel: importPanel, reviewPanel: reviewPanel, cronogramaPanel: cronogramaPanel,
    analizarCronograma: analizarCronograma, analizarFilasCronograma: analizarFilasCronograma, parseFechaTexto: parseFechaTexto,
    codigoFromName: codigoFromName, normalizeCode: normalizeCode, isStandardCode: isStandardCode,
    nombreFromFile: nombreFromFile, versionFromName: versionFromName, versionEnTexto: versionEnTexto, finVigencia: finVigencia, textoDeXml: textoDeXml,
    SIGLAS_BASE: SIGLAS_BASE, siglasDe: siglasDe, leerCodigo: leerCodigo, significado: significado, opciones: opciones, siglasPanel: siglasPanel,
    standardName: standardName, tipoFromName: tipoFromName, localFiles: localFiles, leerFormato: leerFormato,
    codigoFlexible: codigoFlexible, areaFromName: areaFromName, asignarCodigos: asignarCodigos, tomarDeClaude: tomarDeClaude,
    prepareUpload: appFolder, subirArchivo: subirArchivo, storeFile: storeFile, ponerVigente: ponerVigente, storeMaterial: storeMaterial,
    storeFiles: storeFiles, archivos: archivos, sinArchivo: sinArchivo, renombrarArchivos: renombrarArchivos,
    materialEvaluacion: materialEvaluacion, previewStored: previewStored, downloadStored: downloadStored, descargarZip: descargarZip,
    exportarFormato: exportarFormato, camposRequeridos: camposRequeridos, programaAnual: programaAnual, llenarPrograma: llenarPrograma,
    deleteStored: deleteStored, filePanel: filePanel,
    linkPanel: linkPanel, carpetasSentinel: carpetasSentinel
  };
})(window);
