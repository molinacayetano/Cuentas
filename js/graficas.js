// Quesito y río del dinero, dibujados en SVG.
(function (CH) {
  'use strict';

  CH.esc = function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  // items: [{ id, nombre, color, valor }]
  // minimo (opcional): parte mínima de la rueda para cada trozo, para poder pulsar los pequeños.
  CH.quesito = function (items, total, titulo, minimo) {
    var R = 78, C = 2 * Math.PI * R, acumulado = 0;
    var partes = items.map(function (it) { return it.valor / total; });
    if (minimo) {
      partes = partes.map(function (p) { return Math.max(p, minimo); });
      var suma = partes.reduce(function (s, p) { return s + p; }, 0);
      partes = partes.map(function (p) { return p / suma; });
    }
    var trozos = items.map(function (it, n) {
      var largo = partes[n] * C;
      var hueco = items.length > 1 ? Math.min(2, largo / 2) : 0;
      var s = '<circle class="trozo" data-accion="cat" data-id="' + CH.esc(it.id) + '" cx="110" cy="110" r="' + R + '" fill="none" stroke="' + it.color +
        '" stroke-width="52" stroke-dasharray="' + (largo - hueco).toFixed(2) + ' ' + (C - largo + hueco).toFixed(2) +
        '" stroke-dashoffset="' + (-acumulado).toFixed(2) + '" transform="rotate(-90 110 110)"><title>' + CH.esc(it.nombre) + ': ' + CH.euros(it.valor) + '</title></circle>';
      acumulado += largo;
      return s;
    }).join('');
    return '<svg class="quesito" viewBox="0 0 220 220" role="img" aria-label="Reparto de gastos">' + trozos +
      '<text x="110" y="102" class="q-titulo">' + CH.esc(titulo || 'Gastado') + '</text>' +
      '<text x="110" y="128" class="q-total">' + CH.euros(total, true) + '</text></svg>';
  };

  // El río: a la izquierda de dónde sale el dinero, a la derecha adónde va.
  CH.rio = function (entra, items, queda) {
    var destinos = items.slice();
    if (queda > 0) destinos.push({ id: null, nombre: 'Os queda', color: '#2E7D32', valor: queda });
    var origenes = [];
    if (entra > 0) origenes.push({ nombre: 'Ha entrado', color: '#2E7D32', valor: entra });
    if (queda < 0) origenes.push({ nombre: 'De antes', color: '#9A6B00', valor: -queda });
    var total = destinos.reduce(function (s, d) { return s + d.valor; }, 0);
    if (!total || !origenes.length) return '';
    var ALTO = 320, SEP = 6, FILA = 38;
    var y = 4;
    destinos.forEach(function (d) {
      d.h = Math.max(3, d.valor / total * ALTO);
      d.hueco = Math.max(d.h, FILA);
      d.y = y + (d.hueco - d.h) / 2;
      y += d.hueco + SEP;
    });
    var altura = y;
    var sumaH = destinos.reduce(function (s, d) { return s + d.h; }, 0);
    var arriba = (altura - sumaH) / 2, yo = arriba, k = 0;
    var sumaO = origenes.reduce(function (s, o) { return s + o.valor; }, 0);
    origenes.forEach(function (o) { o.y = k; o.h = o.valor / sumaO * sumaH; k += o.h; });
    var bandas = '', textos = '';
    destinos.forEach(function (d) {
      var a = yo, b = d.y;
      yo += d.h;
      var color = d.color;
      bandas += '<path d="M92 ' + a.toFixed(1) + ' C150 ' + a.toFixed(1) + ' 150 ' + b.toFixed(1) + ' 200 ' + b.toFixed(1) +
        ' L200 ' + (b + d.h).toFixed(1) + ' C150 ' + (b + d.h).toFixed(1) + ' 150 ' + (a + d.h).toFixed(1) + ' 92 ' + (a + d.h).toFixed(1) + ' Z" fill="' + color + '" opacity=".42"/>' +
        '<rect x="200" y="' + b.toFixed(1) + '" width="10" height="' + d.h.toFixed(1) + '" fill="' + color + '"/>';
      var cy = b + d.h / 2;
      textos += '<g' + (d.id ? ' data-accion="cat" data-id="' + CH.esc(d.id) + '" class="tocable"' : '') + '><text x="216" y="' + (cy - 3).toFixed(1) + '" class="r-nombre">' + CH.esc(d.nombre) +
        '</text><text x="216" y="' + (cy + 13).toFixed(1) + '" class="r-valor">' + CH.euros(d.valor) + '</text></g>';
    });
    origenes.forEach(function (o) {
      var oy = arriba + o.y;
      bandas += '<rect x="80" y="' + oy.toFixed(1) + '" width="12" height="' + o.h.toFixed(1) + '" fill="' + o.color + '"/>';
      var cy = oy + o.h / 2;
      textos += '<text x="74" y="' + (cy - 3).toFixed(1) + '" class="r-nombre fin">' + o.nombre + '</text><text x="74" y="' + (cy + 13).toFixed(1) + '" class="r-valor fin">' + CH.euros(o.valor, true) + '</text>';
    });
    return '<svg class="rio" viewBox="0 0 360 ' + Math.ceil(altura) + '" role="img" aria-label="De dónde entra y adónde va el dinero">' + bandas + textos + '</svg>';
  };
})(globalThis.CH = globalThis.CH || {});
