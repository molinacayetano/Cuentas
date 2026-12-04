// Lectura de extractos CSV, Excel y PDF. Todo se lee en el aparato; nada se envía fuera.
(function (CH) {
  'use strict';

  var MESES = { ENE: 1, FEB: 2, MAR: 3, ABR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, SEP: 9, SET: 9, OCT: 10, NOV: 11, DIC: 12 };

  function fechaValida(a, m, d) {
    if (a < 100) a += 2000;
    var x = new Date(Date.UTC(a, m - 1, d));
    if (a < 1990 || a > 2100 || x.getUTCMonth() !== m - 1 || x.getUTCDate() !== d) return null;
    return x.toISOString().slice(0, 10);
  }

  CH.aFecha = function (v) {
    if (typeof v === 'number') { // fecha de Excel
      if (v < 33000 || v > 73000) return null;
      return new Date(Math.round((Math.floor(v) - 25569) * 86400000)).toISOString().slice(0, 10);
    }
    var t = CH.normalizar(v), m;
    if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return fechaValida(+m[1], +m[2], +m[3]);
    if ((m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})(?!\d)/))) return fechaValida(+m[3], +m[2], +m[1]);
    if ((m = t.match(/^(\d{1,2})[ -](?:DE )?([A-Z]{3})[A-Z]*\.?[ -](?:DE )?(\d{4}|\d{2})(?!\d)/)) && MESES[m[2]]) return fechaValida(+m[3], MESES[m[2]], +m[1]);
    return null;
  };

  // Devuelve céntimos, o null si no es un importe.
  CH.aImporte = function (v) {
    if (typeof v === 'number') return isFinite(v) ? Math.round(v * 100) : null;
    var t = String(v == null ? '' : v).replace(/EUR|€|\s| /gi, '').replace(/−/g, '-');
    if (!t) return null;
    var negativo = false;
    if (/^\(.*\)$/.test(t)) { negativo = true; t = t.slice(1, -1); }
    if (/-$/.test(t)) { negativo = true; t = t.slice(0, -1); }
    if (/^[+-]/.test(t)) { if (t[0] === '-') negativo = true; t = t.slice(1); }
    if (!/^\d[\d.,]*$|^[.,]\d+$/.test(t)) return null;
    var coma = t.lastIndexOf(','), punto = t.lastIndexOf('.'), decimal = '';
    if (coma >= 0 && punto >= 0) decimal = coma > punto ? ',' : '.';
    else if (coma >= 0) decimal = t.split(',').length === 2 ? ',' : '';
    else if (punto >= 0) decimal = /^\d{1,3}(\.\d{3})+$/.test(t) ? '' : (t.split('.').length === 2 ? '.' : '');
    if (decimal) {
      var i = t.lastIndexOf(decimal);
      t = t.slice(0, i).replace(/[.,]/g, '') + '.' + t.slice(i + 1);
    } else t = t.replace(/[.,]/g, '');
    var n = Math.round(parseFloat(t) * 100);
    if (!isFinite(n)) return null;
    return negativo ? -n : n;
  };

  CH.decodificar = function (buffer) {
    var bytes = new Uint8Array(buffer);
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { return new TextDecoder('windows-1252').decode(bytes); }
  };

  function partirCSV(texto, sep) {
    var filas = [], fila = [], campo = '', comillas = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto[i];
      if (comillas) {
        if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; }
        else campo += c;
      } else if (c === '"' && campo.trim() === '') { comillas = true; campo = ''; }
      else if (c === sep) { fila.push(campo.trim()); campo = ''; }
      else if (c === '\n') { fila.push(campo.trim()); filas.push(fila); fila = []; campo = ''; }
      else if (c !== '\r') campo += c;
    }
    if (campo || fila.length) { fila.push(campo.trim()); filas.push(fila); }
    return filas.filter(function (f) { return f.some(function (x) { return x !== ''; }); });
  }

  // Prueba varios separadores y se queda con el que da más movimientos.
  CH.leerCSV = function (texto) {
    var mejor = null;
    [';', '\t', ',', '|'].forEach(function (sep) {
      var filas = partirCSV(texto.replace(/^﻿/, ''), sep);
      var a = CH.analizarTabla(filas);
      var ancho = filas.filter(function (f) { return f.length > 2; }).length;
      var nota = a.movs.length * 1000 + ancho;
      if (!mejor || nota > mejor.nota) mejor = { nota: nota, filas: filas, analisis: a };
    });
    return mejor;
  };

  function buscarColumnas(filas) {
    for (var i = 0; i < Math.min(filas.length, 40); i++) {
      var cab = filas[i].map(CH.normalizar);
      var mapa = { cabecera: i, fecha: -1, conceptos: [], importe: -1, cargo: -1, abono: -1, saldo: -1 };
      var fechaValor = -1;
      cab.forEach(function (c, j) {
        if (!c || c.length > 40) return;
        if (/FECHA|^F\. ?(VALOR|OPER)|^DIA$/.test(c)) {
          if (/VALOR/.test(c)) fechaValor = j; else if (mapa.fecha < 0) mapa.fecha = j;
        } else if (/SALDO|DISPONIBLE/.test(c)) { if (mapa.saldo < 0) mapa.saldo = j; }
        else if (/CONCEPTO|DESCRIPCION|COMERCIO|DETALLE|ESTABLECIMIENTO|OBSERVACIONES|BENEFICIARIO|^MOVIMIENTOS?$/.test(c)) mapa.conceptos.push(j);
        else if (/IMPORTE|CANTIDAD|MONTO|^EUROS?$/.test(c)) { if (mapa.importe < 0) mapa.importe = j; }
        else if (/CARGO|^DEBE$/.test(c)) mapa.cargo = j;
        else if (/ABONO|^HABER$|INGRESO/.test(c)) mapa.abono = j;
      });
      if (mapa.fecha < 0) mapa.fecha = fechaValor;
      if (mapa.fecha >= 0 && (mapa.importe >= 0 || mapa.cargo >= 0)) {
        mapa.conceptos = mapa.conceptos.slice(0, 2);
        return mapa;
      }
    }
    return null;
  }

  // Sin cabecera: se deduce por el contenido de cada columna.
  function adivinarColumnas(filas) {
    var ancho = filas.reduce(function (n, f) { return Math.max(n, f.length); }, 0);
    var info = [];
    for (var j = 0; j < ancho; j++) {
      var fechas = 0, importes = 0, letras = 0, total = 0;
      filas.forEach(function (f) {
        var v = f[j];
        if (v === undefined || v === '') return;
        total++;
        if (CH.aFecha(v)) fechas++;
        else if (CH.aImporte(v) !== null) importes++;
        else letras += String(v).length;
      });
      info.push({ j: j, fechas: fechas, importes: importes, letras: letras, total: total });
    }
    var f = info.slice().sort(function (a, b) { return b.fechas - a.fechas; })[0];
    if (!f || !f.fechas) return null;
    var nums = info.filter(function (x) { return x.j !== f.j && x.importes >= f.fechas * 0.8; });
    var texto = info.slice().sort(function (a, b) { return b.letras - a.letras; })[0];
    if (!nums.length || !texto.letras) return null;
    return { cabecera: -1, fecha: f.j, conceptos: [texto.j], importe: nums[0].j, cargo: -1, abono: -1, saldo: nums[1] ? nums[1].j : -1 };
  }

  CH.filasAMovimientos = function (filas, mapa) {
    var movs = [], descartadas = 0;
    filas.slice(mapa.cabecera + 1).forEach(function (f) {
      var fecha = CH.aFecha(f[mapa.fecha]);
      var importe = null;
      if (mapa.importe >= 0) importe = CH.aImporte(f[mapa.importe]);
      else {
        var cargo = mapa.cargo >= 0 ? CH.aImporte(f[mapa.cargo]) : null;
        var abono = mapa.abono >= 0 ? CH.aImporte(f[mapa.abono]) : null;
        if (cargo !== null || abono !== null) importe = Math.abs(abono || 0) - Math.abs(cargo || 0);
      }
      if (!fecha || !importe) { if (f.some(function (x) { return x !== ''; })) descartadas++; return; }
      var concepto = mapa.conceptos.map(function (j) { return String(f[j] == null ? '' : f[j]).trim(); })
        .filter(Boolean).join(' · ').replace(/\s+/g, ' ') || 'Sin concepto';
      var saldo = mapa.saldo >= 0 ? CH.aImporte(f[mapa.saldo]) : null;
      movs.push({ fecha: fecha, concepto: concepto, importe: importe, saldo: saldo });
    });
    return { movs: movs, descartadas: descartadas };
  };

  CH.analizarTabla = function (filas) {
    var mapa = buscarColumnas(filas) || adivinarColumnas(filas);
    if (!mapa) return { mapa: null, movs: [], descartadas: filas.length };
    var r = CH.filasAMovimientos(filas, mapa);
    return { mapa: mapa, movs: r.movs, descartadas: r.descartadas };
  };

  CH.leerExcel = function (buffer, XLSX) {
    var libro = XLSX.read(new Uint8Array(buffer), { type: 'array', raw: true });
    var mejor = null;
    libro.SheetNames.forEach(function (n) {
      var filas = XLSX.utils.sheet_to_json(libro.Sheets[n], { header: 1, raw: true, defval: '' });
      var a = CH.analizarTabla(filas);
      if (!mejor || a.movs.length > mejor.analisis.movs.length) mejor = { filas: filas, analisis: a };
    });
    return mejor;
  };

  // Del texto de un PDF, línea a línea: fecha, concepto, importe y quizá saldo.
  CH.lineasAMovimientos = function (lineas) {
    var FECHA = /^\s*(\d{1,2}[\/.-]\d{1,2}[\/.-](?:\d{4}|\d{2}))\s+(?:\d{1,2}[\/.-]\d{1,2}(?:[\/.-](?:\d{4}|\d{2}))?\s+)?/;
    var IMPORTE = /(?:^|\s)([+\-−]?\s?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}-?)(?:\s?(?:€|EUR))?(?=\s|$)/g;
    var movs = [];
    lineas.forEach(function (linea) {
      var f = linea.match(FECHA);
      if (!f) return;
      var resto = linea.slice(f[0].length), hallados = [], m;
      IMPORTE.lastIndex = 0;
      while ((m = IMPORTE.exec(resto))) hallados.push({ texto: m[1], pos: m.index });
      if (!hallados.length) return;
      var imp = hallados.length > 1 ? hallados[hallados.length - 2] : hallados[0];
      var sal = hallados.length > 1 ? hallados[hallados.length - 1] : null;
      var fecha = CH.aFecha(f[1]);
      var importe = CH.aImporte(imp.texto);
      if (!fecha || !importe) return;
      movs.push({ fecha: fecha, concepto: resto.slice(0, imp.pos).trim() || 'Sin concepto', importe: importe, saldo: sal ? CH.aImporte(sal.texto) : null, conSigno: /[-−+]/.test(imp.texto) });
    });
    deducirSignos(movs);
    return movs;
  };

  // Muchos PDF no ponen el signo. Si hay saldo, se deduce de cómo cambia.
  function deducirSignos(movs) {
    function probar(paso) {
      return movs.map(function (m, i) {
        var previo = movs[i + paso];
        if (!previo || m.saldo === null || previo.saldo === null) return null;
        var dif = m.saldo - previo.saldo;
        return Math.abs(dif) === Math.abs(m.importe) ? (dif < 0 ? -1 : 1) : null;
      });
    }
    var a = probar(-1), b = probar(1);
    var cuenta = function (v) { return v.filter(Boolean).length; };
    var signos = cuenta(a) >= cuenta(b) ? a : b;
    var hayAlguno = cuenta(signos) > 0;
    var traeSignos = movs.some(function (m) { return m.conSigno; });
    movs.forEach(function (m, i) {
      if (signos[i]) m.importe = Math.abs(m.importe) * signos[i];
      else if (!m.conSigno && (hayAlguno || !traeSignos)) m.duda = true;
      delete m.conSigno;
    });
  }

  CH.leerPDF = async function (buffer, pdfjs) {
    var doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise;
    var lineas = [];
    for (var n = 1; n <= doc.numPages; n++) {
      var contenido = await (await doc.getPage(n)).getTextContent();
      var trozos = contenido.items.filter(function (i) { return i.str && i.str.trim(); })
        .map(function (i) { return { t: i.str.trim(), x: i.transform[4], y: i.transform[5] }; })
        .sort(function (a, b) { return b.y - a.y || a.x - b.x; });
      var grupo = [], y = null;
      var cerrar = function () {
        if (grupo.length) lineas.push(grupo.sort(function (a, b) { return a.x - b.x; }).map(function (g) { return g.t; }).join(' '));
        grupo = [];
      };
      trozos.forEach(function (tr) {
        if (y !== null && Math.abs(tr.y - y) > 3) cerrar();
        if (!grupo.length) y = tr.y;
        grupo.push(tr);
      });
      cerrar();
    }
    return { lineas: lineas, movs: CH.lineasAMovimientos(lineas) };
  };

  function cargarScript(src) {
    return new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok;
      s.onerror = function () { mal(new Error('No he podido cargar el lector.')); };
      document.head.appendChild(s);
    });
  }
  var pdfjsCargado = null;

  // Devuelve { movs, filas, mapa, descartadas, tipo }.
  CH.leerArchivo = async function (archivo) {
    var nombre = archivo.name.toLowerCase();
    var buffer = await archivo.arrayBuffer();
    var inicio = new Uint8Array(buffer.slice(0, 4));
    if (/\.pdf$/.test(nombre) || String.fromCharCode.apply(null, inicio) === '%PDF') {
      if (!pdfjsCargado) {
        pdfjsCargado = await import(new URL('vendor/pdf.min.mjs', document.baseURI).href);
        pdfjsCargado.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href;
      }
      var p = await CH.leerPDF(buffer, pdfjsCargado);
      if (!p.lineas.length) throw new Error('Este PDF es como una foto y no tiene texto. Descargad el extracto en Excel o CSV desde el banco.');
      if (!p.movs.length) throw new Error('No he encontrado movimientos en este PDF. Probad a descargarlo en Excel o CSV.');
      return { tipo: 'pdf', movs: p.movs, filas: null, mapa: null, descartadas: 0 };
    }
    var res;
    if (/\.(xlsx|xls|xlsm|ods)$/.test(nombre)) {
      if (!globalThis.XLSX) await cargarScript('vendor/xlsx.full.min.js');
      res = CH.leerExcel(buffer, globalThis.XLSX);
    } else if (/\.(csv|txt|tsv)$/.test(nombre)) {
      res = CH.leerCSV(CH.decodificar(buffer));
    } else throw new Error('Solo sé leer PDF, Excel o CSV.');
    if (!res || !res.filas.length) throw new Error('El archivo está vacío.');
    return { tipo: 'tabla', movs: res.analisis.movs, filas: res.filas, mapa: res.analisis.mapa, descartadas: res.analisis.descartadas };
  };
})(globalThis.CH = globalThis.CH || {});
