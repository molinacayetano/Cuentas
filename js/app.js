// Pantallas: repaso semanal, ver todo, añadir extracto y ajustes.
(function (CH) {
  'use strict';

  var esc = CH.esc;
  var carga = CH.cargar();
  var S = {
    estado: carga.estado, real: null, demo: false,
    vista: 'repaso', paso: 0, mes: null, idea: 0, cmpA: null, cmpB: null, graf: { modo: 'mes', n: 12, sel: ['total'], punto: null },
    hoja: null, subida: null, buscar: '', grupo: 'mes',
    aviso: carga.error ? 'No he podido leer lo guardado. Lo he apartado sin borrarlo. Si tenéis una copia, recuperadla en Ajustes.' : ''
  };

  var ICONOS = '🏠 💡 💧 🔥 📱 🌐 🛒 🥖 🍽️ ☕ 🍺 🚗 ⛽ 🅿️ 🚆 ✈️ 🏖️ 🎬 🎮 🎵 ⚽ 🏋️ 💊 🦷 👓 🛡️ 🔁 🛍️ 👕 👟 💇 🎁 🎓 📚 👶 🐶 🌱 🔧 🛋️ 🏛️ 💶 💳 🐷 ❤️ ⛪ 📦 🏷️ ❓'.split(' ');
  var $ = function (s) { return document.querySelector(s); };

  var nube = CH.crearNube({
    config: CH.CONFIG, pedir: function (u, o) { return fetch(u, o); }, almacen: localStorage,
    leer: function () { return S.demo ? S.real : S.estado; },
    aplicar: function (e) { if (S.demo) S.real = e; else S.estado = e; CH.guardar(e); },
    cambio: function () { if (S.listo) repintarSuave(); }
  });

  // Al llegar noticias de la nube no se interrumpe a quien está escribiendo.
  function repintarSuave() {
    var f = document.activeElement;
    if (f && /^(INPUT|SELECT)$/.test(f.tagName)) {
      var t = $('#estado-nube'); if (t) t.textContent = nube.estado;
      return;
    }
    pintar();
  }

  function guardar() {
    CH.netoInvalidar();
    if (S.demo) return;
    if (!CH.guardar(S.estado)) S.aviso = 'No he podido guardar. Puede que el aparato no tenga sitio o esté en modo privado.';
    nube.cambiado();
  }

  function categoria(id) {
    return S.estado.categorias.filter(function (c) { return c.id === id; })[0] || CH.ESPECIALES[id] ||
      { id: id, nombre: 'Sin organizar', icono: '❓', color: '#C3C8D0' };
  }
  function movimiento(id) { return S.estado.movimientos.filter(function (m) { return m.id === id; })[0]; }
  function claveRegla(m) { return (m.importe > 0 ? '+' : '-') + CH.claveComercio(m.concepto); }

  function contexto() {
    var e = S.estado;
    var periodos = CH.periodos(e.movimientos, e.cobros);
    var indice = S.mes === null || S.mes >= periodos.length ? periodos.length - 1 : S.mes;
    var p = periodos[indice] || null;
    var movs = CH.enPeriodo(e.movimientos, p);
    var r = CH.resumen(movs, e.movimientos);
    var items = Object.keys(r.porCat).filter(function (c) { return r.porCat[c] > 0; })
      .map(function (c) { var k = categoria(c); return { id: c, nombre: k.nombre, icono: k.icono, color: k.color, valor: r.porCat[c], fuera: CH.sinPorcentaje(k) }; })
      .sort(function (a, b) { return b.valor - a.valor; });
    var total = items.reduce(function (s, i) { return i.fuera ? s : s + i.valor; }, 0);
    var ultima = e.movimientos.reduce(function (u, m) { return m.fecha > u ? m.fecha : u; }, '');
    return { periodos: periodos, indice: indice, p: p, movs: movs, r: r, items: items, total: total, ultima: ultima };
  }

  function nombrePeriodo(c) {
    if (!c.p) return 'Con todo lo subido';
    if (!c.p.hasta) return 'Desde el cobro del ' + CH.fechaLarga(c.p.desde);
    return 'Del ' + CH.fechaLarga(c.p.desde) + ' al ' + CH.fechaLarga(c.p.hasta);
  }

  function etiquetaPeriodo(p) {
    return CH.fechaCorta(p.desde) + ' → ' + (p.hasta ? CH.fechaCorta(p.hasta) : 'ahora');
  }
  function opcionesPeriodos(periodos, sel) {
    var anios = {}, orden = [];
    periodos.forEach(function (p, i) {
      var a = p.desde.slice(0, 4);
      if (!anios[a]) { anios[a] = []; orden.push(a); }
      anios[a].push('<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + etiquetaPeriodo(p) + '</option>');
    });
    return orden.reverse().map(function (a) { return '<optgroup label="' + a + '">' + anios[a].reverse().join('') + '</optgroup>'; }).join('');
  }

  function datosPeriodo(p) {
    var r = CH.resumen(CH.enPeriodo(S.estado.movimientos, p), S.estado.movimientos);
    var cats = {};
    Object.keys(r.porCat).forEach(function (id) {
      if (r.porCat[id] > 0 && !CH.sinPorcentaje(categoria(id))) cats[id] = r.porCat[id];
    });
    return { r: r, cats: cats };
  }

  function difer(a, b, bueno) {
    var d = a - b;
    if (Math.abs(d) < 100) return '<span class="igual">igual</span>';
    var sube = d > 0;
    return '<span class="' + ((sube === bueno) ? 'mejor' : 'peor') + '">' + (sube ? '▲ ' : '▼ ') + CH.euros(Math.abs(d)) + '</span>';
  }

  function comparativa(c) {
    var ps = c.periodos;
    if (ps.length < 2) {
      return '<section class="tarjeta"><h2>Comparar meses</h2><p class="vacio">Cuando haya dos meses de cobro a cobro, podréis compararlos aquí.</p></section>';
    }
    var ia = S.cmpA !== null && S.cmpA < ps.length ? S.cmpA : c.indice;
    var ib = S.cmpB !== null && S.cmpB < ps.length ? S.cmpB : (ia > 0 ? ia - 1 : 1);
    var A = datosPeriodo(ps[ia]), B = datosPeriodo(ps[ib]);
    var ids = Object.keys(Object.assign({}, A.cats, B.cats)).sort(function (x, y) {
      return Math.max(B.cats[y] || 0, A.cats[y] || 0) - Math.max(B.cats[x] || 0, A.cats[x] || 0);
    }).slice(0, 8);
    var tope = ids.reduce(function (m, id) { return Math.max(m, A.cats[id] || 0, B.cats[id] || 0); }, 1);
    var filas = ids.map(function (id) {
      var k = categoria(id), a = A.cats[id] || 0, b = B.cats[id] || 0;
      return '<li class="comp"><div class="comp-cab"><span>' + k.icono + ' ' + esc(k.nombre) + '</span>' + difer(a, b, false) + '</div>' +
        '<div class="comp-barra"><i style="width:' + Math.max(2, Math.round(a * 100 / tope)) + '%;background:' + k.color + '"></i><em>' + CH.euros(a) + '</em></div>' +
        '<div class="comp-barra otra"><i style="width:' + Math.max(2, Math.round(b * 100 / tope)) + '%;background:' + k.color + '"></i><em>' + CH.euros(b) + '</em></div></li>';
    }).join('');
    var sel = function (nombre, i) {
      return '<select data-cambio="' + nombre + '" aria-label="Mes ' + (nombre === 'cmp-a' ? 'de arriba' : 'de abajo') + '">' + opcionesPeriodos(ps, i) + '</select>';
    };
    return '<section class="tarjeta ancha"><h2>Comparar meses</h2><div class="comparar">' + sel('cmp-a', ia) + '<span class="contra">frente a</span>' + sel('cmp-b', ib) + '</div>' +
      '<div class="tres comp-total"><div><small>Entró</small><b>' + CH.euros(A.r.entra) + '</b>' + difer(A.r.entra, B.r.entra, true) + '</div><div><small>Salió</small><b>' + CH.euros(A.r.sale) + '</b>' + difer(A.r.sale, B.r.sale, false) + '</div><div><small>Queda</small><b>' + CH.euros(A.r.queda) + '</b>' + difer(A.r.queda, B.r.queda, true) + '</div></div>' +
      '<p class="pista">Barra de arriba: ' + etiquetaPeriodo(ps[ia]) + '. Barra de abajo, más clara: ' + etiquetaPeriodo(ps[ib]) + '.' + (ps[ia].hasta && ps[ib].hasta ? '' : ' Un mes sin acabar sale más bajo.') + '</p>' +
      '<ul class="lista">' + filas + '</ul></section>';
  }

  // ---- Gráficos: varias líneas a la vez, por meses (cobro a cobro) o por años ----
  var PALETA = ['#2EE6C5', '#FFB547', '#FF7A7A', '#7FB2FF', '#C79BFF', '#9BE564', '#FF8FCB', '#F2E36B', '#6FD6E8', '#E89B6F'];

  function unidadesGrafico() {
    var ps = CH.periodos(S.estado.movimientos, S.estado.cobros), hoyAnio = CH.hoy().slice(0, 4);
    if (S.graf.modo === 'mes') return (S.graf.n ? ps.slice(-S.graf.n) : ps).map(function (p) { return { etiqueta: CH.fechaCorta(p.desde).replace(/ \d{4}$/, ''), largo: etiquetaPeriodo(p), ps: [p], cerrado: !!p.hasta }; });
    var por = {}, orden = [];
    ps.forEach(function (p) { var a = p.desde.slice(0, 4); if (!por[a]) { por[a] = []; orden.push(a); } por[a].push(p); });
    return orden.map(function (a) { return { etiqueta: a, largo: 'Año ' + a + ' (' + por[a].length + (por[a].length === 1 ? ' mes' : ' meses') + ')', ps: por[a], cerrado: a < hoyAnio }; });
  }

  function valorUnidad(u, id) {
    return u.ps.reduce(function (t, p) {
      var r = CH.resumen(CH.enPeriodo(S.estado.movimientos, p), S.estado.movimientos);
      return t + (id === 'total' ? r.sale : (r.porCat[id] || 0));
    }, 0);
  }

  function vistaGraficos() {
    if (!S.estado.movimientos.length) return vistaVacia();
    var c = contexto(), us = unidadesGrafico();
    var g = S.graf;
    var modos = '<div class="grupos">' + [['mes', 'Por meses'], ['anio', 'Por años']].map(function (m) {
      return '<button class="mini' + (g.modo === m[0] ? ' activo' : '') + '" data-accion="graf-modo" data-id="' + m[0] + '">' + m[1] + '</button>';
    }).join('') + '</div>' + (g.modo === 'mes' ? '<div class="grupos">' + [[6, 'Últimos 6 meses'], [12, 'Últimos 12 meses'], [0, 'Todo']].map(function (r) {
      return '<button class="mini' + (g.n === r[0] ? ' activo' : '') + '" data-accion="graf-rango" data-id="' + r[0] + '">' + r[1] + '</button>';
    }).join('') + '</div>' : '');
    if (us.length < 2) {
      return '<h1>Gráficos</h1>' + modos + '<section class="tarjeta"><p class="vacio">Con dos ' + (g.modo === 'mes' ? 'meses' : 'años') + ' ya se verá el gráfico. Subid más extractos.</p></section>' + (g.modo === 'mes' ? comparativa(c) : '');
    }
    // Todas las categorías con gasto, de más a menos.
    var totales = {};
    us.forEach(function (u) { u.ps.forEach(function (p) {
      var r = CH.resumen(CH.enPeriodo(S.estado.movimientos, p), S.estado.movimientos);
      Object.keys(r.porCat).forEach(function (id) { if (r.porCat[id] > 0) totales[id] = (totales[id] || 0) + r.porCat[id]; });
    }); });
    var ids = Object.keys(totales).sort(function (a, b) { return totales[b] - totales[a]; });
    var disponibles = ['total'].concat(ids);
    var sel = g.sel.filter(function (id) { return disponibles.indexOf(id) >= 0; });
    if (!sel.length) sel = ['total'];
    var nombreDe = function (id) { return id === 'total' ? 'Todo el gasto' : categoria(id).nombre; };
    var iconoDe = function (id) { return id === 'total' ? '🧾' : categoria(id).icono; };
    var colorDe = function (id) {
      if (sel.length === 1) return id === 'total' ? PALETA[0] : categoria(id).color;
      return PALETA[sel.indexOf(id) % PALETA.length];
    };
    var series = sel.map(function (id) { return { id: id, valores: us.map(function (u) { return valorUnidad(u, id); }) }; });
    var cerrados = us.map(function (u, i) { return u.cerrado ? i : -1; }).filter(function (i) { return i >= 0; });
    var W = 600, H = 250, X0 = 70, X1 = 580, Y0 = 20, Y1 = 205;
    var tope = Math.max.apply(null, [1].concat(series.map(function (s) { return Math.max.apply(null, s.valores); }))) * 1.12;
    var x = function (i) { return X0 + (X1 - X0) * i / (us.length - 1); };
    var y = function (v) { return Y1 - (Y1 - Y0) * v / tope; };
    var punto = g.punto !== null && g.punto < us.length ? g.punto : us.length - 1;
    var rejilla = [0, 0.5, 1].map(function (f) {
      var v = tope / 1.12 * f;
      return '<line class="g-linea" x1="' + X0 + '" x2="' + X1 + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="g-eje" x="' + (X0 - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + CH.euros(v, true) + '</text>';
    }).join('');
    var ultCerr = cerrados.length ? cerrados[cerrados.length - 1] : -1;
    var lineas = series.map(function (s) {
      var col = colorDe(s.id), cerr = '', abi = '';
      s.valores.forEach(function (v, i) { if (i <= ultCerr) cerr += (cerr ? ' ' : '') + x(i) + ',' + y(v); });
      if (ultCerr >= 0 && ultCerr < us.length - 1) abi = x(ultCerr) + ',' + y(s.valores[ultCerr]) + ' ' + x(us.length - 1) + ',' + y(s.valores[us.length - 1]);
      var pts = s.valores.map(function (v, i) {
        return '<circle class="g-punto' + (us[i].cerrado ? '' : ' abierto') + '" style="' + (us[i].cerrado ? 'fill:' + col : 'stroke:' + col) + '" cx="' + x(i) + '" cy="' + y(v) + '" r="' + (i === punto ? 8 : 5) + '"/>';
      }).join('');
      return (abi ? '<polyline class="g-abierta" style="stroke:' + col + '" points="' + abi + '"/>' : '') + (cerr ? '<polyline class="g-trazo" style="stroke:' + col + '" points="' + cerr + '"/>' : '') + pts;
    }).join('');
    var columnas = us.map(function (u, i) {
      var ancho = (X1 - X0) / (us.length - 1);
      return '<rect class="tocable" data-accion="punto" data-id="' + i + '" x="' + (x(i) - ancho / 2) + '" y="0" width="' + ancho + '" height="' + H + '" fill="transparent"/>' +
        '<text class="g-eje' + (i === punto ? ' g-sel' : '') + '" x="' + x(i) + '" y="232" text-anchor="middle">' + u.etiqueta + '</text>';
    }).join('');
    var guia = '<line class="g-guia" x1="' + x(punto) + '" x2="' + x(punto) + '" y1="' + Y0 + '" y2="' + Y1 + '"/>';
    var chips = '<div class="chips">' + disponibles.map(function (id) {
      var on = sel.indexOf(id) >= 0;
      return '<button class="chip' + (on ? ' on' : '') + '" data-accion="graf-chip" data-id="' + esc(id) + '"' + (on ? ' style="border-color:' + colorDe(id) + ';color:' + colorDe(id) + '"' : '') + '>' + iconoDe(id) + ' ' + esc(nombreDe(id)) + '</button>';
    }).join('') + '</div>';
    var detalle = series.map(function (s) {
      var v = s.valores[punto], txt = '<li class="serie"><span class="punto" style="background:' + colorDe(s.id) + '"></span><span class="texto"><b>' + iconoDe(s.id) + ' ' + esc(nombreDe(s.id)) + '</b>';
      if (punto > 0) {
        var d = v - s.valores[punto - 1];
        txt += '<small>' + (Math.abs(d) < 100 ? 'igual que antes' : (d > 0 ? '▲ ' : '▼ ') + CH.euros(Math.abs(d)) + (d > 0 ? ' más' : ' menos') + ' que antes') + '</small>';
      }
      return txt + '</span><span class="cifra">' + CH.euros(v) + '</span></li>';
    }).join('');
    // Tendencia de cada línea: último periodo cerrado frente a la media de los tres anteriores.
    var tend = cerrados.length < 3 ? '<p class="pista">Todavía hay pocos periodos cerrados para hablar de tendencia.</p>' : '<ul class="lista">' + series.map(function (s) {
      var u = cerrados[cerrados.length - 1], ant = cerrados.slice(-4, -1).map(function (i) { return s.valores[i]; });
      var media = ant.reduce(function (t, q) { return t + q; }, 0) / ant.length;
      var dif = media ? (s.valores[u] - media) / media : 0, pct = Math.round(Math.abs(dif) * 100);
      var txt = Math.abs(dif) < 0.1 ? '➡️ estable' : dif > 0 ? '📈 sube un ' + pct + ' %' : '📉 baja un ' + pct + ' %';
      return '<li class="serie"><span class="punto" style="background:' + colorDe(s.id) + '"></span><span class="texto"><b>' + iconoDe(s.id) + ' ' + esc(nombreDe(s.id)) + '</b><small>frente a la media anterior</small></span><span class="cifra">' + txt + '</span></li>';
    }).join('') + '</ul>';
    return '<h1>Gráficos</h1>' + modos +
      '<section class="tarjeta"><h2>Cómo van los gastos</h2><p class="pista">Tocad los botones para ver una o varias líneas a la vez.</p>' + chips +
      '<svg class="tendencia" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gasto en el tiempo">' + rejilla + guia + lineas + columnas + '</svg>' +
      '<h3>' + us[punto].largo + (us[punto].cerrado ? '' : ' · sin acabar') + '</h3><ul class="lista">' + detalle + '</ul>' +
      '<p class="pista">Tocad el gráfico para cambiar de ' + (g.modo === 'mes' ? 'mes' : 'año') + '. El punto hueco es lo que aún no ha acabado.</p></section>' +
      '<section class="tarjeta"><h2>Tendencia</h2>' + tend + '</section>' +
      (g.modo === 'mes' ? comparativa(c) : '');
  }

  function enRueda(items) { return items.filter(function (i) { return !i.fuera; }); }

  function itemsCortos(items) {
    if (items.length <= 6) return items;
    var resto = items.slice(5);
    return items.slice(0, 5).concat([{ id: '_resto', nombre: 'Resto', icono: '➕', color: '#BBB2A2', valor: resto.reduce(function (s, i) { return s + i.valor; }, 0) }]);
  }

  /* ---------- Piezas ---------- */

  function leyenda(items, total) {
    return '<ul class="leyenda">' + items.map(function (i) {
      return '<li><button data-accion="cat" data-id="' + esc(i.id) + '"><span class="punto" style="background:' + i.color + '"></span><span class="nombre">' +
        i.icono + ' ' + esc(i.nombre) + '</span><span class="cifra">' + CH.euros(i.valor) + '<small>' + (i.fuera ? 'fuera del %' : Math.round(i.valor * 100 / total) + ' %') + '</small></span></button></li>';
    }).join('') + '</ul>';
  }

  function bloqueQuesito(c, corto) {
    if (!c.items.length) return '<p class="vacio">Todavía no hay gastos en este mes.</p>';
    var dentro = enRueda(c.items), aparte = c.items.filter(function (i) { return i.fuera; });
    if (corto) dentro = itemsCortos(dentro);
    var items = dentro.concat(aparte);
    if (!c.total) return '<div class="reparto">' + leyenda(items, c.total) + '</div>';
    return '<div class="reparto"><button class="abrir-rueda" data-accion="rueda" aria-label="Ver la rueda en grande">' + CH.quesito(dentro, c.total).replace(/ data-accion="cat"/g, '') + '<span>🔍 Ver en grande</span></button>' +
      leyenda(items, c.total) + '</div><p class="pista">Tocad la rueda para verla en grande, o una categoría para ver sus gastos.</p>';
  }

  function bloqueFijos(limite) {
    var hoy = CH.hoy();
    var lista = CH.pagosFijos(S.estado.movimientos, S.estado.fijos, hoy);
    if (!lista.length) return '<p class="vacio">Todavía no veo pagos que se repitan. Podéis marcar uno a mano: tocad un gasto y pulsad «Es un pago fijo».</p>';
    var resto = limite && lista.length > limite ? lista.length - limite : 0;
    var mensual = lista.reduce(function (t, f) { return t + f.mensual; }, 0);
    var resumen = '<p class="frase">Unos <b>' + CH.euros(mensual) + '</b> al mes en pagos fijos.</p>';
    return resumen + '<ul class="lista">' + lista.slice(0, limite || lista.length).map(function (f) {
      var k = categoria(f.cat);
      var rango = f.variable ? ' · cambia cada vez: entre ' + CH.euros(f.min) + ' y ' + CH.euros(f.max) : '';
      return '<li class="fila"><span class="icono">' + k.icono + '</span><span class="texto"><b>' + esc(f.concepto) + '</b><small>' +
        (f.proximo < hoy ? 'Se esperaba el ' : 'Hacia el ') + CH.fechaLarga(f.proximo) + ' · ' + f.ritmo + rango + '</small></span><span class="cifra">' + (f.variable ? 'unos ' : '') + CH.euros(f.importe) +
        (limite ? '' : '<button class="mini" data-accion="no-fijo" data-id="' + esc(f.clave) + '">Quitar</button>') + '</span></li>';
    }).join('') + '</ul>' + (resto ? '<p class="pista">Y ' + resto + ' más en «Resumen».</p>' : '');
  }

  function filaMov(m) {
    var real = CH.categoriaReal(m, S.estado.movimientos);
    var k = categoria(real);
    var p = CH.neto(S.estado.movimientos).compras[m.id], cuenta = m.importe, nota = '';
    if (p && p.neutro > 0 && p.neutro < -m.importe) { cuenta = m.importe + p.neutro; nota = ' · ' + CH.euros(-m.importe) + ' menos ' + CH.euros(p.neutro) + ' devueltos'; }
    return '<li><button class="fila" data-accion="mov" data-id="' + esc(m.id) + '"><span class="icono">' + k.icono + '</span><span class="texto"><b>' + esc(m.concepto) +
      '</b><small>' + CH.fechaCorta(m.fecha) + ' · ' + esc(k.nombre) + nota + '</small></span><span class="cifra' + (m.importe > 0 ? ' entra' : '') + '">' + CH.euros(cuenta) + '</span></button></li>';
  }

  // Gastos de una categoría en el periodo: los que cuentan en ella, con la parte que de verdad cuenta.
  function movsDeCategoria(c, id) {
    var nt = CH.neto(S.estado.movimientos);
    return c.movs.filter(function (m) {
      var p = nt.compras[m.id], real = CH.categoriaReal(m, S.estado.movimientos);
      if (p && p.destino && p.neutro > 0 && p.neutro < -m.importe) return p.destino === id;
      return real === id;
    });
  }

  // Solo en «Otros»: cada Bizum enlazado, sus gastos y qué pasó con la diferencia.
  function desplegableBizums(c) {
    var nt = CH.neto(S.estado.movimientos), por = {};
    S.estado.movimientos.forEach(function (m) { por[m.id] = m; });
    var l = c.movs.filter(function (m) { return nt.bizums[m.id]; });
    if (!l.length) return '';
    return '<details class="desplegable"><summary>Bizums y diferencias (' + l.length + ')</summary>' + l.map(function (b) {
      var gs = b.vinc.map(function (id) { return por[id]; }).filter(Boolean);
      var suma = gs.reduce(function (t, x) { return t + (b.partes ? (b.partes[x.id] || 0) : -x.importe); }, 0), d = b.importe - suma, fin;
      if (d === 0) fin = 'Cuadra.';
      else if (b.partes) fin = 'Sin gasto: ' + CH.euros(d) + (b.dif ? ' → resta de ' + esc(categoria(b.dif).nombre) : ' → dinero que entra') + '.';
      else if (d < 0) fin = 'No devolvieron ' + CH.euros(-d) + (b.dif && b.dif !== 'orig' ? ' → ' + esc(categoria(b.dif).nombre) : ' → sigue en su categoría') + '.';
      else fin = 'Sobraron ' + CH.euros(d) + (b.dif && b.dif !== 'ingreso' ? ' → resta de ' + esc(categoria(b.dif).nombre) : ' → dinero que entra') + '.';
      return '<p class="sugerencia"><b>Bizum de ' + CH.euros(b.importe) + '</b> (' + CH.fechaCorta(b.fecha) + ') paga: ' +
        gs.map(function (x) { return esc(x.concepto) + ' ' + (b.partes ? CH.euros(b.partes[x.id] || 0) + (b.partes[x.id] < -x.importe ? ' de ' + CH.euros(-x.importe) : '') : CH.euros(-x.importe)); }).join(', ') + '. ' + fin + '</p>';
    }).join('') + '</details>';
  }

  function listaMovs(movs) {
    if (!movs.length) return '<p class="vacio">Nada que enseñar aquí.</p>';
    return '<ul class="lista">' + movs.slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).map(filaMov).join('') + '</ul>';
  }

  function ingresosDistintos() {
    var g = {};
    S.estado.movimientos.forEach(function (m) {
      if (m.cat !== 'ingreso' || !CH.puedeSerCobro(m)) return;
      var k = CH.claveComercio(m.concepto);
      if (!g[k] || m.fecha > g[k].fecha) g[k] = m;
    });
    return Object.keys(g).map(function (k) { return { clave: k, m: g[k] }; }).sort(function (a, b) { return b.m.importe - a.m.importe; });
  }

  function elegirCobro() {
    var l = ingresosDistintos().filter(function (x) { return S.estado.cobros.indexOf(x.clave) < 0; }).slice(0, 8);
    if (!l.length) return '<p>En lo subido no veo otro dinero que haya entrado. Subid el extracto donde aparece el cobro.</p>';
    return '<ul class="lista">' + l.map(function (x) {
      return '<li><button class="fila elegir" data-accion="cobro" data-id="' + esc(x.clave) + '"><span class="texto"><b>' + esc(x.m.concepto) + '</b><small>' + CH.fechaLarga(x.m.fecha) +
        '</small></span><span class="cifra entra">' + CH.euros(x.m.importe) + '</span></button></li>';
    }).join('') + '</ul>';
  }

  /* ---------- Vistas ---------- */

  function vistaVacia() {
    return '<section class="tarjeta centro"><div class="grande-icono">📄</div><h2>Empezamos</h2><p>Añadid el extracto del banco. Yo reparto los gastos.</p>' +
      '<button class="boton principal" data-accion="ir" data-id="extracto">+ Añadir extracto</button>' +
      '<button class="boton" data-accion="demo">Ver un ejemplo inventado</button></section>';
  }

  var TITULOS = ['Os quedan', 'En qué se ha ido', 'Pagos que vienen', 'Una idea para ahorrar'];

  function vistaRepaso() {
    if (!S.estado.movimientos.length) return vistaVacia();
    S.mes = null;
    var c = contexto(), cuerpo = '';
    var banco = S.paso === 0 ? CH.saldoBanco(S.estado.movimientos) : null;
    if (banco) {
      cuerpo = '<p class="numero' + (banco.saldo < 0 ? ' negativo' : '') + '">' + CH.euros(banco.saldo) + '</p><p class="sub">Saldo de la cuenta el ' + CH.fechaLarga(banco.fecha) + '</p>' +
        (c.p ? '<p class="sub">' + nombrePeriodo(c) + ':</p><div class="dos"><div><small>Ha entrado</small><b class="entra">' + CH.euros(c.r.entra) + '</b></div><div><small>Ha salido</small><b>' + CH.euros(c.r.sale) + '</b></div></div>' : '');
    } else if (S.paso === 0) {
      if (!c.p) {
        cuerpo = '<p class="numero pendiente">—— €</p><p><b>Para calcularlo, decidme cuál es vuestro cobro.</b><br>El mes empezará ese día.</p>' + elegirCobro();
      } else {
        cuerpo = '<p class="numero' + (c.r.queda < 0 ? ' negativo' : '') + '">' + CH.euros(c.r.queda) + '</p><p class="sub">' + nombrePeriodo(c) + '</p>' +
          '<div class="dos"><div><small>Ha entrado</small><b class="entra">' + CH.euros(c.r.entra) + '</b></div><div><small>Ha salido</small><b>' + CH.euros(c.r.sale) + '</b></div></div>' +
          '<p class="frase">' + CH.frase(c.r) + '</p><p class="pista">Datos hasta el ' + CH.fechaLarga(c.ultima) + '.</p><p class="pista">El extracto subido no trae el saldo del banco.</p>';
      }
    } else if (S.paso === 1) {
      cuerpo = '<p class="sub">' + nombrePeriodo(c) + '</p>' + bloqueQuesito(c, true);
    } else if (S.paso === 2) {
      cuerpo = bloqueFijos(5);
    } else {
      var ideas = CH.ideas(S.estado, c.periodos, c.indice);
      if (!ideas.length) cuerpo = '<p class="vacio">Cuando haya más datos, aquí saldrá una idea.</p>';
      else {
        var i = ideas[S.idea % ideas.length];
        cuerpo = '<div class="grande-icono">' + i.icono + '</div><p class="frase">' + esc(i.texto) + '</p>' +
          (ideas.length > 1 ? '<button class="boton" data-accion="otra-idea">Otra idea</button>' : '');
      }
    }
    var puntos = TITULOS.map(function (t, n) { return '<button class="paso' + (n === S.paso ? ' activo' : '') + '" data-accion="paso" data-id="' + n + '" aria-label="' + t + '"></button>'; }).join('');
    return (S.paso === 0 ? bloqueDevoluciones() : '') + '<p class="contador">Repaso · ' + (S.paso + 1) + ' de 4</p><section class="tarjeta centro" id="tarjeta"><h2>' + (banco ? 'En el banco' : TITULOS[S.paso]) + '</h2>' + cuerpo + '</section>' +
      '<div class="puntos">' + puntos + '</div><div class="mandos">' +
      '<button class="boton" data-accion="paso" data-id="' + (S.paso - 1) + '"' + (S.paso ? '' : ' disabled') + '>Atrás</button>' +
      (S.paso < 3 ? '<button class="boton principal" data-accion="paso" data-id="' + (S.paso + 1) + '">Siguiente</button>' : '<button class="boton principal" data-accion="ir" data-id="todo">Ver el resumen</button>') +
      '</div>';
  }

  // ---- Hoja «¿Qué gastos os devuelven?» (barra que se llena) ----
  var MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function sumaPartes(h) { return Object.keys(h.partes).reduce(function (t, id) { return t + h.partes[id]; }, 0); }
  function restoDev(h, bz) { return bz.importe - sumaPartes(h); }
  // Reparte el Bizum entre los gastos por orden, sin pasarse de lo que cuesta cada uno.
  function asignar(bz, ids) {
    var resto = bz.importe, p = {};
    ids.forEach(function (id) {
      var x = movimiento(id), n = x ? Math.min(-x.importe, resto) : 0;
      if (n > 0) { p[id] = n; resto -= n; }
    });
    return p;
  }
  function gastoLibre(x, cub) { return x.importe < 0 && x.cat !== 'traspaso' && x.cat !== 'tarjeta' && (cub[x.id] || 0) < -x.importe; }
  // Lista de la hoja: los gastos de las últimas semanas, más los que él ya ha elegido o buscado.
  function candidatasDev(bz, h) {
    var cub = CH.cubiertoPorOtros(S.estado.movimientos, bz.id);
    return S.estado.movimientos.filter(function (x) {
      if (x.importe >= 0 || x.cat === 'traspaso' || x.cat === 'tarjeta') return false;
      if (h.partes[x.id]) return true;
      if (h.ocultos.indexOf(x.id) >= 0) return false;
      if (h.extra.indexOf(x.id) >= 0) return true;
      var dias = CH.aDias(bz.fecha) - CH.aDias(x.fecha);
      return gastoLibre(x, cub) && dias >= -7 && dias <= 60;
    }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).slice(0, 40);
  }
  function filasDev(bz, h) {
    var resto = restoDev(h, bz);
    return candidatasDev(bz, h).map(function (x) {
      var p = h.partes[x.id], k = categoria(x.cat);
      return '<li><button class="fila' + (p ? ' elegida' : '') + '" data-accion="dev-editar" data-id="' + esc(x.id) + '"' + (!p && resto <= 0 ? ' style="opacity:.5"' : '') + '><span class="icono">' + (p ? '✅' : '⚪') + '</span><span class="texto"><b>' + esc(x.concepto) + '</b><small>' +
        CH.fechaCorta(x.fecha) + ' · ' + esc(k.nombre) + (p ? ' · cubre ' + CH.euros(p) + (p < -x.importe ? ' (una parte)' : '') : '') + '</small></span><span class="cifra">' + CH.euros(-x.importe) + '</span></button></li>';
    }).join('');
  }
  // Búsqueda libre entre todos los gastos, de cualquier mes.
  function resultadosDev(bz, h) {
    var cub = CH.cubiertoPorOtros(S.estado.movimientos, bz.id), q = CH.normalizar(h.q || '');
    var l = S.estado.movimientos.filter(function (x) {
      if (!gastoLibre(x, cub) || h.partes[x.id]) return false;
      if (h.mes && x.fecha.slice(0, 7) !== h.mes) return false;
      return !q || CH.normalizar(x.concepto).indexOf(q) >= 0;
    }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).slice(0, 30);
    if (!l.length) return '<li><p class="pista">No hay gastos así.</p></li>';
    return l.map(function (x) {
      return '<li><button class="fila" data-accion="dev-editar" data-id="' + esc(x.id) + '"><span class="icono">' + categoria(x.cat).icono + '</span><span class="texto"><b>' + esc(x.concepto) + '</b><small>' +
        CH.fechaCorta(x.fecha) + '</small></span><span class="cifra">' + CH.euros(-x.importe) + '</span></button></li>';
    }).join('');
  }
  function mesesDev() {
    var m = {};
    S.estado.movimientos.forEach(function (x) { if (x.importe < 0) m[x.fecha.slice(0, 7)] = true; });
    return Object.keys(m).sort().reverse();
  }
  function hojaDevolver(h) {
    var bz = movimiento(h.id);
    if (!bz) return '';
    var resto = restoDev(h, bz), pct = Math.max(0, Math.min(100, Math.round((bz.importe - resto) / bz.importe * 100)));
    var cab = '<h2>¿Qué gastos os devuelven?</h2><p>Os han dado <b>' + CH.euros(bz.importe) + '</b>.</p><div class="barra-dev"><span style="width:' + pct + '%"></span></div>';
    if (h.editar) {
      var g = movimiento(h.editar), actual = h.partes[h.editar] || 0, libre = resto + actual, def = Math.min(libre, -g.importe);
      return '<h2>' + esc(g.concepto) + ' · ' + CH.euros(-g.importe) + '</h2><p class="pista">' + CH.fechaCorta(g.fecha) + '</p>' + cab.slice(cab.indexOf('<p>')) +
        '<p>Quedan <b>' + CH.euros(libre) + '</b> del Bizum. ¿Cuánto paga de este gasto?</p>' +
        '<div class="cantidad"><input id="dev-cant" inputmode="decimal" value="' + CH.euros(actual || def).replace(' €', '') + '" aria-label="Cantidad en euros"> €</div>' +
        '<div class="mandos-sug"><button class="boton" data-accion="dev-fijar" data-id="' + def + '">' + (def === -g.importe ? 'Todo el gasto: ' : 'Lo que queda: ') + CH.euros(def) + '</button>' +
        (-g.importe <= libre && -g.importe !== def ? '<button class="boton" data-accion="dev-fijar" data-id="' + (-g.importe) + '">Todo: ' + CH.euros(-g.importe) + '</button>' : '') + '</div>' +
        '<p class="error" id="dev-err"></p><button class="boton principal ancho" data-accion="dev-poner">Poner</button>' +
        (actual ? '<button class="boton ancho" data-accion="dev-quitar">Quitar este gasto</button>' : '') +
        '<button class="boton ancho" data-accion="dev-atras">Atrás</button>';
    }
    if (h.buscar) {
      return '<h2>Buscar el gasto</h2><input id="dev-q" type="search" placeholder="Nombre, por ejemplo gasolina" value="' + esc(h.q || '') + '" aria-label="Buscar gasto">' +
        '<select id="dev-mes" aria-label="Mes"><option value="">Todos los meses</option>' + mesesDev().map(function (k) {
          return '<option value="' + k + '"' + (h.mes === k ? ' selected' : '') + '>' + MESES_ES[+k.slice(5) - 1] + ' ' + k.slice(0, 4) + '</option>';
        }).join('') + '</select><ul class="lista marcas" id="dev-res">' + resultadosDev(bz, h) + '</ul><button class="boton ancho" data-accion="dev-atras">Volver</button>';
    }
    var hay = Object.keys(h.partes).length, txt = resto > 0 ? 'Quedan <b>' + CH.euros(resto) + '</b>. Tocad un gasto y poned cuánto paga.' : 'Completo. Tocad uno para cambiarlo.';
    var lista = '<p class="frase" style="font-size:1rem">' + txt + '</p><ul class="lista marcas">' + filasDev(bz, h) + '</ul><p class="pista">Un gasto que no es: deslizadlo hacia la derecha.</p>' +
      '<button class="boton ancho" data-accion="dev-buscar">🔍 Buscar otro gasto</button>';
    if (hay) {
      lista += '<div id="dev-pie">' + pieDev(h, bz) + '</div>';
    }
    return cab + lista;
  }
  function pieDev(h, bz) {
    var resto = restoDev(h, bz), t = '';
    if (resto > 0) {
      t += '<p>Quedan ' + CH.euros(resto) + ' del Bizum sin gasto. ¿Cómo los contamos?</p><select id="dev-dif" data-cambio="dev-dif" aria-label="Qué hacer con lo que sobra">' +
        '<option value="ingreso">Dinero que entra</option>' + S.estado.categorias.map(function (c) { return '<option value="' + esc(c.id) + '"' + (h.dif === c.id ? ' selected' : '') + '>Restarlo de: ' + c.icono + ' ' + esc(c.nombre) + '</option>'; }).join('') + '</select>';
    }
    return t + '<button class="boton principal ancho" data-accion="guardar-dev">Guardar</button>';
  }

  // Bizums nuevos sin explicar: él los asocia a sus gastos. Nada se enlaza solo.
  function bloqueDevoluciones() {
    var l = CH.sugerirDevoluciones(S.estado.movimientos, S.estado.cobros).slice(0, 2);
    if (!l.length) return '';
    return '<section class="tarjeta"><h2>↩️ Han entrado Bizums</h2>' + l.map(function (x, n) {
      return '<div class="sugerencia"><p>Bizum de <b>' + CH.euros(x.bizum.importe) + '</b> (' + CH.fechaCorta(x.bizum.fecha) + '). ¿Os devuelven algún gasto?</p>' +
        x.opciones.map(function (o, k) {
          return '<button class="boton opcion" data-accion="sug-si" data-id="' + n + ':' + k + '">' + o.gastos.map(function (g) { return esc(g.concepto) + ' ' + CH.euros(-g.importe); }).join(' + ') +
            (o.gastos.length > 1 ? ' = ' + CH.euros(o.suma) : '') + '</button>';
        }).join('') +
        '<div class="mandos-sug"><button class="boton" data-accion="sug-elegir" data-id="' + n + '">Elegir yo los gastos</button><button class="boton" data-accion="sug-no" data-id="' + n + '">No es de gastos</button></div></div>';
    }).join('') + '<p class="pista">Los gastos y el Bizum que enlacéis dejan de contar: suman cero.</p></section>';
  }

  function vistaTodo() {
    if (!S.estado.movimientos.length) return vistaVacia();
    var c = contexto();
    var ideas = CH.ideas(S.estado, c.periodos, c.indice);
    var sin = c.movs.filter(function (m) { return m.cat === 'sin'; });
    var nav = c.periodos.length > 1 ?
      '<div class="selector"><button class="boton" data-accion="mes" data-id="' + (c.indice - 1) + '"' + (c.indice > 0 ? '' : ' disabled') + ' aria-label="Mes anterior">‹</button>' +
      '<select data-cambio="mes-sel" aria-label="Elegir mes">' + opcionesPeriodos(c.periodos, c.indice) + '</select>' +
      '<button class="boton" data-accion="mes" data-id="' + (c.indice + 1) + '"' + (c.indice < c.periodos.length - 1 ? '' : ' disabled') + ' aria-label="Mes siguiente">›</button></div>' :
      '<p class="sub centrado">' + nombrePeriodo(c) + '</p>';
    return nav + bloqueDevoluciones() +
      '<section class="tarjeta tres"><div><small>Ha entrado</small><b class="entra">' + CH.euros(c.r.entra) + '</b></div><div><small>Ha salido</small><b>' + CH.euros(c.r.sale) + '</b></div><div><small>' +
      (c.p && c.p.hasta ? 'Quedó' : 'Queda') + '</small><b' + (c.r.queda < 0 ? ' class="negativo"' : '') + '>' + (c.p ? CH.euros(c.r.queda) : 'pendiente') + '</b></div></section>' +
      (c.p ? '' : '<section class="tarjeta"><h2>¿Cuál es vuestro cobro?</h2>' + elegirCobro() + '</section>') +
      '<div class="rejilla">' +
      (sin.length ? '<section class="tarjeta aviso-sin ancha"><h2>❓ ' + sin.length + ' sin organizar</h2><p>Tocad cada uno y elegid su categoría. La recordaré.</p>' + listaMovs(sin) + '</section>' : '') +
      '<section class="tarjeta ancha"><h2>En qué se ha ido</h2>' + (c.periodos.length > 1 ? '<select class="sel-reparto" data-cambio="mes-sel" aria-label="Mes del reparto">' + opcionesPeriodos(c.periodos, c.indice) + '</select>' : '<p class="sub">' + nombrePeriodo(c) + '</p>') + bloqueQuesito(c, false) + '</section>' +
      '<section class="tarjeta"><h2>El río del dinero</h2>' + (CH.rio(c.r.entra, itemsCortos(c.items), c.p ? c.r.queda : 0) && c.p ? CH.rio(c.r.entra, itemsCortos(c.items), c.r.queda) + '<p class="pista">Cuanto más ancha la banda, más dinero.</p>' : '<p class="vacio">Saldrá cuando elijáis vuestro cobro.</p>') + '</section>' +
      '<section class="tarjeta"><h2>Pagos fijos y suscripciones</h2>' + bloqueFijos(0) + '</section>' +
      '<section class="tarjeta"><h2>Ideas para ahorrar</h2>' + (ideas.length ? '<ul class="ideas">' + ideas.map(function (i) { return '<li><span>' + i.icono + '</span><p>' + esc(i.texto) + '</p></li>'; }).join('') + '</ul>' : '<p class="vacio">Cuando haya más datos, aquí saldrán ideas.</p>') + '</section>' +
      '<section class="tarjeta ancha"><h2>Todos los movimientos</h2><div class="grupos">' + [['mes', 'Por mes'], ['semana', 'Por semana'], ['dia', 'Por día']].map(function (g) {
        return '<button class="mini' + (S.grupo === g[0] ? ' activo' : '') + '" data-accion="grupo" data-id="' + g[0] + '">' + g[1] + '</button>';
      }).join('') + '</div><input type="search" id="buscar" placeholder="Buscar: por ejemplo, farmacia" value="' + esc(S.buscar) + '"><div id="movs">' + agrupados() + '</div></section></div>';
  }

  // Todo lo guardado, en bloques que se abren y cierran. El más reciente sale abierto.
  function agrupados() {
    var bloques = [], porClave = {};
    filtrados().slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).forEach(function (m) {
      var clave = m.fecha, titulo = CH.fechaLarga(m.fecha);
      if (S.grupo === 'mes') {
        clave = m.fecha.slice(0, 7);
        titulo = CH.fechaLarga(m.fecha).split(' de ')[1];
        titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1) + ' ' + m.fecha.slice(0, 4);
      } else if (S.grupo === 'semana') {
        var d = CH.aDias(m.fecha), lunes = d - (new Date(m.fecha + 'T00:00:00Z').getUTCDay() + 6) % 7;
        clave = CH.deDias(lunes);
        titulo = 'Del ' + CH.fechaLarga(clave) + ' al ' + CH.fechaLarga(CH.deDias(lunes + 6));
      }
      if (!porClave[clave]) bloques.push(porClave[clave] = { titulo: titulo, movs: [] });
      porClave[clave].movs.push(m);
    });
    if (!bloques.length) return listaMovs([]);
    return bloques.map(function (b, n) {
      var gastado = CH.resumen(b.movs, S.estado.movimientos).sale;
      return '<details class="bloque"' + (n === 0 || S.buscar ? ' open' : '') + '><summary><b>' + b.titulo + '</b><span>Gastado ' + CH.euros(gastado) + '</span></summary>' + listaMovs(b.movs) + '</details>';
    }).join('');
  }

  function filtrados() {
    var q = CH.normalizar(S.buscar), todos = S.estado.movimientos;
    return q ? todos.filter(function (m) { return CH.normalizar(m.concepto + ' ' + categoria(m.cat).nombre).indexOf(q) >= 0; }) : todos;
  }

  /* ---------- Añadir extracto ---------- */

  function opcionesCategoria(m, elegida) {
    var ids = S.estado.categorias.map(function (c) { return c.id; });
    var extra = ['tarjeta', 'traspaso'];
    if (m.importe > 0) ids = ['ingreso'].concat(ids);
    return ids.concat(extra).map(function (id) {
      var k = categoria(id);
      return '<option value="' + esc(id) + '"' + (id === elegida ? ' selected' : '') + '>' + k.icono + ' ' + esc(k.nombre) + '</option>';
    }).join('');
  }

  function vistaExtracto() {
    var u = S.subida;
    var cabeza = '<h1>Añadir extracto</h1>';
    var error = u.error ? '<p class="alerta">' + esc(u.error) + '</p>' : '';
    if (u.paso === 'elegir') {
      return cabeza + error + '<section class="tarjeta centro"><label class="zona" id="zona"><span class="grande-icono">📄</span><b>Elegir archivo</b><small>PDF, Excel o CSV del banco</small>' +
        '<input type="file" id="archivo" accept=".pdf,.csv,.txt,.xls,.xlsx"></label><p class="pista">El archivo se lee en este aparato. No se envía a ningún sitio.</p></section>';
    }
    if (u.paso === 'leyendo') return cabeza + '<section class="tarjeta centro"><p>Leyendo el archivo…</p></section>';
    if (u.paso === 'cuenta') {
      return cabeza + '<section class="tarjeta centro"><h2>¿De dónde es este extracto?</h2><p class="sub">' + esc(u.nombre) + '</p>' +
        Object.keys(CH.CUENTAS).map(function (k) { return '<button class="boton ancho" data-accion="cuenta" data-id="' + k + '">' + CH.CUENTAS[k] + '</button>'; }).join('') + '</section>';
    }
    if (u.paso === 'columnas') return cabeza + error + pantallaColumnas(u);
    var elegidos = u.filas.filter(function (f) { return f.incluir; }).length;
    var repetidos = u.filas.filter(function (f) { return f.marca === 'repetido'; }).length;
    var parecidos = u.filas.filter(function (f) { return f.marca === 'parecido'; }).length;
    var dudas = u.filas.filter(function (f) { return f.m.duda; }).length;
    var fechas = u.filas.map(function (f) { return f.m.fecha; }).sort();
    return cabeza + error + '<section class="tarjeta"><h2>Revisad antes de guardar</h2><p>He leído <b>' + u.filas.length + '</b> movimientos, del ' + CH.fechaLarga(fechas[0]) + ' al ' + CH.fechaLarga(fechas[fechas.length - 1]) + '.</p>' +
      (repetidos ? '<p class="alerta">🔁 ' + (repetidos === u.filas.length ? '<b>Todo esto ya estaba guardado.</b> No hace falta guardar nada.' : repetidos === 1 ? '<b>1 ya estaba guardado.</b> No lo repito.' : '<b>' + repetidos + ' ya estaban guardados.</b> No los repito.') + '</p>' : '') +
      (parecidos ? '<p class="alerta">' + parecidos + ' se parecen a otros ya guardados. Están sin marcar.</p>' : '') +
      (dudas ? '<p class="alerta">En ' + dudas + ' no sé si el dinero entra o sale. Miradlos y pulsad «Cambiar signo» si hace falta.</p>' : '') +
      (u.descartadas ? '<p class="pista">' + u.descartadas + ' líneas del archivo no eran movimientos.</p>' : '') +
      '<p class="pista">Los gastos deben llevar un signo menos (−).</p><button class="boton" data-accion="invertir">Dar la vuelta a todos los signos</button>' +
      (u.lectura.filas ? '<button class="boton" data-accion="columnas">Las columnas están mal</button>' : '') + '</section>' +
      '<ul class="revision">' + u.filas.map(function (f, i) {
        var m = f.m;
        return '<li class="' + (f.incluir ? '' : 'fuera') + '"><label class="marca"><input type="checkbox" data-cambio="incluir" data-id="' + i + '"' + (f.incluir ? ' checked' : '') + '><span class="texto"><b>' + esc(m.concepto) + '</b><small>' +
          CH.fechaCorta(m.fecha) + (f.marca === 'repetido' ? ' · ya guardado' : f.marca === 'parecido' ? ' · ¿repetido?' : '') + (m.duda ? ' · revisad el signo' : '') + '</small></span><span class="cifra' + (m.importe > 0 ? ' entra' : '') + '">' + CH.euros(m.importe) + '</span></label>' +
          '<div class="controles"><select data-cambio="cat-nueva" data-id="' + i + '" aria-label="Categoría">' + opcionesCategoria(m, m.cat) + '</select>' +
          (m.duda || u.lectura.tipo === 'pdf' ? '<button class="mini" data-accion="signo" data-id="' + i + '">Cambiar signo</button>' : '') + '</div></li>';
      }).join('') + '</ul><div class="pegado"><button class="boton" data-accion="cancelar-subida">Cancelar</button><button class="boton principal" data-accion="guardar-subida"' + (elegidos ? '' : ' disabled') + '>Guardar ' + elegidos + '</button></div>';
  }

  function pantallaColumnas(u) {
    var filas = u.lectura.filas;
    var ancho = filas.reduce(function (n, f) { return Math.max(n, f.length); }, 0);
    var m = u.lectura.mapa || { cabecera: 0, fecha: -1, conceptos: [], importe: -1, cargo: -1, abono: -1, saldo: -1 };
    var letra = function (j) { return String.fromCharCode(65 + (j % 26)); };
    var sel = function (id, titulo, valor) {
      var o = '<option value="-1">(ninguna)</option>';
      for (var j = 0; j < ancho; j++) o += '<option value="' + j + '"' + (j === valor ? ' selected' : '') + '>Columna ' + letra(j) + '</option>';
      return '<label class="campo">' + titulo + '<select id="' + id + '">' + o + '</select></label>';
    };
    var ini = Math.max(0, m.cabecera);
    var tabla = '<div class="tabla"><table><tr><th>Fila</th>';
    for (var j = 0; j < ancho; j++) tabla += '<th>' + letra(j) + '</th>';
    tabla += '</tr>' + filas.slice(ini, ini + 7).map(function (f, i) {
      var celdas = '';
      for (var k = 0; k < ancho; k++) celdas += '<td>' + esc(f[k] === undefined ? '' : f[k]) + '</td>';
      return '<tr><th>' + (ini + i + 1) + '</th>' + celdas + '</tr>';
    }).join('') + '</table></div>';
    return '<section class="tarjeta"><h2>Ayudadme con las columnas</h2><p>Decidme qué hay en cada una.</p>' + tabla +
      '<label class="campo">Los movimientos empiezan en la fila<input type="number" id="col-inicio" min="1" value="' + (m.cabecera + 2) + '"></label>' +
      sel('col-fecha', 'Fecha', m.fecha) + sel('col-concepto', 'Concepto (en qué)', m.conceptos[0] === undefined ? -1 : m.conceptos[0]) +
      sel('col-importe', 'Importe (con + y −)', m.importe) + '<p class="pista">Si hay dos columnas separadas, dejad «Importe» en ninguna y usad estas:</p>' +
      sel('col-cargo', 'Lo que sale (cargo)', m.cargo) + sel('col-abono', 'Lo que entra (abono)', m.abono) + sel('col-saldo', 'Saldo (si lo hay)', m.saldo) +
      '<div class="mandos"><button class="boton" data-accion="cancelar-subida">Cancelar</button><button class="boton principal" data-accion="usar-columnas">Continuar</button></div></section>';
  }

  async function leer(archivo) {
    S.subida = { paso: 'leyendo' }; pintar();
    try {
      var l = await CH.leerArchivo(archivo);
      S.subida = { paso: 'cuenta', nombre: archivo.name, lectura: l };
    } catch (e) {
      var propio = /extracto|PDF|Excel|archivo|lector/i.test(e.message);
      S.subida = { paso: 'elegir', error: propio ? e.message : 'No he podido leer este archivo. Probad a descargarlo otra vez en Excel o CSV.' };
      console.error(e);
    }
    pintar();
  }

  function prepararRevision(invertir) {
    var u = S.subida;
    var base = u.lectura.movs;
    if (invertir === undefined) {
      var positivos = base.filter(function (m) { return m.importe > 0; }).length;
      invertir = (u.cuenta === 'tarjeta' || u.cuenta === 'eci') && positivos > base.length * 0.7;
    }
    var movs = base.map(function (m) {
      var n = { fecha: m.fecha, concepto: m.concepto, importe: invertir ? -m.importe : m.importe, saldo: m.saldo, cuenta: u.cuenta, archivo: u.nombre };
      if (m.duda) n.duda = true;
      n.cat = CH.clasificar(n, S.estado.reglas);
      if (!CH.ESPECIALES[n.cat] && !S.estado.categorias.some(function (c) { return c.id === n.cat; })) n.cat = 'sin';
      return n;
    });
    var marcas = CH.marcarRepetidos(movs, S.estado.movimientos);
    u.invertir = invertir; u.reglas = {}; u.paso = 'revisar'; u.error = '';
    u.descartadas = u.lectura.descartadas;
    u.filas = movs.map(function (m, i) { return { m: m, marca: marcas[i], incluir: !marcas[i] }; });
  }

  function guardarSubida() {
    var u = S.subida, sello = Date.now().toString(36);
    var nuevos = u.filas.filter(function (f) { return f.incluir; }).map(function (f, i) {
      var m = Object.assign({ id: sello + '-' + i }, f.m);
      delete m.duda;
      return m;
    });
    var antes = S.estado.movimientos;
    S.estado.movimientos = antes.concat(nuevos);
    Object.assign(S.estado.reglas, u.reglas);
    var hallados = [];
    nuevos.forEach(function (m) {
      var k = CH.claveComercio(m.concepto);
      if (CH.esNomina(m) && S.estado.cobros.indexOf(k) < 0) { S.estado.cobros.push(k); hallados.push(m); }
    });
    if (hallados.length) S.aviso = 'He encontrado vuestro cobro: ' + hallados[0].concepto + ' (' + CH.fechaLarga(hallados[0].fecha) + '). Cada mes empieza ese día.';
    S.subida = null; S.vista = 'repaso'; S.paso = 0; S.aviso = '';
    guardar();
    if (!S.aviso) S.aviso = 'Guardados ' + nuevos.length + ' movimientos.';
  }

  /* ---------- Ajustes ---------- */

  function vistaAjustes() {
    var e = S.estado;
    var archivos = {};
    e.movimientos.forEach(function (m) { archivos[m.archivo] = (archivos[m.archivo] || 0) + 1; });
    return '<h1>Ajustes</h1>' +
      '<section class="tarjeta"><h2>Tamaño de la letra</h2><div class="mandos">' +
      ['normal', 'grande'].map(function (l) { return '<button class="boton' + (e.ajustes.letra === l ? ' principal' : '') + '" data-accion="letra" data-id="' + l + '">' + (l === 'normal' ? 'Normal' : 'Más grande') + '</button>'; }).join('') + '</div></section>' +
      '<section class="tarjeta"><h2>Vuestro cobro</h2><p>El mes empieza el día que entra.</p>' +
      (e.cobros.length ? '<ul class="lista">' + e.cobros.map(function (k) { return '<li class="fila"><span class="texto"><b>' + esc(k) + '</b></span><button class="mini" data-accion="quitar-cobro" data-id="' + esc(k) + '">Quitar</button></li>'; }).join('') + '</ul>' : '<p class="vacio">Pendiente de elegir.</p>') +
      '<details><summary>Añadir otro cobro</summary>' + elegirCobro() + '</details></section>' +
      '<section class="tarjeta"><h2>Categorías</h2><p class="pista">Tocad el icono para cambiarlo.</p><ul class="categorias">' + e.categorias.map(function (c) {
        return '<li><input type="color" value="' + c.color + '" data-cambio="color" data-id="' + esc(c.id) + '" aria-label="Color"><button class="icono elegir-icono" data-accion="icono" data-id="' + esc(c.id) + '" aria-label="Cambiar icono de ' + esc(c.nombre) + '">' + c.icono + '</button>' +
          (c.fija ? '<span class="texto">' + esc(c.nombre) + '</span>' : '<input type="text" value="' + esc(c.nombre) + '" data-cambio="nombre" data-id="' + esc(c.id) + '" maxlength="30" aria-label="Nombre"><button class="mini" data-accion="borrar-cat" data-id="' + esc(c.id) + '" aria-label="Borrar ' + esc(c.nombre) + '">🗑️</button>') + '</li>';
      }).join('') + '</ul><div class="nueva"><input type="text" id="nueva-cat" placeholder="Nueva categoría" maxlength="30"><button class="boton" data-accion="nueva-cat">Añadir</button></div></section>' +
      '<section class="tarjeta"><h2>Archivos subidos</h2>' + (Object.keys(archivos).length ? '<ul class="lista">' + Object.keys(archivos).map(function (a) {
        return '<li class="fila"><span class="texto"><b>' + esc(a) + '</b><small>' + archivos[a] + ' movimientos</small></span><button class="mini" data-accion="borrar-archivo" data-id="' + esc(a) + '">Quitar</button></li>';
      }).join('') + '</ul>' : '<p class="vacio">Ninguno todavía.</p>') + '</section>' +
      bloqueNube() + '<button class="boton ancho" data-accion="copia">Guardar una copia</button>' +
      '<label class="boton ancho">Recuperar una copia<input type="file" id="recuperar" accept=".json" hidden></label></section>' +
      '<section class="tarjeta"><h2>Recordatorio semanal</h2><p class="vacio">Pendiente. Llegará cuando la app esté en internet.</p></section>' +
      '<section class="tarjeta"><h2>Volver a subir los extractos</h2><p>Borra solo los movimientos. Se quedan las categorías, los iconos, lo que la app ha aprendido y vuestro cobro. Luego subís el extracto otra vez.</p><button class="boton ancho peligro" data-accion="borrar-movs">Borrar movimientos y empezar de nuevo</button></section>' +
      '<section class="tarjeta"><h2>Borrar lo antiguo</h2><p>Se borran los movimientos hasta el día que elijáis, ese incluido.</p><input type="date" id="hasta" aria-label="Borrar hasta este día"><button class="boton ancho peligro" data-accion="borrar-hasta">Borrar hasta ese día</button></section>' +
      '<section class="tarjeta"><h2>Empezar de cero</h2><button class="boton ancho peligro" data-accion="borrar-todo">Borrar todos los datos</button></section>';
  }

  /* ---------- Acceso y nube ---------- */

  function vistaAcceso() {
    return '<section class="tarjeta centro"><div class="grande-icono">🔒</div><h2>Entrar</h2><p>Solo hace falta una vez en cada aparato.</p>' +
      '<form id="acceso"><label class="campo">Correo<input type="email" name="correo" autocomplete="username" required></label>' +
      '<label class="campo">Contraseña<input type="password" name="contrasena" autocomplete="current-password" required></label>' +
      (S.errorAcceso ? '<p class="alerta">' + esc(S.errorAcceso) + '</p>' : '') +
      '<button class="boton principal ancho" type="submit"' + (S.entrando ? ' disabled' : '') + '>' + (S.entrando ? 'Entrando…' : 'Entrar') + '</button></form></section>';
  }

  function vistaElegirCopia() {
    return '<section class="tarjeta centro"><div class="grande-icono">⚖️</div><h2>Hay dos copias distintas</h2>' +
      '<p>En la nube hay <b>' + nube.conflicto.movimientos + '</b> movimientos. En este aparato hay <b>' + (S.demo ? S.real : S.estado).movimientos.length + '</b>.</p>' +
      '<p>¿Cuál vale? La otra se sustituye.</p><button class="boton ancho" data-accion="copia">Guardar antes una copia de este aparato</button>' +
      '<button class="boton principal ancho" data-accion="resolver" data-id="nube">Vale la de la nube</button>' +
      '<button class="boton ancho" data-accion="resolver" data-id="aparato">Vale la de este aparato</button></section>';
  }

  function bloqueNube() {
    if (!nube.activa) return '<section class="tarjeta"><h2>Copia de seguridad</h2><p>De momento los datos viven solo en este aparato.</p>';
    return '<section class="tarjeta"><h2>Vuestra cuenta</h2><p>' + esc(nube.sesion().correo) + '</p><p class="pista" id="estado-nube">' + esc(nube.estado) + '</p>' +
      '<button class="boton ancho" data-accion="sincronizar">Actualizar ahora</button><button class="boton ancho" data-accion="salir-cuenta">Cerrar sesión en este aparato</button></section>' +
      '<section class="tarjeta"><h2>Copia de seguridad</h2><p>Además de la nube, podéis guardar un archivo.</p>';
  }

  /* ---------- Hojas que se abren encima ---------- */

  function hoja() {
    var h = S.hoja;
    if (!h) return '';
    var dentro = '';
    if (h.tipo === 'rueda') {
      var cr = contexto();
      dentro = '<h2>En qué se ha ido</h2><p class="sub">' + nombrePeriodo(cr) + '</p><div class="rueda-grande">' + CH.quesito(enRueda(cr.items), cr.total || 1).replace(/data-accion="cat"/g, 'data-accion="trozo"') +
        leyenda(cr.items, cr.total).replace(/data-accion="cat"/g, 'data-accion="de-rueda"') + '<p class="pista">Tocad una categoría de la lista para ver sus gastos.</p></div>';
    } else if (h.tipo === 'icono') {
      var ci = categoria(h.id);
      dentro = '<h2>Icono de ' + esc(ci.nombre) + '</h2><div class="iconos">' + ICONOS.concat(S.estado.iconos).map(function (i) {
        return '<button data-accion="poner-icono" data-id="' + i + '"' + (i === ci.icono ? ' class="activo"' : '') + '>' + i + '</button>';
      }).join('') + '</div><div class="nueva"><input type="text" id="otro-icono" maxlength="8" placeholder="U otro emoji" aria-label="Otro emoji"><button class="boton" data-accion="poner-icono">Usar</button></div>';
    } else if (h.tipo === 'cat') {
      var c = contexto();
      if (h.id === '_resto') {
        var resto = enRueda(c.items).slice(5);
        dentro = '<h2>➕ Resto</h2>' + leyenda(resto, c.total);
      } else {
        var k = categoria(h.id);
        var movs = movsDeCategoria(c, h.id);
        dentro = '<h2>' + k.icono + ' ' + esc(k.nombre) + '</h2><p class="numero medio">' + CH.euros(c.r.porCat[h.id] || 0) + '</p><p class="sub">' + nombrePeriodo(c) + '</p>' +
          (S.estado.categorias.indexOf(k) >= 0 ? '<button class="boton ancho" data-accion="pct" data-id="' + esc(k.id) + '">' + (CH.sinPorcentaje(k) ? 'Contar en la rueda y el %' : 'Sacar de la rueda y el %') + '</button>' : '') + listaMovs(movs) + (h.id === 'otros' ? desplegableBizums(c) : '');
      }
    } else if (h.tipo === 'mov') {
      var m = movimiento(h.id);
      if (!m) return '';
      var clave = CH.claveComercio(m.concepto);
      var iguales = S.estado.movimientos.filter(function (x) { return claveRegla(x) === claveRegla(m); }).length;
      var esFijo = CH.pagosFijos(S.estado.movimientos, S.estado.fijos, CH.hoy()).some(function (f) { return f.clave === clave; });
      var esCobro = S.estado.cobros.indexOf(clave) >= 0;
      dentro = '<h2>' + esc(m.concepto) + '</h2><p class="numero medio' + (m.importe > 0 ? ' entra' : '') + '">' + CH.euros(m.importe) + '</p><p class="sub">' + CH.fechaLarga(m.fecha) + ' · ' + (CH.CUENTAS[m.cuenta] || '') + '</p>' +
        '<label class="campo">Categoría<select id="mov-cat">' + opcionesCategoria(m, m.cat) + '</select></label>' +
        (iguales > 1 ? '<label class="casilla"><input type="checkbox" id="mov-todos" checked> Cambiar también los otros ' + (iguales - 1) + ' parecidos</label>' : '') +
        '<button class="boton principal ancho" data-accion="guardar-mov">Guardar categoría</button>' +
        (m.importe < 0 ? '<button class="boton ancho" data-accion="fijo" data-id="' + (esFijo ? 'no' : 'si') + '">' + (esFijo ? 'Quitar de pagos fijos' : 'Es un pago fijo') + '</button>' : '') +
        (m.importe > 0 && m.cat === 'ingreso' ? '<button class="boton ancho" data-accion="mov-cobro">' + (esCobro ? 'Ya no es nuestro cobro' : 'Es nuestro cobro') + '</button>' : '') +
        (m.devuelve || (m.vinc && m.vinc.length) ? '<p class="frase">↩️ Devolución de ' + (m.vinc && m.vinc.length ? m.vinc.map(function (id) { var x = movimiento(id); return x ? '«' + esc(x.concepto) + '»' + (m.partes && m.partes[id] ? ' (' + CH.euros(m.partes[id]) + ')' : '') : ''; }).join(', ') : '«' + esc(m.devuelve) + '»') + '.</p><button class="boton ancho" data-accion="no-devuelve">No es una devolución</button>' : '') +
        (m.importe > 0 && !m.devuelve && !(m.vinc && m.vinc.length) && !esCobro ? '<button class="boton ancho" data-accion="devolver">↩️ Me lo están devolviendo</button>' : '') +
        '<button class="boton ancho peligro" data-accion="borrar-mov">Borrar este movimiento</button>';
    } else if (h.tipo === 'devolver') {
      dentro = hojaDevolver(h);
      if (!dentro) return '';
    } else if (h.tipo === 'confirmar') {
      dentro = '<h2>' + esc(h.titulo) + '</h2><p>' + esc(h.texto) + '</p><button class="boton ancho peligro" data-accion="confirmar">' + esc(h.boton) + '</button>';
    }
    if (h.deRueda) dentro = '<button class="boton ancho" data-accion="rueda">‹ Volver a la rueda</button>' + dentro;
    return '<div class="velo" data-accion="cerrar"></div><div class="hoja" role="dialog" aria-modal="true">' + dentro + '<button class="boton ancho" data-accion="cerrar">Cerrar</button></div>';
  }

  function confirmar(titulo, texto, boton, si) { S.hoja = { tipo: 'confirmar', titulo: titulo, texto: texto, boton: boton, si: si }; }

  function pintar() {
    CH.netoInvalidar();
    var vistas = { repaso: vistaRepaso, todo: vistaTodo, graficos: vistaGraficos, extracto: vistaExtracto, ajustes: vistaAjustes };
    document.documentElement.classList.toggle('letra-grande', S.estado.ajustes.letra === 'grande');
    $('#demo').hidden = !S.demo;
    $('#aviso').hidden = !S.aviso;
    $('#aviso-texto').textContent = S.aviso;
    var cerrado = nube.activa && !nube.sesion();
    var vista = cerrado ? vistaAcceso : nube.conflicto ? vistaElegirCopia : vistas[S.vista];
    var libre = !cerrado && !nube.conflicto;
    // No se borra lo que se está escribiendo en la pantalla de acceso.
    if (!(cerrado && $('#acceso') && !S.errorAcceso && !S.entrando)) $('main').innerHTML = vista();
    $('main').className = 'vista-' + (libre ? S.vista : 'acceso');
    $('#hoja').innerHTML = libre ? hoja() : '';
    $('nav').hidden = !libre;
    $('#ajustes').hidden = !libre;
    document.body.classList.toggle('con-hoja', libre && !!S.hoja);
    document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('activo', b.dataset.id === S.vista); });
  }

  function ir(vista) {
    if (vista === 'extracto') {
      if (S.demo) salirDemo();
      if (!S.subida || S.vista === 'extracto') S.subida = { paso: 'elegir' };
    }
    if (vista === 'repaso') S.paso = 0;
    S.vista = vista; S.hoja = null; S.mes = null; S.aviso = '';
    pintar(); window.scrollTo(0, 0);
  }

  function salirDemo() {
    if (!S.demo) return;
    S.estado = S.real; S.real = null; S.demo = false; S.paso = 0; S.mes = null; S.buscar = '';
  }

  function ponerCobro(clave) {
    if (S.estado.cobros.indexOf(clave) < 0) S.estado.cobros.push(clave);
    guardar();
  }

  // Enlaza un Bizum con sus gastos. Desde ahí, ninguno de los dos cuenta (suma cero).
  function nuevaHojaDev(id, partes) {
    return { tipo: 'devolver', id: id, partes: partes, extra: [], ocultos: [], editar: null, buscar: false, q: '', mes: '', dif: 'ingreso' };
  }
  function enlazar(bz, partes, dif) {
    bz.vinc = Object.keys(partes); bz.partes = {};
    bz.vinc.forEach(function (id) { bz.partes[id] = partes[id]; });
    bz.dif = dif && dif !== 'ingreso' ? dif : undefined;
    delete bz.noDev; delete bz.devuelve; delete bz.devId;
    if (!bz.dif) delete bz.dif;
    S.hoja = null; guardar();
    S.aviso = 'Hecho. Ese Bizum y esos gastos suman cero y ya no cuentan.';
  }

  var ACCIONES = {
    ir: function (id) { ir(id); return false; },
    demo: function () { S.real = S.estado; S.estado = CH.ejemplo(); S.estado.ajustes = S.real.ajustes; S.demo = true; S.paso = 0; },
    'salir-demo': function () { salirDemo(); S.vista = 'repaso'; S.hoja = null; },
    'cerrar-aviso': function () { S.aviso = ''; },
    paso: function (id) { S.paso = Math.max(0, Math.min(3, +id)); },
    'otra-idea': function () { S.idea++; },
    mes: function (id) { S.mes = +id; },
    punto: function (id) { S.graf.punto = +id; },
    'graf-rango': function (id) { S.graf.n = +id; S.graf.punto = null; },
    'graf-modo': function (id) { S.graf.modo = id; S.graf.punto = null; },
    'graf-chip': function (id) {
      var i = S.graf.sel.indexOf(id);
      if (i >= 0) { if (S.graf.sel.length > 1) S.graf.sel.splice(i, 1); } else S.graf.sel.push(id);
    },
    grupo: function (id) { S.grupo = id; },
    rueda: function () { S.hoja = { tipo: 'rueda' }; },
    // Se cambia solo lo necesario para que la hoja no salte arriba.
    trozo: function (id) {
      var c = contexto(), i = c.items.filter(function (x) { return x.id === id; })[0];
      if (!i) return false;
      var lineas = [''];
      (i.icono + ' ' + i.nombre).split(' ').forEach(function (p) {
        var n = lineas.length - 1;
        if (lineas[n].length > 2 && (lineas[n] + ' ' + p).length > 15) lineas.push(p); else lineas[n] += (lineas[n] ? ' ' : '') + p;
      });
      if (lineas.length > 3) lineas = [lineas[0], lineas[1], lineas[2] + '…'];
      $('.rueda-grande .q-titulo').innerHTML = lineas.map(function (l, n) {
        return '<tspan x="110" y="' + (100 - (lineas.length - 1 - n) * 14) + '">' + esc(l) + '</tspan>';
      }).join('');
      var pie = $('.rueda-grande .q-pc');
      if (!pie) { pie = document.createElementNS('http://www.w3.org/2000/svg', 'text'); pie.setAttribute('class', 'q-pc'); pie.setAttribute('x', 110); pie.setAttribute('y', 148); $('.rueda-grande .quesito').appendChild(pie); }
      pie.textContent = i.fuera ? 'fuera del %' : Math.round(i.valor * 100 / c.total) + ' %';
      $('.rueda-grande .q-total').textContent = CH.euros(i.valor, true);
      document.querySelectorAll('.rueda-grande .trozo').forEach(function (t) { t.classList.toggle('on', t.dataset.id === id); t.classList.toggle('apagado', t.dataset.id !== id); });
      return false;
    },
    'de-rueda': function (id) { S.hoja = { tipo: 'cat', id: id, deRueda: true }; },
    icono: function (id) { S.hoja = { tipo: 'icono', id: id }; },
    'poner-icono': function (id) {
      var v = CH.limpiarIcono(id || $('#otro-icono').value);
      if (!v) return;
      if (ICONOS.concat(S.estado.iconos).indexOf(v) < 0) S.estado.iconos.push(v);
      categoria(S.hoja.id).icono = v; S.hoja = null; guardar();
    },
    pct: function (id) { var k = categoria(id); k.sinPct = !CH.sinPorcentaje(k); guardar(); },
    cat: function (id) { S.hoja = { tipo: 'cat', id: id }; },
    mov: function (id) { S.hoja = { tipo: 'mov', id: id }; },
    cerrar: function () { S.hoja = null; },
    cobro: function (id) { ponerCobro(id); },
    'quitar-cobro': function (id) { S.estado.cobros = S.estado.cobros.filter(function (k) { return k !== id; }); guardar(); },
    'no-fijo': function (id) { S.estado.fijos[id] = false; guardar(); },
    fijo: function (id) { S.estado.fijos[CH.claveComercio(movimiento(S.hoja.id).concepto)] = id === 'si'; guardar(); },
    'mov-cobro': function () {
      var k = CH.claveComercio(movimiento(S.hoja.id).concepto);
      if (S.estado.cobros.indexOf(k) >= 0) ACCIONES['quitar-cobro'](k); else ponerCobro(k);
    },
    'guardar-mov': function () {
      var m = movimiento(S.hoja.id), cat = $('#mov-cat').value, todos = $('#mov-todos');
      var regla = claveRegla(m);
      if (!todos || todos.checked) {
        S.estado.movimientos.forEach(function (x) { if (claveRegla(x) === regla) x.cat = cat; });
        S.estado.reglas[regla] = cat;
      }
      m.cat = cat; S.hoja = null;
      // Lo que seguía sin organizar y se parece, se ordena ya.
      if (!todos || todos.checked) S.estado.movimientos.forEach(function (x) { if (x.cat === 'sin' && x.importe < 0) x.cat = CH.clasificar(x, S.estado.reglas); });
      guardar();
    },
    devolver: function () { S.hoja = nuevaHojaDev(S.hoja.id, {}); },
    'sug-si': function (id) {
      var p = id.split(':'), x = CH.sugerirDevoluciones(S.estado.movimientos, S.estado.cobros)[+p[0]];
      var o = x && x.opciones[+p[1]];
      if (!o) return;
      var ids = o.gastos.map(function (g) { return g.id; }), partes = asignar(x.bizum, ids);
      if (o.dif === 0) { enlazar(x.bizum, partes, null); return; }
      S.hoja = nuevaHojaDev(x.bizum.id, partes);
    },
    'sug-elegir': function (n) {
      var x = CH.sugerirDevoluciones(S.estado.movimientos, S.estado.cobros)[+n];
      if (x) S.hoja = nuevaHojaDev(x.bizum.id, {});
    },
    'sug-no': function (n) {
      var x = CH.sugerirDevoluciones(S.estado.movimientos, S.estado.cobros)[+n];
      if (x) { x.bizum.noDev = true; guardar(); }
    },
    'dev-editar': function (id) {
      var h = S.hoja, bz = movimiento(h.id);
      if (ACCIONES.__arrastre) { ACCIONES.__arrastre = false; return false; }
      if (!h.partes[id] && restoDev(h, bz) <= 0) return false;
      if (!h.partes[id] && h.extra.indexOf(id) < 0) h.extra.push(id);
      h.editar = id; h.buscar = false;
    },
    'dev-buscar': function () { S.hoja.buscar = true; S.hoja.q = ''; S.hoja.mes = ''; },
    'dev-atras': function () { S.hoja.editar = null; S.hoja.buscar = false; },
    'dev-fijar': function (id) { $('#dev-cant').value = CH.euros(+id).replace(' €', ''); $('#dev-err').textContent = ''; return false; },
    'dev-quitar': function () { var h = S.hoja; delete h.partes[h.editar]; h.editar = null; },
    'dev-poner': function () {
      var h = S.hoja, bz = movimiento(h.id), g = movimiento(h.editar), v = CH.aImporte($('#dev-cant').value), libre = restoDev(h, bz) + (h.partes[h.editar] || 0), e = '';
      if (!(v > 0)) e = 'Escribid una cantidad.';
      else if (v > libre) e = 'Solo quedan ' + CH.euros(libre) + ' del Bizum.';
      else if (v > -g.importe) e = 'Ese gasto es de ' + CH.euros(-g.importe) + '.';
      if (e) { $('#dev-err').textContent = e; return false; }
      h.partes[h.editar] = v; h.editar = null;
    },
    'guardar-dev': function () {
      var bz = movimiento(S.hoja.id), h = S.hoja;
      if (!bz || !Object.keys(h.partes).length) return;
      enlazar(bz, h.partes, restoDev(h, bz) > 0 ? h.dif : null);
    },
    'no-devuelve': function () {
      var m = movimiento(S.hoja.id);
      m.cat = 'ingreso'; delete m.devuelve; delete m.devId; delete m.vinc; delete m.partes; delete m.dif; m.noDev = true; S.hoja = null; guardar();
    },
    'borrar-mov': function () {
      var id = S.hoja.id;
      confirmar('¿Borrar este movimiento?', 'Dejará de contar en las cuentas.', 'Sí, borrar', function () {
        S.estado.movimientos = S.estado.movimientos.filter(function (m) { return m.id !== id; });
      });
    },
    confirmar: function () { var si = S.hoja.si; S.hoja = null; si(); if (S.sinGuardar) S.sinGuardar = false; else guardar(); },
    cuenta: function (id) {
      var u = S.subida; u.cuenta = id;
      if (u.lectura.movs.length) prepararRevision(); else u.paso = 'columnas';
    },
    columnas: function () { S.subida.paso = 'columnas'; },
    'usar-columnas': function () {
      var u = S.subida, n = function (id) { return +$('#' + id).value; };
      var mapa = { cabecera: n('col-inicio') - 2, fecha: n('col-fecha'), conceptos: n('col-concepto') >= 0 ? [n('col-concepto')] : [], importe: n('col-importe'), cargo: n('col-cargo'), abono: n('col-abono'), saldo: n('col-saldo') };
      u.lectura.mapa = mapa;
      var r = CH.filasAMovimientos(u.lectura.filas, mapa);
      if (!r.movs.length) { u.error = 'Con esas columnas no sale ningún movimiento. Revisad la fecha y el importe.'; return; }
      u.lectura.movs = r.movs; u.lectura.descartadas = r.descartadas;
      prepararRevision();
    },
    invertir: function () { prepararRevision(!S.subida.invertir); },
    signo: function (id) {
      var f = S.subida.filas[+id];
      f.m.importe = -f.m.importe; delete f.m.duda;
      f.m.cat = CH.clasificar(f.m, S.estado.reglas);
    },
    'cancelar-subida': function () { S.subida = { paso: 'elegir' }; },
    'guardar-subida': function () { guardarSubida(); window.scrollTo(0, 0); },
    letra: function (id) { S.estado.ajustes.letra = id; guardar(); },
    'nueva-cat': function () {
      var nombre = $('#nueva-cat').value.trim();
      if (!nombre) return;
      var colores = ['#C2571A', '#2563A6', '#7A8F1F', '#9C3D8F', '#0E7C66', '#8B5E3C'];
      var nueva = { id: 'c' + Date.now().toString(36), nombre: nombre, icono: '🏷️', color: colores[S.estado.categorias.length % colores.length] };
      var fin = S.estado.categorias.findIndex(function (c) { return c.id === 'otros'; });
      S.estado.categorias.splice(fin < 0 ? S.estado.categorias.length : fin, 0, nueva);
      S.hoja = { tipo: 'icono', id: nueva.id };
      guardar();
    },
    'borrar-cat': function (id) {
      confirmar('¿Borrar «' + categoria(id).nombre + '»?', 'Sus gastos pasarán a «Sin organizar».', 'Sí, borrar', function () {
        S.estado.categorias = S.estado.categorias.filter(function (c) { return c.id !== id; });
        S.estado.movimientos.forEach(function (m) { if (m.cat === id) m.cat = 'sin'; });
        Object.keys(S.estado.reglas).forEach(function (k) { if (S.estado.reglas[k] === id) delete S.estado.reglas[k]; });
      });
    },
    'borrar-archivo': function (id) {
      confirmar('¿Quitar «' + id + '»?', 'Se borran los movimientos que vinieron de ese archivo.', 'Sí, quitar', function () {
        S.estado.movimientos = S.estado.movimientos.filter(function (m) { return m.archivo !== id; });
      });
    },
    'borrar-hasta': function () {
      var f = $('#hasta').value;
      var n = f ? S.estado.movimientos.filter(function (m) { return m.fecha <= f; }).length : 0;
      if (!n) { S.aviso = f ? 'No hay movimientos hasta ese día.' : 'Elegid primero el día.'; return; }
      confirmar('¿Borrar ' + n + (n === 1 ? ' movimiento?' : ' movimientos?'), 'Son los del ' + CH.fechaLarga(f) + ' y anteriores. No se puede deshacer. Guardad antes una copia.', 'Sí, borrar', function () {
        S.estado.movimientos = S.estado.movimientos.filter(function (m) { return m.fecha > f; });
      });
    },
    'borrar-movs': function () {
      var n = S.estado.movimientos.length;
      if (!n) { S.aviso = 'No hay movimientos que borrar.'; return; }
      confirmar('¿Borrar los ' + n + ' movimientos?', 'Se quedan las categorías, los iconos, lo aprendido y vuestro cobro. Después subís el extracto otra vez. No se puede deshacer. Guardad antes una copia.', 'Sí, borrar movimientos', function () {
        S.estado.movimientos = []; S.vista = 'repaso'; S.paso = 0;
      });
    },
    copia: function () { CH.descargarCopia(S.demo ? S.real : S.estado); },
    resolver: function (id) { salirDemo(); nube.resolver(id); },
    sincronizar: function () { nube.sincronizar(); },
    'salir-cuenta': function () {
      confirmar('¿Cerrar sesión?', nube.pendiente() ? 'Ojo: hay cambios sin subir a la nube y se perderán. Guardad antes una copia.' : 'Los datos siguen en la nube. Se quitan de este aparato.', 'Sí, cerrar', function () {
        nube.salir(); S.estado = CH.estadoVacio(); CH.guardar(S.estado); S.vista = 'repaso'; S.paso = 0; S.sinGuardar = true;
      });
    },
    'borrar-todo': function () {
      confirmar('¿Borrar todo?', 'Se borran los movimientos, las categorías y los ajustes' + (nube.activa ? ' en todos los aparatos' : ' de este aparato') + '. No se puede deshacer. Guardad antes una copia.', 'Sí, borrar todo', function () {
        S.estado = CH.estadoVacio(); S.vista = 'repaso'; S.paso = 0;
      });
    }
  };

  // Deslizar a la derecha un gasto de la hoja del Bizum lo descarta y sale otro.
  (function () {
    var ini = null;
    document.addEventListener('pointerdown', function (ev) {
      var f = S.hoja && S.hoja.tipo === 'devolver' && !S.hoja.editar && !S.hoja.buscar && ev.target.closest('.lista.marcas .fila:not(.elegida)');
      ini = f ? { x: ev.clientX, y: ev.clientY, f: f, mov: false } : null;
    });
    document.addEventListener('pointermove', function (ev) {
      if (!ini) return;
      var dx = ev.clientX - ini.x, dy = ev.clientY - ini.y;
      if (!ini.mov && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) ini.mov = true;
      if (ini.mov) { ini.f.style.transform = 'translateX(' + Math.max(0, dx) + 'px)'; ini.f.style.opacity = Math.max(.3, 1 - dx / 300); }
    });
    function fin(ev) {
      if (!ini) return;
      var dx = ev.clientX - ini.x, f = ini.f, hubo = ini.mov;
      ini = null;
      if (hubo) ACCIONES.__arrastre = true;
      if (hubo && dx > 90) { S.hoja.ocultos.push(f.dataset.id); ACCIONES.__arrastre = false; pintar(); }
      else { f.style.transform = ''; f.style.opacity = ''; if (hubo) setTimeout(function () { ACCIONES.__arrastre = false; }, 0); }
    }
    document.addEventListener('pointerup', fin);
    document.addEventListener('pointercancel', function () { if (ini) { ini.f.style.transform = ''; ini.f.style.opacity = ''; ini = null; } });
  })();

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-accion]');
    if (!b || b.disabled) return;
    var accion = ACCIONES[b.dataset.accion];
    if (S.demo && !nube.conflicto && /^(copia|borrar-todo|borrar-hasta|borrar-movs)$/.test(b.dataset.accion)) { S.aviso = 'Esto es un ejemplo. Salid del ejemplo primero.'; pintar(); return; }
    if (accion && accion(b.dataset.id) !== false) pintar();
  });

  // En el ordenador, pasar el ratón por la rueda grande hace lo mismo que pulsar.
  document.addEventListener('pointerover', function (ev) {
    if (ev.pointerType !== 'mouse') return;
    var t = ev.target.closest('.rueda-grande [data-accion="trozo"], .rueda-grande [data-accion="de-rueda"]');
    if (t && !t.classList.contains('on')) ACCIONES.trozo(t.dataset.id);
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target, id = t.dataset.id;
    if (t.id === 'archivo' && t.files[0]) return leer(t.files[0]);
    if (t.id === 'recuperar' && t.files[0]) {
      if (S.demo) salirDemo();
      return t.files[0].text().then(function (txt) {
        var e = null;
        try { e = CH.validarEstado(JSON.parse(txt)); } catch (x) { /* no vale */ }
        if (!e) S.aviso = 'Ese archivo no es una copia de esta app.';
        else confirmar('¿Recuperar esta copia?', 'Tiene ' + e.movimientos.length + ' movimientos. Sustituye a lo que hay ahora.', 'Sí, recuperar', function () { S.estado = e; S.aviso = 'Copia recuperada.'; });
        pintar();
      });
    }
    if (t.dataset.cambio === 'dev-dif') { if (S.hoja) S.hoja.dif = t.value; return; }
    if (t.id === 'dev-mes' && S.hoja) { S.hoja.mes = t.value; $('#dev-res').innerHTML = resultadosDev(movimiento(S.hoja.id), S.hoja); return; }
    if (t.dataset.cambio === 'mes-sel') S.mes = +t.value;
    else if (t.dataset.cambio === 'cmp-a') S.cmpA = +t.value;
    else if (t.dataset.cambio === 'cmp-b') S.cmpB = +t.value;
    else if (t.dataset.cambio === 'incluir') S.subida.filas[+id].incluir = t.checked;
    else if (t.dataset.cambio === 'cat-nueva') {
      var m = S.subida.filas[+id].m, regla = claveRegla(m);
      S.subida.reglas[regla] = t.value;
      S.subida.filas.forEach(function (f) { if (claveRegla(f.m) === regla) f.m.cat = t.value; });
    } else if (t.dataset.cambio === 'color' || t.dataset.cambio === 'nombre') {
      var c = categoria(id);
      if (t.dataset.cambio === 'color') c.color = t.value; else if (t.value.trim()) c.nombre = t.value.trim();
      guardar();
    } else return;
    pintar();
  });

  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'dev-q' && S.hoja) { S.hoja.q = ev.target.value; $('#dev-res').innerHTML = resultadosDev(movimiento(S.hoja.id), S.hoja); return; }
    if (ev.target.id !== 'buscar') return;
    S.buscar = ev.target.value;
    $('#movs').innerHTML = agrupados();
  });

  ['dragover', 'drop'].forEach(function (tipo) {
    document.addEventListener(tipo, function (ev) {
      ev.preventDefault();
      if (tipo === 'drop' && S.vista === 'extracto' && S.subida.paso === 'elegir' && ev.dataTransfer.files[0]) leer(ev.dataTransfer.files[0]);
    });
  });

  document.addEventListener('submit', function (ev) {
    if (ev.target.id !== 'acceso') return;
    ev.preventDefault();
    var f = ev.target, correo = f.correo.value.trim(), contrasena = f.contrasena.value;
    var boton = f.querySelector('button'); boton.disabled = true; boton.textContent = 'Entrando…';
    S.errorAcceso = ''; S.entrando = true;
    nube.entrar(correo, contrasena).then(function () { S.entrando = false; S.vista = 'repaso'; S.paso = 0; pintar(); })
      .catch(function (e) { S.entrando = false; S.errorAcceso = e.message; pintar(); });
  });

  // Al volver a la app se mira si hay novedades.
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !S.subida) nube.sincronizar(); });
  window.addEventListener('online', function () { nube.sincronizar(); });

  // Pasar de tarjeta con el dedo.
  var toque = null;
  document.addEventListener('touchstart', function (ev) { toque = ev.target.closest('#tarjeta') ? ev.touches[0] : null; }, { passive: true });
  document.addEventListener('touchend', function (ev) {
    if (!toque) return;
    var dx = ev.changedTouches[0].clientX - toque.clientX, dy = ev.changedTouches[0].clientY - toque.clientY;
    toque = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) { ACCIONES.paso(S.paso + (dx < 0 ? 1 : -1)); pintar(); }
  }, { passive: true });

  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && S.hoja) { S.hoja = null; pintar(); } });

  S.listo = true;
  pintar();
  nube.sincronizar();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})(globalThis.CH);
