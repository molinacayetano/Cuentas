// Cuentas: meses de cobro a cobro, totales, repetidos, pagos fijos e ideas.
// Los importes van siempre en céntimos. Las fechas, como "AAAA-MM-DD".
(function (CH) {
  'use strict';

  var DIA = 86400000;
  function aDias(f) { return Math.round(Date.parse(f + 'T00:00:00Z') / DIA); }
  function deDias(n) { return new Date(n * DIA).toISOString().slice(0, 10); }
  CH.aDias = aDias;
  CH.deDias = deDias;

  CH.hoy = function () {
    var d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };

  function sumarMeses(f, n) {
    var p = f.split('-').map(Number);
    var ultimo = new Date(Date.UTC(p[0], p[1] - 1 + n + 1, 0)).getUTCDate();
    return new Date(Date.UTC(p[0], p[1] - 1 + n, Math.min(p[2], ultimo))).toISOString().slice(0, 10);
  }

  CH.euros = function (cent, sinDecimales) {
    var n = Math.abs(cent) / 100;
    var partes = n.toFixed(sinDecimales ? 0 : 2).split('.');
    var entero = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (cent < 0 ? '−' : '') + entero + (partes[1] ? ',' + partes[1] : '') + ' €';
  };

  var NOMBRES_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  CH.fechaLarga = function (f) {
    var p = f.split('-').map(Number);
    return p[2] + ' de ' + NOMBRES_MES[p[1] - 1];
  };
  CH.fechaCorta = function (f) {
    var p = f.split('-').map(Number);
    return p[2] + ' ' + NOMBRES_MES[p[1] - 1].slice(0, 3) + (p[0] !== Number(CH.hoy().slice(0, 4)) ? ' ' + p[0] : '');
  };

  CH.esCobro = function (m, cobros) {
    if (CH.esNomina(m)) return true;
    return m.importe > 0 && m.cat === 'ingreso' && CH.puedeSerCobro(m) && cobros.indexOf(CH.claveComercio(m.concepto)) >= 0;
  };

  // Una nómina clara: dinero que entra con la palabra nómina o salario. Un Bizum nunca es cobro.
  CH.esNomina = function (m) {
    return m.importe > 0 && m.cat === 'ingreso' && /\b(NOMINA|SALARIO)\b/.test(CH.normalizar(m.concepto));
  };
  // Dinero que no puede ser el cobro del mes: Bizum, devoluciones y cantidades pequeñas.
  CH.puedeSerCobro = function (m) {
    var t = CH.normalizar(m.concepto);
    return m.importe >= 20000 && !/BIZUM|DEVOLUC|REEMBOLSO|ANULAC/.test(t);
  };

  // Un mes empieza con un cobro. Dos cobros cercanos (menos de 20 días) son el mismo mes.
  CH.periodos = function (movs, cobros) {
    var inicios = [];
    movs.filter(function (m) { return CH.esCobro(m, cobros); })
      .map(function (m) { return m.fecha; }).sort()
      .forEach(function (f) {
        if (!inicios.length || aDias(f) - aDias(inicios[inicios.length - 1]) >= 20) inicios.push(f);
      });
    return inicios.map(function (f, i) {
      return { desde: f, hasta: i + 1 < inicios.length ? deDias(aDias(inicios[i + 1]) - 1) : null };
    });
  };

  CH.enPeriodo = function (movs, p) {
    if (!p) return movs.slice();
    return movs.filter(function (m) { return m.fecha >= p.desde && (!p.hasta || m.fecha <= p.hasta); });
  };

  // El pago de una tarjeta no cuenta si ya está subido el detalle de esa tarjeta.
  CH.categoriaReal = function (m, todos) {
    var nt = CH.neto(todos);
    if (nt.bizums[m.id]) return 'traspaso';
    if (nt.compras[m.id] && nt.compras[m.id].neutro >= -m.importe) return 'traspaso';
    if (m.cat !== 'tarjeta') return m.cat;
    var cuenta = /CORTE INGLES|\bE\.?C\.?I\b/.test(CH.normalizar(m.concepto)) ? 'eci' : 'tarjeta';
    var d = aDias(m.fecha);
    var hayDetalle = todos.some(function (x) {
      if (x.cuenta !== cuenta || x.importe >= 0) return false;
      var dx = aDias(x.fecha);
      return dx <= d && dx >= d - 45;
    });
    return hayDetalle ? 'traspaso' : 'tarjeta';
  };

  // Categorías que suman en las cuentas pero no entran en la rueda ni en los porcentajes.
  // Si nadie lo ha elegido, la cotización queda fuera.
  CH.sinPorcentaje = function (c) {
    if (!c) return false;
    return typeof c.sinPct === 'boolean' ? c.sinPct : /cotizaci/i.test(c.nombre);
  };

  // Saldo de la cuenta principal según el último extracto. Null si el banco no lo trae.
  CH.saldoBanco = function (movs) {
    var con = movs.filter(function (m) { return m.cuenta === 'principal' && Number.isInteger(m.saldo); });
    if (!con.length) return null;
    var fecha = con.reduce(function (u, m) { return m.fecha > u ? m.fecha : u; }, '');
    var dia = con.filter(function (m) { return m.fecha === fecha; });
    // El último del día es aquel cuyo saldo no es el punto de partida de otro.
    var ultimo = dia.filter(function (m) {
      return !dia.some(function (x) { return x !== m && x.saldo - x.importe === m.saldo; });
    })[0] || dia[0];
    return { saldo: ultimo.saldo, fecha: fecha };
  };

  // Bizums recibidos sin explicar (de los últimos 60 días de datos) y, para cada uno, hasta 3 grupos de
  // 1 a 3 gastos recientes cuya suma se parece al Bizum (un gasto: menos de 3 € o un 10 % de diferencia; dos o tres: menos de 1 € o un 2 %).
  // Solo se propone: tu padre decide.
  CH.sugerirDevoluciones = function (movs, cobros) {
    var usadas = {}, ultima = '', cub = CH.cubiertoPorOtros(movs, null);
    movs.forEach(function (m) { if (cub[m.id] >= -m.importe) usadas[m.id] = true; if (m.fecha > ultima) ultima = m.fecha; });
    if (!ultima) return [];
    var desde = aDias(ultima) - 60, res = [];
    movs.filter(function (b) {
      return b.importe >= 100 && b.cat === 'ingreso' && !(b.vinc && b.vinc.length) && !b.devuelve && !b.noDev && aDias(b.fecha) >= desde &&
        /BIZUM/.test(CH.normalizar(b.concepto)) && !CH.esCobro(b, cobros || []);
    }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).forEach(function (b) {
      var pool = movs.filter(function (x) {
        if (x.importe >= 0 || usadas[x.id] || x.cat === 'traspaso' || x.cat === 'tarjeta' || x.cat === 'ingreso') return false;
        var dias = aDias(b.fecha) - aDias(x.fecha);
        return dias >= -2 && dias <= 30;
      }).sort(function (p, q) { return p.fecha < q.fecha ? 1 : -1; }).slice(0, 24);
      var tol = Math.max(300, b.importe * 0.1), cand = [];
      function prueba(g) {
        var suma = g.reduce(function (t, x) { return t - x.importe; }, 0), dif = Math.abs(suma - b.importe);
        if (dif <= (g.length > 1 ? Math.max(100, b.importe * 0.02) : tol)) cand.push({ gastos: g, suma: suma, dif: dif });
      }
      for (var i = 0; i < pool.length; i++) {
        prueba([pool[i]]);
        for (var j = i + 1; j < pool.length; j++) {
          prueba([pool[i], pool[j]]);
          for (var k = j + 1; k < pool.length; k++) prueba([pool[i], pool[j], pool[k]]);
        }
      }
      cand.sort(function (p, q) { return p.dif - q.dif || p.gastos.length - q.gastos.length; });
      var opciones = cand.slice(0, 3);
      if (opciones.length) opciones[0].gastos.forEach(function (x) { usadas[x.id] = true; });
      res.push({ bizum: b, opciones: opciones });
    });
    return res;
  };

  // Bizum que devuelve gastos: juego de suma cero. Ni el Bizum ni los gastos enlazados cuentan.
  // Lo que no cuadra (de más o de menos) va a donde diga el Bizum en `dif`.
  var cacheNeto = null;
  CH.netoInvalidar = function () { cacheNeto = null; };

  // Cuánto de cada gasto ya pagan otros Bizums (sin contar el de `excepto`). Sin importes guardados = todo el gasto.
  CH.cubiertoPorOtros = function (todos, excepto) {
    var r = {};
    todos.forEach(function (b) {
      if (b.id === excepto || !b.vinc) return;
      b.vinc.forEach(function (id) { r[id] = (r[id] || 0) + (b.partes ? (b.partes[id] || 0) : Infinity); });
    });
    return r;
  };
  CH.neto = function (todos) {
    if (cacheNeto && cacheNeto.ref === todos && cacheNeto.n === todos.length) return cacheNeto.val;
    var res = { compras: {}, bizums: {} }, por = null;
    todos.forEach(function (b) {
      if (!b.vinc || !b.vinc.length) return;
      if (!por) { por = {}; todos.forEach(function (m) { por[m.id] = m; }); }
      var compras = b.vinc.map(function (id) { return por[id]; }).filter(function (x) { return x && x.importe < 0; });
      if (!compras.length) return;
      if (b.partes) {
        // Importes elegidos por tu padre: cada gasto se neutraliza solo en lo que dijo. El resto del Bizum va a `dif`.
        var queda = b.importe, otra2 = b.dif && b.dif !== 'ingreso' && b.dif !== 'orig' ? b.dif : null;
        compras.forEach(function (x) {
          var n = Math.min(-x.importe, b.partes[x.id] || 0, Math.max(queda, 0)), antes = res.compras[x.id];
          queda -= n;
          res.compras[x.id] = { neutro: Math.min(-x.importe, (antes ? antes.neutro : 0) + n), destino: null };
        });
        res.bizums[b.id] = { exceso: Math.max(queda, 0), otra: otra2 };
        return;
      }
      var suma = compras.reduce(function (t, x) { return t - x.importe; }, 0), resto = b.importe;
      var otra = b.dif && b.dif !== 'ingreso' && b.dif !== 'orig' ? b.dif : null;
      compras.forEach(function (x) {
        var n = Math.min(-x.importe, Math.max(resto, 0));
        resto -= n;
        res.compras[x.id] = { neutro: n, destino: otra };
      });
      res.bizums[b.id] = { exceso: Math.max(b.importe - suma, 0), otra: otra };
    });
    cacheNeto = { ref: todos, n: todos.length, val: res };
    return res;
  };

  CH.resumen = function (movs, todos) {
    var entra = 0, sale = 0, porCat = {}, nt = CH.neto(todos);
    movs.forEach(function (m) {
      var z = nt.bizums[m.id];
      if (z) {
        if (z.exceso > 0) {
          if (z.otra) { porCat[z.otra] = (porCat[z.otra] || 0) - z.exceso; sale -= z.exceso; } else entra += z.exceso;
        }
        return;
      }
      var c = CH.categoriaReal(m, todos), imp = m.importe, k = nt.compras[m.id];
      if (c === 'traspaso') return;
      if (k && k.neutro > 0) { imp = m.importe + k.neutro; if (k.destino) c = k.destino; }
      if (c === 'ingreso') { entra += imp; return; }
      porCat[c] = (porCat[c] || 0) - imp; // una devolución resta
      sale -= imp;
    });
    return { entra: entra, sale: sale, queda: entra - sale, porCat: porCat };
  };

  CH.frase = function (r) {
    if (!r.entra) return 'Todavía no veo dinero que haya entrado en este mes.';
    if (r.queda < 0) return 'Este mes ha salido más de lo que ha entrado. Conviene mirar en qué.';
    var parte = r.sale / r.entra;
    if (parte < 0.5) return 'Vais tranquilos.';
    if (parte < 0.85) return 'Vais bien. Todavía queda margen.';
    return 'Queda poco margen. Conviene ir con calma.';
  };

  function palabras(c) {
    return CH.claveComercio(c).split(' ').filter(function (p) { return p.length >= 4; });
  }
  function seParecen(a, b) {
    if (a.saldo != null && b.saldo != null && a.saldo === b.saldo) return true;
    var pb = palabras(b.concepto);
    return palabras(a.concepto).some(function (p) { return pb.indexOf(p) >= 0; });
  }
  function claveExacta(m) {
    return [m.fecha, m.importe, CH.normalizar(m.concepto), m.saldo == null ? '' : m.saldo, m.cuenta].join('|');
  }

  // Marca lo que ya estaba guardado. Dos cargos iguales dentro del mismo archivo se respetan.
  CH.marcarRepetidos = function (nuevos, existentes) {
    var usados = new Set();
    var exactos = {};
    existentes.forEach(function (e, i) { (exactos[claveExacta(e)] = exactos[claveExacta(e)] || []).push(i); });
    var marcas = nuevos.map(function (n) {
      var lista = exactos[claveExacta(n)];
      if (lista && lista.length) { usados.add(lista.shift()); return 'repetido'; }
      return null;
    });
    nuevos.forEach(function (n, i) {
      if (marcas[i]) return;
      for (var j = 0; j < existentes.length; j++) {
        var e = existentes[j];
        if (!usados.has(j) && e.fecha === n.fecha && e.importe === n.importe && seParecen(n, e)) {
          usados.add(j); marcas[i] = 'parecido'; return;
        }
      }
    });
    return marcas;
  };

  function mediana(v) {
    var s = v.slice().sort(function (a, b) { return a - b; });
    return s[Math.floor(s.length / 2)];
  }

  var RITMOS = [
    { nombre: 'cada mes', meses: 1, min: 25, max: 35 },
    { nombre: 'cada dos meses', meses: 2, min: 55, max: 66 },
    { nombre: 'cada tres meses', meses: 3, min: 82, max: 100 },
    { nombre: 'cada año', meses: 12, min: 350, max: 380 }
  ];
  // Recibos que cambian cada vez (luz, agua, gas, teléfono): se estiman con los últimos tres.
  var VARIABLES = ['suministros', 'telefono'];
  var NO_AUTOMATICO = ['super', 'restaurantes', 'coche', 'efectivo', 'transporte', 'salud', 'compras', 'ocio', 'traspaso', 'ingreso'];

  // Pagos que se repiten. "marcas" guarda lo que la persona ha marcado o quitado a mano.
  CH.pagosFijos = function (movs, marcas, hoy) {
    var grupos = {};
    movs.forEach(function (m) {
      if (m.importe >= 0 || m.cat === 'traspaso') return;
      var k = CH.claveComercio(m.concepto);
      (grupos[k] = grupos[k] || []).push(m);
    });
    var salida = [];
    Object.keys(grupos).forEach(function (k) {
      if (marcas[k] === false) return;
      var g = grupos[k].sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });
      var ultimo = g[g.length - 1];
      var saltos = [];
      for (var i = 1; i < g.length; i++) {
        var d = aDias(g[i].fecha) - aDias(g[i - 1].fecha);
        if (d > 5) saltos.push(d);
      }
      var ritmo = null;
      if (saltos.length) {
        var med = mediana(saltos);
        ritmo = RITMOS.filter(function (r) { return med >= r.min && med <= r.max; })[0] || null;
      }
      if (marcas[k] !== true) {
        if (!ritmo || NO_AUTOMATICO.indexOf(ultimo.cat) >= 0) return;
        var tipico = mediana(g.map(function (m) { return -m.importe; }));
        if (VARIABLES.indexOf(ultimo.cat) < 0 && g.some(function (m) { return Math.abs(-m.importe - tipico) > tipico * 0.35; })) return;
      }
      ritmo = ritmo || RITMOS[0];
      var proximo = sumarMeses(ultimo.fecha, ritmo.meses);
      // Si lleva dos turnos sin aparecer, se deja de anunciar.
      if (marcas[k] !== true && aDias(hoy) > aDias(sumarMeses(ultimo.fecha, ritmo.meses * 2))) return;
      var recientes = g.slice(-3).map(function (m) { return -m.importe; });
      var variable = VARIABLES.indexOf(ultimo.cat) >= 0 && recientes.length > 1 && Math.max.apply(null, recientes) - Math.min.apply(null, recientes) > 0.1 * Math.max.apply(null, recientes);
      var importe = variable ? Math.round(recientes.reduce(function (s, x) { return s + x; }, 0) / recientes.length) : -ultimo.importe;
      salida.push({ clave: k, concepto: ultimo.concepto, importe: importe, cat: ultimo.cat, ritmo: ritmo.nombre, proximo: proximo, aMano: marcas[k] === true,
        variable: variable, min: Math.min.apply(null, recientes), max: Math.max.apply(null, recientes), mensual: Math.round(importe / ritmo.meses) });
    });
    return salida.sort(function (a, b) { return a.proximo < b.proximo ? -1 : 1; });
  };

  // Ideas de ahorro con reglas sencillas. Sin consejos de inversión.
  CH.ideas = function (estado, periodos, indice) {
    var todos = estado.movimientos;
    var p = periodos[indice] || null;
    var movs = CH.enPeriodo(todos, p);
    var r = CH.resumen(movs, todos);
    var nombre = function (id) {
      var c = estado.categorias.filter(function (x) { return x.id === id; })[0] || CH.ESPECIALES[id];
      return c ? c.nombre : id;
    };
    var ideas = [];
    // Pagos que no se pueden negociar: no se proponen como ahorro.
    var OBLIGADOS = ['vivienda', 'impuestos', 'seguros'];
    var obligado = function (id) { return OBLIGADOS.indexOf(id) >= 0 || CH.sinPorcentaje(estado.categorias.filter(function (x) { return x.id === id; })[0]); };

    var iguales = {};
    movs.forEach(function (m) {
      if (m.importe >= 0 || ['efectivo', 'transporte', 'restaurantes', 'traspaso', 'impuestos'].indexOf(m.cat) >= 0) return;
      var k = [m.fecha, m.importe, CH.claveComercio(m.concepto), m.cuenta].join('|');
      (iguales[k] = iguales[k] || []).push(m);
    });
    Object.keys(iguales).forEach(function (k) {
      var g = iguales[k];
      if (g.length > 1) ideas.push({ icono: '👀', texto: 'Hay ' + g.length + ' cargos iguales de «' + g[0].concepto + '» el ' + CH.fechaLarga(g[0].fecha) + ', de ' + CH.euros(-g[0].importe) + ' cada uno. Conviene mirarlo.' });
    });

    if (indice > 0 && p) {
      var ant = periodos[indice - 1];
      var ultima = movs.reduce(function (u, m) { return m.fecha > u ? m.fecha : u; }, p.desde);
      var tope = deDias(aDias(ant.desde) + (aDias(ultima) - aDias(p.desde)));
      var ra = CH.resumen(CH.enPeriodo(todos, { desde: ant.desde, hasta: tope < ant.hasta ? tope : ant.hasta }), todos);
      Object.keys(r.porCat)
        .map(function (c) { return { c: c, mas: r.porCat[c] - (ra.porCat[c] || 0), antes: ra.porCat[c] || 0 }; })
        .filter(function (x) { return !obligado(x.c) && x.antes > 0 && x.mas >= 2000 && x.mas >= x.antes * 0.2; })
        .sort(function (a, b) { return b.mas - a.mas; }).slice(0, 2)
        .forEach(function (x) {
          ideas.push({ icono: '📈', texto: 'En ' + nombre(x.c) + ' lleváis ' + CH.euros(x.mas) + ' más que a estas alturas del mes anterior.' });
        });
    }

    var subs = movs.filter(function (m) { return m.cat === 'suscripciones' && m.importe < 0; });
    if (subs.length) {
      ideas.push({ icono: '🔁', texto: 'Las suscripciones suman ' + CH.euros(r.porCat.suscripciones || 0) + ' este mes. ¿Las usáis todas?' });
    }

    var sinOrg = movs.filter(function (m) { return m.cat === 'sin' && m.importe < 0; });
    if (sinOrg.length) {
      ideas.push({ icono: '🧩', texto: 'Quedan ' + sinOrg.length + (sinOrg.length === 1 ? ' gasto' : ' gastos') + ' sin organizar (' + CH.euros(r.porCat.sin || 0) + '). Si los ordenáis, el quesito será más exacto.' });
    }

    var fuera = function (id) { return CH.sinPorcentaje(estado.categorias.filter(function (x) { return x.id === id; })[0]); };
    var base = Object.keys(r.porCat).reduce(function (s, c) { return fuera(c) ? s - r.porCat[c] : s; }, r.sale);
    var mayor = Object.keys(r.porCat).filter(function (c) { return c !== 'sin' && c !== 'otros' && !obligado(c) && r.porCat[c] > 0; })
      .sort(function (a, b) { return r.porCat[b] - r.porCat[a]; })[0];
    if (mayor && base > 0) {
      ideas.push({ icono: '🔎', texto: 'Lo que más se lleva es ' + nombre(mayor) + ': ' + CH.euros(r.porCat[mayor]) + ' (' + Math.round(r.porCat[mayor] * 100 / base) + ' de cada 100 € gastados).' });
    }
    return ideas;
  };
})(globalThis.CH = globalThis.CH || {});
