// Guardado en el aparato, copia de seguridad y ejemplo inventado.
(function (CH) {
  'use strict';
  var CLAVE = 'cuentas-hostia-v1';

  CH.estadoVacio = function () {
    return {
      version: 1,
      conTabaco: true, conRegalos: true, iconos: [], movimientos: [],
      categorias: JSON.parse(JSON.stringify(CH.CATEGORIAS_INICIALES)),
      reglas: {},
      cobros: [],
      fijos: {},
      ajustes: { letra: 'normal' }
    };
  };

  // El icono se pinta tal cual en la página: se quita todo lo que pueda ser código.
  CH.limpiarIcono = function (t) { return String(t || '').replace(/[<>&"'\s]/g, '').slice(0, 8); };

  // La categoría Tabaco llega una sola vez a quien ya usaba la app. Si la borra, no vuelve.
  function ponerTabaco(e) {
    if (e.conTabaco) return;
    e.conTabaco = true;
    if (e.categorias.some(function (c) { return c.id === 'tabaco'; })) return;
    var suya = e.categorias.filter(function (c) { return c.nombre.trim().toLowerCase() === 'tabaco'; })[0];
    if (suya) {
      var vieja = suya.id; suya.id = 'tabaco';
      e.movimientos.forEach(function (m) { if (m.cat === vieja) m.cat = 'tabaco'; });
      Object.keys(e.reglas || {}).forEach(function (k) { if (e.reglas[k] === vieja) e.reglas[k] = 'tabaco'; });
      return;
    }
    var i = e.categorias.findIndex(function (c) { return c.id === 'otros'; });
    e.categorias.splice(i < 0 ? e.categorias.length : i, 0, { id: 'tabaco', nombre: 'Tabaco', icono: '🚬', color: '#7A6A5A' });
  }

  // La categoría Regalos llega una sola vez, igual que Tabaco. Sin reglas: los regalos se marcan a mano.
  function ponerRegalos(e) {
    if (e.conRegalos) return;
    e.conRegalos = true;
    if (e.categorias.some(function (c) { return c.id === 'regalos' || c.nombre.trim().toLowerCase() === 'regalos'; })) return;
    var i = e.categorias.findIndex(function (c) { return c.id === 'otros'; });
    e.categorias.splice(i < 0 ? e.categorias.length : i, 0, { id: 'regalos', nombre: 'Regalos', icono: '🎁', color: '#C2569B' });
  }

  CH.validarEstado = function (e) {
    if (!e || e.version !== 1 || !Array.isArray(e.movimientos) || !Array.isArray(e.categorias)) return null;
    var bien = e.movimientos.every(function (m) {
      return m && typeof m.concepto === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.fecha) && Number.isInteger(m.importe) && typeof m.cat === 'string';
    }) && e.categorias.every(function (c) {
      return c && /^[a-z0-9_-]+$/i.test(c.id) && typeof c.nombre === 'string' && /^#[0-9a-f]{6}$/i.test(c.color);
    });
    if (!bien) return null;
    e.categorias.forEach(function (c) { c.icono = CH.limpiarIcono(c.icono) || '🏷️'; });
    ponerTabaco(e);
    ponerRegalos(e);
    var base = CH.estadoVacio();
    Object.keys(base).forEach(function (k) { if (e[k] === undefined) e[k] = base[k]; });
    e.iconos = (Array.isArray(e.iconos) ? e.iconos : []).map(CH.limpiarIcono).filter(Boolean);
    return e;
  };

  CH.cargar = function () {
    try {
      var t = localStorage.getItem(CLAVE);
      if (!t) return { estado: CH.estadoVacio() };
      var e = CH.validarEstado(JSON.parse(t));
      if (e) return { estado: e };
    } catch (x) { /* se avisa abajo */ }
    // No se pierde lo que había: se aparta antes de empezar de cero.
    try { localStorage.setItem(CLAVE + '-apartado', localStorage.getItem(CLAVE)); } catch (x) { /* sin sitio */ }
    return { estado: CH.estadoVacio(), error: true };
  };

  CH.guardar = function (estado) {
    try { localStorage.setItem(CLAVE, JSON.stringify(estado)); return true; }
    catch (x) { return false; }
  };

  CH.descargarCopia = function (estado) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(estado)], { type: 'application/json' }));
    a.download = 'copia-cuentas-' + CH.hoy() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };

  // Datos totalmente inventados, solo para enseñar cómo se ve. Nunca se guardan.
  CH.ejemplo = function () {
    var e = CH.estadoVacio();
    var hoy = CH.aDias(CH.hoy());
    var inicio = hoy - 12;
    var filas = [];
    function mes(base, esActual) {
      var l = [
        [0, 'NOMINA EMPRESA INVENTADA', 245000],
        [1, 'RECIBO HIPOTECA BANCO EJEMPLO', -62000],
        [2, 'MERCADONA', -8450], [2, 'NETFLIX.COM', -1399],
        [3, 'REPSOL ESTACION DE SERVICIO', -6000], [3, 'RECIBO IBERDROLA CLIENTES', -7840],
        [4, 'RESTAURANTE EL EJEMPLO', esActual ? -9600 : -3200],
        [5, 'FARMACIA CENTRAL', -2315], [5, 'RECIBO MOVISTAR', -8900],
        [6, 'LIDL', -5320], [7, 'CAJERO AUTOMATICO', -10000],
        [8, 'ZARA', -4995], [8, 'SPOTIFY', -1099],
        [9, 'COMISION MANTENIMIENTO CUENTA', -1500], [9, 'RECIBO MAPFRE SEGURO HOGAR', -3150],
        [10, 'MERCADONA', -10230], [11, 'BIZUM ENVIADO A PERSONA INVENTADA', -2500],
        [11, 'CAFETERIA LA PLAZA', -1240],
        [5, 'ESTANCO EL EJEMPLO', -4000], [8, 'ESTANCO EL EJEMPLO', -5500], [9, 'BIZUM RECIBIDO DE PERSONA INVENTADA', 4000], [12, 'BIZUM RECIBIDO DE OTRA PERSONA INVENTADA', 6740]
      ];
      if (!esActual) l.push([16, 'MERCADONA', -11200], [20, 'PARKING CENTRO', -1450], [24, 'DECATHLON', -6400]);
      l.forEach(function (x) { filas.push([base + x[0], x[1], x[2]]); });
    }
    mes(inicio - 30, false);
    mes(inicio, true);
    e.movimientos = filas.map(function (x, i) {
      var m = { id: 'ej' + i, fecha: CH.deDias(x[0]), concepto: x[1], importe: x[2], saldo: null, cuenta: 'principal', archivo: 'ejemplo' };
      m.cat = CH.clasificar(m, {});
      return m;
    });
    e.cobros = [CH.claveComercio('NOMINA EMPRESA INVENTADA')];
    return e;
  };
})(globalThis.CH = globalThis.CH || {});
