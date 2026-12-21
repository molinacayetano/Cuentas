// Categorías y reglas para repartir los movimientos. Todo se hace en el aparato, sin IA.
(function (CH) {
  'use strict';

  CH.CATEGORIAS_INICIALES = [
    { id: 'vivienda', nombre: 'Hipoteca o alquiler', icono: '🏠', color: '#2F6690' },
    { id: 'suministros', nombre: 'Luz, agua y gas', icono: '💡', color: '#E5A50A' },
    { id: 'telefono', nombre: 'Teléfono e internet', icono: '📱', color: '#7B5EA7' },
    { id: 'super', nombre: 'Supermercado', icono: '🛒', color: '#3A8F4B' },
    { id: 'restaurantes', nombre: 'Restaurantes y bares', icono: '🍽️', color: '#E0662A' },
    { id: 'coche', nombre: 'Coche y gasolina', icono: '🚗', color: '#B23A48' },
    { id: 'transporte', nombre: 'Transporte', icono: '🚆', color: '#1B8A9F' },
    { id: 'salud', nombre: 'Salud', icono: '💊', color: '#D6487E' },
    { id: 'seguros', nombre: 'Seguros', icono: '🛡️', color: '#4C566A' },
    { id: 'suscripciones', nombre: 'Suscripciones', icono: '🔁', color: '#5A67D8' },
    { id: 'compras', nombre: 'Ropa y compras', icono: '🛍️', color: '#A0522D' },
    { id: 'ocio', nombre: 'Ocio y viajes', icono: '✈️', color: '#12A38C' },
    { id: 'impuestos', nombre: 'Impuestos y banco', icono: '🏛️', color: '#6B7A3A' },
    { id: 'efectivo', nombre: 'Efectivo', icono: '💶', color: '#8C6D1F' },
    { id: 'tabaco', nombre: 'Tabaco', icono: '🚬', color: '#7A6A5A' },
    { id: 'regalos', nombre: 'Regalos', icono: '🎁', color: '#C2569B' },
    { id: 'otros', nombre: 'Otros', icono: '📦', color: '#8A8F98', fija: true },
    { id: 'sin', nombre: 'Sin organizar', icono: '❓', color: '#C3C8D0', fija: true }
  ];

  // No son gastos normales: no se pueden borrar ni renombrar.
  CH.ESPECIALES = {
    ingreso: { id: 'ingreso', nombre: 'Dinero que entra', icono: '💰', color: '#2E7D32' },
    traspaso: { id: 'traspaso', nombre: 'Entre cuentas propias (no cuenta)', icono: '🔄', color: '#9AA0A6' },
    tarjeta: { id: 'tarjeta', nombre: 'Pago de tarjeta', icono: '💳', color: '#55607A' }
  };

  CH.CUENTAS = {
    principal: 'Cuenta principal',
    tarjeta: 'Tarjeta',
    eci: 'El Corte Inglés',
    otra: 'Otra cuenta'
  };

  // El orden importa: gana la primera regla que encaja.
  var REGLAS = [
    ['traspaso', /\bTRASPASO\b/],
    ['tarjeta', /LIQUID\w* (DE )?(LA )?TARJ|(RECIBO|ADEUDO|PAGO) (DE )?(LA )?TARJETA( DE)? CREDITO|RECIBO (DE )?TARJETA|FINANCIERA (EL )?CORTE INGLES|FINANC\w* E\.?C\.?I\b/],
    ['efectivo', /\bCAJERO|\bREINTEGRO|RETIRADA (DE )?EFECTIVO|DISPOSICION (DE )?EFECTIVO/],
    ['vivienda', /HIPOTEC|\bALQUILER|COMUNIDAD (DE )?PROP|CDAD\.? ?PROP/],
    ['suministros', /IBERDROLA|ENDESA|NATURGY|REPSOL (LUZ|ELECTRIC)|HOLALUZ|TOTALENERGIES (LUZ|ELECTRIC)|OCTOPUS ENERGY|CANAL DE ISABEL|\bAGUAS?\b|EMASESA|GAS NATURAL|ELECTRICIDAD/],
    ['telefono', /MOVISTAR|VODAFONE|\bORANGE\b|\bYOIGO|MASMOVIL|\bDIGI\b|PEPEPHONE|\bLOWI\b|JAZZTEL|\bSIMYO\b|\bO2\b/],
    ['suscripciones', /NETFLIX|SPOTIFY|\bHBO\b|DISNEY ?(PLUS|\+)|PRIME VIDEO|AMAZON PRIME|APPLE\.COM|ICLOUD|GOOGLE (ONE|STORAGE)|YOUTUBE|\bDAZN\b|FILMIN|GIMNASIO|\bGYM\b/],
    ['restaurantes', /UBER ?\*? ?EATS|GLOVO|JUST ?EAT|RESTAURANT|\bBAR\b|CAFETERIA|\bCAFE\b|MC ?DONALD|BURGER|TELEPIZZA|DOMINO'?S|STARBUCKS|PIZZERIA|TABERNA|MESON|CERVECERIA|ASADOR|HELADERIA/],
    ['salud', /FARMACIA|\bFCIA\b|CLINICA|DENTAL|DENTISTA|\bOPTICA|HOSPITAL|FISIOTER|PSICOLOG/],
    ['seguros', /\bSEGUROS?\b|MAPFRE|\bAXA\b|ALLIANZ|\bMUTUA\b|LINEA DIRECTA|SANITAS|ADESLAS|\bDKV\b|\bASISA\b|SANTA ?LUCIA|\bOCASO\b|GENERALI|PELAYO|\bCASER\b/],
    ['tabaco', /\bESTANCO|\bTABACOS?\b|EXPENDEDURIA/],
    ['super', /PRIMAPRIX|\bHIBER\b|\bBM\b|(^|\bEN )DIA\b(?! DE)|MERCADONA|CARREFOUR|\bLIDL\b|\bALDI\b|ALCAMPO|EROSKI|\bCONSUM\b|HIPERCOR|SUPERCOR|AHORRA ?MAS|SUPERMERCAD|\bDIA (RETAIL|SUPER|%)|BONPREU|\bCONDIS\b|\bGADIS\b|\bFROIZ\b|COVIRAN|FRUTERIA|CARNICERIA|PANADERIA|PESCADERIA/],
    ['coche', /REPSOL|\bCEPSA\b|\bMOEVE\b|\bBP\b|\bSHELL\b|\bGALP\b|PETRONOR|BALLENOIL|PLENOIL|GASOLINERA|ESTACION (DE )?SERVICIO|PARKING|APARCAMIENTO|\bEMPARK\b|PEAJE|AUTOPISTA|\bTALLER|NORAUTO|\bMIDAS\b|\bITV\b|NEUMATICOS/],
    ['transporte', /\bRENFE\b|\bMETRO\b|\bEMT\b|AUTOBUS|\bALSA\b|\bTAXI\b|CABIFY|\bUBER\b|FREE ?NOW|\bBOLT\b/],
    ['impuestos', /COMISION|MANTENIMIENTO (DE )?(LA )?(CUENTA|TARJETA)|CUOTA (DE )?TARJETA|AGENCIA TRIBUTARIA|\bAEAT\b|AYUNTAMIENTO|\bAYTO\b|\bIBI\b|\bTASAS?\b|IMPUESTO|\bINTERESES\b|\bDGT\b|SEGURIDAD SOCIAL|\bTGSS\b/],
    ['ocio', /BOOKING|AIRBNB|\bHOTEL|RYANAIR|\bIBERIA\b|VUELING|AIR EUROPA|\bCINES?\b|\bTEATRO\b|TICKETMASTER|\bVIAJES\b|LOTERIA/],
    ['compras', /AMAZON|\bAMZN|CORTE INGLES|\bZARA\b|PRIMARK|\bMANGO\b|\bH ?& ?M\b|DECATHLON|\bIKEA\b|LEROY|MEDIA ?MARKT|\bFNAC\b|ALIEXPRESS|\bSHEIN\b|\bTEMU\b|BRICOMART|BAUHAUS|CONFORAMA|PULL ?& ?BEAR|BERSHKA|STRADIVARIUS|\bKIABI\b|PERFUMERIA|\bDOUGLAS\b|\bPRIMOR\b/]
  ];

  CH.normalizar = function (texto) {
    return String(texto == null ? '' : texto)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase().replace(/\s+/g, ' ').trim();
  };

  var PREFIJOS = /^(COMPRA( CON)?( LA)?( TARJ(ETA|\.)?)?( EN)?|PAGO( CON)?( TARJ(ETA|\.)?)?( EN)?|PAGO MOVIL EN|RECIBO( DE)?|ADEUDO( DE)?|DOMICILIACION|TRANSFERENCIA( INMEDIATA)?( A FAVOR DE| RECIBIDA( DE)?| EMITIDA( A)?| DE| A)?|BIZUM( ENVIADO| RECIBIDO)?( A| DE)?|CARGO( EN CUENTA)?)\b\s*/;
  var MESES = /\b(ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|OCTUBRE|NOVIEMBRE|DICIEMBRE)\b/g;

  // Nombre corto del comercio o pagador. Sirve para recordar correcciones.
  CH.claveComercio = function (concepto) {
    var entero = CH.normalizar(concepto);
    var t = entero.replace(PREFIJOS, '')
      .replace(/\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?/g, ' ')
      .replace(/\S*\d{3,}\S*/g, ' ')
      .replace(MESES, ' ')
      .replace(/[^A-Z0-9&]+/g, ' ')
      .trim().split(' ').slice(0, 4).join(' ');
    return t || entero;
  };

  CH.reglaBase = function (concepto) {
    var t = CH.normalizar(concepto);
    for (var i = 0; i < REGLAS.length; i++) {
      if (REGLAS[i][1].test(t)) return REGLAS[i][0];
    }
    return null;
  };

  // Devuelve la categoría de un movimiento. "aprendidas" son las correcciones guardadas.
  // Palabras que no identifican a un comercio.
  var COMUNES = /^(CALLE|PLAZA|AVDA|AVENIDA|CENTRO|TIENDA|GRUPO|COMERCIAL|SERVICIOS?|PAGO|COMPRA|CUOTA|SAN|SANTA|CASA|NUEVO|NUEVA)$/;

  // Un gasto parecido: mismo primer nombre que otros ya corregidos, y todos en la misma categoría.
  // Con Bizum y transferencias no, porque ahí el nombre es de una persona.
  function parecida(clave, texto, aprendidas) {
    var primera = clave.split(' ')[0];
    if (/BIZUM|TRANSFERENCIA/.test(texto) || primera.length < 4 || COMUNES.test(primera)) return null;
    var cats = Object.keys(aprendidas || {}).filter(function (k) { return k.charAt(0) === '-' && k.slice(1).split(' ')[0] === primera; })
      .map(function (k) { return aprendidas[k]; });
    return cats.length && cats.every(function (c) { return c === cats[0]; }) ? cats[0] : null;
  }

  CH.clasificar = function (mov, aprendidas) {
    var clave = CH.claveComercio(mov.concepto);
    var signo = mov.importe > 0 ? '+' : '-';
    if (aprendidas && aprendidas[signo + clave]) return aprendidas[signo + clave];
    var base = CH.reglaBase(mov.concepto);
    var t = CH.normalizar(mov.concepto);
    if (!base && mov.importe < 0) base = parecida(clave, t, aprendidas);
    if (mov.importe > 0) {
      if (mov.cuenta === 'tarjeta' || mov.cuenta === 'eci') {
        // En una tarjeta no entra sueldo: o es su pago o es una devolución.
        if (/PAGO|LIQUID|RECIBO|DOMICIL|TRASPASO/.test(t)) return 'traspaso';
        return base && base !== 'tarjeta' ? base : 'sin';
      }
      if (base === 'traspaso') return 'traspaso';
      if (base && base !== 'tarjeta' && /DEVOLUC|ANULAC|REEMBOLSO/.test(t)) return base;
      return 'ingreso';
    }
    return base || 'sin';
  };
})(globalThis.CH = globalThis.CH || {});
