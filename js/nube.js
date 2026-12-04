// Acceso con contraseña y copia compartida entre aparatos (Supabase).
// La contraseña no se guarda: solo el permiso que devuelve el servidor.
(function (CH) {
  'use strict';
  var CLAVE = 'cuentas-hostia-nube';

  function sinDatos(e) {
    var vacio = CH.estadoVacio();
    return !e.movimientos.length && !e.cobros.length && JSON.stringify(e.categorias) === JSON.stringify(vacio.categorias);
  }

  // op: { config, pedir (fetch), almacen (localStorage), leer(), aplicar(estado), cambio() }
  CH.crearNube = function (op) {
    var url = String(op.config.url || '').replace(/\/+$/, '');
    var memoria = {};
    try { memoria = JSON.parse(op.almacen.getItem(CLAVE)) || {}; } catch (x) { memoria = {}; }
    var rev = 0, cola = Promise.resolve();
    var N = { activa: !!(url && op.config.clave), estado: '', conflicto: null };

    function anotar() { op.almacen.setItem(CLAVE, JSON.stringify(memoria)); }
    function decir(t) { N.estado = t; op.cambio(); }
    N.sesion = function () { return memoria.sesion || null; };
    N.pendiente = function () { return !!memoria.pendiente; };

    async function llamar(ruta, opciones, token) {
      var cab = { apikey: op.config.clave, 'Content-Type': 'application/json' };
      if (token) cab.Authorization = 'Bearer ' + token;
      Object.assign(cab, opciones.headers || {});
      var r = await op.pedir(url + ruta, { method: opciones.method || 'GET', headers: cab, body: opciones.body });
      var texto = await r.text(), json = null;
      try { json = texto ? JSON.parse(texto) : null; } catch (x) { /* respuesta rara */ }
      if (!r.ok) { var e = new Error('Servidor ' + r.status); e.status = r.status; throw e; }
      return json;
    }

    function guardarSesion(j) {
      memoria.sesion = { acceso: j.access_token, renovar: j.refresh_token, caduca: Date.now() + (j.expires_in || 3600) * 1000, uid: j.user.id, correo: j.user.email };
      anotar();
    }

    async function token() {
      var s = memoria.sesion;
      if (!s) throw new Error('Sin sesión');
      if (Date.now() < s.caduca - 60000) return s.acceso;
      try {
        guardarSesion(await llamar('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.renovar }) }));
      } catch (e) {
        if (e.status === 400 || e.status === 401 || e.status === 403) { delete memoria.sesion; anotar(); }
        throw e;
      }
      return memoria.sesion.acceso;
    }

    N.entrar = async function (correo, contrasena) {
      var j;
      try { j = await llamar('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: correo, password: contrasena }) }); }
      catch (e) {
        if (e.status === 400 || e.status === 401) throw new Error('El correo o la contraseña no son correctos.');
        throw new Error('No puedo conectar ahora. Probad más tarde.');
      }
      if (memoria.uid && memoria.uid !== j.user.id) { delete memoria.version; delete memoria.pendiente; }
      memoria.uid = j.user.id;
      guardarSesion(j);
      return N.sincronizar();
    };

    N.salir = function () {
      memoria = {}; N.conflicto = null; N.estado = '';
      op.almacen.removeItem(CLAVE);
    };

    async function bajar(t) {
      var filas = await llamar('/rest/v1/hogar?select=datos,version', {}, t);
      return filas && filas[0] || null;
    }

    function adoptar(fila) {
      var e = CH.validarEstado(fila.datos);
      if (!e) throw new Error('Datos de la nube ilegibles');
      memoria.version = fila.version; memoria.pendiente = false; anotar();
      op.aplicar(e);
    }

    // Devuelve false si otro aparato se ha adelantado.
    async function subir(t, anterior) {
      var marca = rev, datos = op.leer(), filas;
      if (anterior === null) {
        try { filas = await llamar('/rest/v1/hogar', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ datos: datos, version: 1 }) }, t); }
        catch (e) { if (e.status === 409) return false; throw e; }
      } else {
        filas = await llamar('/rest/v1/hogar?user_id=eq.' + encodeURIComponent(memoria.sesion.uid) + '&version=eq.' + anterior,
          { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ datos: datos, version: anterior + 1 }) }, t);
      }
      if (!filas || !filas.length) return false;
      memoria.version = filas[0].version; memoria.pendiente = rev !== marca; anotar();
      return true;
    }

    function chocar(fila) {
      N.conflicto = { fila: fila, movimientos: (fila.datos.movimientos || []).length };
    }

    async function paso() {
      if (!N.activa || !memoria.sesion || N.conflicto) return;
      decir('Sincronizando…');
      var t = await token();
      var fila = await bajar(t);
      if (!fila) {
        if (!await subir(t, null)) chocar(await bajar(t));
      } else if (memoria.version === undefined) {
        // Primera vez en este aparato.
        if (sinDatos(op.leer()) || JSON.stringify(op.leer()) === JSON.stringify(fila.datos)) adoptar(fila);
        else chocar(fila);
      } else if (fila.version === memoria.version) {
        if (memoria.pendiente && !await subir(t, fila.version)) chocar(await bajar(t));
      } else if (!memoria.pendiente) adoptar(fila);
      else chocar(fila);
      decir(N.conflicto ? 'Hay que elegir qué copia vale.' : 'Todo guardado en la nube.');
      if (memoria.pendiente && !N.conflicto) setTimeout(N.sincronizar, 0);
    }

    // Una sincronización cada vez.
    N.sincronizar = function () {
      cola = cola.then(paso).catch(function () {
        decir(memoria.sesion ? 'Sin conexión. Guardado en este aparato; se subirá después.' : 'Hay que volver a entrar.');
      });
      return cola;
    };

    var reloj = null;
    N.cambiado = function () {
      if (!N.activa) return;
      rev++; memoria.pendiente = true; anotar();
      clearTimeout(reloj);
      reloj = setTimeout(N.sincronizar, op.espera === undefined ? 1500 : op.espera);
    };

    N.resolver = function (cual) {
      var c = N.conflicto;
      if (!c) return cola;
      N.conflicto = null;
      if (cual === 'nube') { adoptar(c.fila); decir('Todo guardado en la nube.'); return cola; }
      memoria.version = c.fila.version; memoria.pendiente = true; anotar();
      return N.sincronizar();
    };

    return N;
  };
})(globalThis.CH = globalThis.CH || {});
