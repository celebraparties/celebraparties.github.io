// Cesta de Celebra: se guarda en este móvil u ordenador, sin cuenta. Los precios que valen son los del servidor.
(function () {
  var CLAVE = "celebra_cesta_v1", MAX_UNIDADES = 10;
  function leer() {
    try {
      var d = JSON.parse(localStorage.getItem(CLAVE) || "[]");
      if (!Array.isArray(d)) return [];
      // 29-dic (Legal): los datos de una invitación sin pagar se quitan de este navegador a los 7 días
      var v = d.filter(function (x) { return !x.fiesta || Date.now() - (x.t || 0) < 7 * 86400000; });
      if (v.length !== d.length) guardar(v);
      return v;
    } catch (e) { return []; }
  }
  function guardar(l) {
    try { localStorage.setItem(CLAVE, JSON.stringify(l)); return true; } catch (e) { return false; }
  }
  function mismas(a, b) { return JSON.stringify(a || {}) === JSON.stringify(b || {}); }
  function contar() { return leer().reduce(function (s, l) { return s + l.cantidad; }, 0); }
  function pintarContador() {
    var n = contar();
    document.querySelectorAll(".cestan").forEach(function (x) { x.textContent = n ? String(n) : ""; x.hidden = !n; });
  }
  function anadir(slug, cantidad, opciones) {
    var l = leer(), hallada = l.filter(function (x) { return x.slug === slug && mismas(x.opciones, opciones); })[0];
    if (hallada) hallada.cantidad = Math.min(MAX_UNIDADES, hallada.cantidad + cantidad);
    else l.push({ slug: slug, cantidad: Math.min(MAX_UNIDADES, cantidad), opciones: opciones });
    var ok = guardar(l);
    pintarContador();
    return ok;
  }
  // 30-dic: «Comprar ahora» otra vez con lo mismo (al volver del pago) no suma otra unidad
  function poner(slug, cantidad, opciones) {
    var l = leer(), hallada = l.filter(function (x) { return x.slug === slug && mismas(x.opciones, opciones); })[0];
    if (!hallada) return anadir(slug, cantidad, opciones);
    hallada.cantidad = Math.min(MAX_UNIDADES, Math.max(hallada.cantidad, cantidad));
    var ok = guardar(l);
    pintarContador();
    return ok;
  }
  // 29-dic: invitación de cumpleaños. Cada una lleva sus datos, así que nunca se junta con otra.
  function anadirFiesta(slug, fiesta) {
    var l = leer(), igual = l.some(function (x) { return x.slug === slug && mismas(x.fiesta, fiesta); });
    if (!igual) l.push({ slug: slug, cantidad: 1, opciones: {}, fiesta: fiesta, t: Date.now() });
    var ok = guardar(l);
    pintarContador();
    return ok;
  }
  function diaLargo(f) {
    var t = new Date(f + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  // 13-dic: el servicio de pagos principal está en Cloudflare, que Movistar bloquea en horario de LaLiga.
  // Si no contesta en 6 s (o falla la red), se usa el de respaldo en Netlify. Un error de la cesta (400) no cambia de servicio.
  function api(ruta, opciones) {
    var servicios = [window.CELEBRA_API].concat(window.CELEBRA_API_RESPALDO ? [window.CELEBRA_API_RESPALDO] : []);
    var intento = function (i) {
      var ctl = window.AbortController ? new AbortController() : null;
      var reloj = ctl && i < servicios.length - 1 ? setTimeout(function () { ctl.abort(); }, 6000) : null;
      var op = {};
      for (var k in opciones) op[k] = opciones[k];
      if (ctl) op.signal = ctl.signal;
      return fetch(servicios[i] + ruta, op).then(function (r) {
        if (reloj) clearTimeout(reloj);
        if (r.status >= 500 && i < servicios.length - 1) return intento(i + 1);
        return r;
      }, function (e) {
        if (reloj) clearTimeout(reloj);
        if (i < servicios.length - 1) return intento(i + 1);
        throw e;
      });
    };
    return intento(0);
  }
  window.CelebraCesta = { leer: leer, guardar: guardar, anadir: anadir, pintarContador: pintarContador, MAX_UNIDADES: MAX_UNIDADES, api: api };

  // Ficha de producto
  var boton = document.getElementById("addcesta");
  if (boton) {
    boton.addEventListener("click", function () {
      var aviso = document.getElementById("cestaaviso"), opciones = {}, falta = null;
      document.querySelectorAll(".cestaop select").forEach(function (s) {
        if (s.value) opciones[s.name] = s.value;
        else if (s.required && !falta) falta = s;
      });
      aviso.hidden = false;
      if (falta) {
        aviso.className = "cestaaviso mal";
        aviso.textContent = "Elige " + falta.dataset.titulo.toLowerCase() + " antes de añadirlo.";
        falta.focus();
        return;
      }
      var q = document.getElementById("qty"), cant = Math.max(1, Math.min(MAX_UNIDADES, parseInt(q && q.value, 10) || 1));
      if ((boton.dataset.comprar ? poner : anadir)(boton.dataset.slug, cant, opciones)) {
        aviso.className = "cestaaviso bien";
        aviso.innerHTML = 'Añadido. <a href="' + boton.dataset.base + 'cesta.html">Ver la cesta</a>';
      } else {
        aviso.className = "cestaaviso mal";
        aviso.textContent = "Este navegador no deja guardar la cesta. Usa «Comprar ahora».";
      }
    });
  }

  // Ficha de la invitación de cumpleaños: tema y datos de la fiesta
  var fForm = document.getElementById("fiestaform");
  if (fForm) {
    var hoy = new Date(), dos = function (n) { return (n < 10 ? "0" : "") + n; };
    fForm.elements.fecha.min = hoy.getFullYear() + "-" + dos(hoy.getMonth() + 1) + "-" + dos(hoy.getDate());
    // El globo de Lázaro tapaba el botón: al empezar a rellenar se va y no vuelve (si volviera, se quedaría con el toque)
    fForm.addEventListener("focusin", function () { var g = document.getElementById("fun"); if (g) g.style.display = "none"; });
    fForm.addEventListener("input", function () { document.getElementById("cestaaviso").hidden = true; });
    fForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var c = fForm.elements, aviso = document.getElementById("cestaaviso"), limpio = function (k) { return c[k].value.replace(/\s+/g, " ").trim(); };
      var mal = function (k, t) { aviso.hidden = false; aviso.className = "cestaaviso mal"; aviso.textContent = t; (c[k].focus ? c[k] : c[k][0]).focus(); };
      var tema = fForm.querySelector("input[name=tema]:checked");
      if (!tema) return mal("tema", "Elige el tema de la invitación.");
      if (!limpio("nombre")) return mal("nombre", "Escribe el nombre de quien cumple.");
      if (/\s(y|e)\s|[,;&+\/]|\d/i.test(limpio("nombre"))) return mal("nombre", "La invitación es para un solo nombre, sin números. Si cumplen dos, escríbenos a hola@celebraparties.com.");
      if (!/^[1-9]\d?$/.test(limpio("edad"))) return mal("edad", "Escribe la edad que cumple, del 1 al 99.");
      if (!c.fecha.value) return mal("fecha", "Elige el día de la fiesta.");
      if (c.fecha.value < c.fecha.min) return mal("fecha", "Ese día ya ha pasado.");
      if (!c.hora.value) return mal("hora", "Elige la hora de la fiesta.");
      if (!limpio("lugar")) return mal("lugar", "Escribe el lugar de la fiesta.");
      var datos = { nombre: limpio("nombre"), edad: limpio("edad"), fecha: c.fecha.value, hora: c.hora.value.slice(0, 5), lugar: limpio("lugar"), confirma: limpio("confirma") };
      if (anadirFiesta(tema.value, datos)) location.href = fForm.dataset.base + "cesta.html";
      else { aviso.hidden = false; aviso.className = "cestaaviso mal"; aviso.textContent = "Este navegador no deja guardar la cesta. Escríbenos a hola@celebraparties.com."; }
    });
  }

  // 21-dic (Armand: «hemos de conseguir que esa gente que mira de comprar, compre»): con la sesión iniciada,
  // «Comprar ahora» pasa por la cesta, donde el correo y la dirección de la cuenta ya van puestos. Sin sesión, sigue igual.
  var compra = document.getElementById("buy");
  if (compra && boton && boton.dataset.fisico && !window.CELEBRA_TALLAS) {
    compra.addEventListener("click", function (ev) {
      var ses = null; try { ses = JSON.parse(localStorage.getItem("celebra_cuenta_v2") || "null"); } catch (e) {}
      if (!ses || !ses.token) return;
      var opciones = {}, falta = null;
      document.querySelectorAll(".cestaop select").forEach(function (s) {
        if (s.value) opciones[s.name] = s.value;
        else if (s.required && !falta) falta = s;
      });
      ev.preventDefault(); ev.stopImmediatePropagation();
      var aviso = document.getElementById("cestaaviso");
      if (falta) {
        aviso.hidden = false; aviso.className = "cestaaviso mal";
        aviso.textContent = "Elige " + falta.dataset.titulo.toLowerCase() + " antes de comprarlo.";
        falta.focus();
        return;
      }
      var q = document.getElementById("qty"), cant = Math.max(1, Math.min(MAX_UNIDADES, parseInt(q && q.value, 10) || 1));
      if (poner(boton.dataset.slug, cant, opciones)) location.href = boton.dataset.base + "cesta.html";
      else location.href = compra.dataset.link + (compra.dataset.link.indexOf("?") > 0 ? "&" : "?") + "quantity=" + cant;
    }, true);
  }

  // Página de la cesta
  var caja = document.getElementById("cestalista");
  if (caja && window.CESTA_DATOS) {
    // Para la prueba sin botones: cesta.html?anadir=<producto>, solo si no tiene opciones que elegir
    var pedir = new URLSearchParams(location.search).get("anadir");
    if (pedir && Object.prototype.hasOwnProperty.call(window.CESTA_DATOS, pedir) && !window.CESTA_DATOS[pedir].opciones.length && !window.CESTA_DATOS[pedir].fiesta) {
      anadir(pedir, 1, {});
      history.replaceState(null, "", "cesta.html");
    }
    var euros = function (c) { return (c / 100).toFixed(2).replace(".", ",") + " €"; };
    var esc = function (t) { var d = document.createElement("div"); d.textContent = t; return d.innerHTML; };
    // 15-dic: con la sesión iniciada, el servidor dice qué descuento toca, el correo y la dirección guardada (ben)
    var directos = {}, avisoNormal = "";  // 29-dic: lo que solo se compra con «Comprar ahora» sale de la cesta diciendo por qué
    var ben = null, conCuenta = document.getElementById("cestacuenta");
    var pintar = function () {
      // Lo que ya no se vende se quita y se avisa
      var todo = leer(), l = todo.filter(function (x) { var p = window.CESTA_DATOS[x.slug]; return p && (!p.fiesta || x.fiesta); });
      var quitados = todo.length - l.length;
      var uno = l.filter(function (x) { return (window.CESTA_DATOS[x.slug].con_nombre || window.CESTA_DATOS[x.slug].fiesta) && x.cantidad !== 1; });
      uno.forEach(function (x) { x.cantidad = 1; });  // PDF con nombre: de uno en uno
      if (l.length !== todo.length || uno.length) guardar(l);
      var pie = document.getElementById("cestapie"), vacia = document.getElementById("cestavacia");
      var avisoQuitados = document.getElementById("cestaquitados");
      avisoNormal = avisoNormal || avisoQuitados.innerHTML;
      todo.forEach(function (x) { if (window.CESTA_FUERA && window.CESTA_FUERA[x.slug]) { directos[x.slug] = window.CESTA_FUERA[x.slug]; quitados--; } });
      var dir = Object.keys(directos).map(function (s) {
        return "Hemos quitado de la cesta «" + esc(directos[s].nombre) + "». " + esc(directos[s].motivo) + '<br><a class="btn" style="margin:10px 0 4px" href="p/' + encodeURIComponent(s) + '.html">Ir a «Comprar ahora»</a>';
      }).join("<br>");
      if (quitados || dir) avisoQuitados.innerHTML = (quitados ? avisoNormal + "<br>" : "") + dir;
      avisoQuitados.hidden = !quitados && !dir;
      vacia.hidden = l.length > 0;
      pie.hidden = l.length === 0;
      var total = 0, hayPdf = false, hayFisico = false;
      caja.innerHTML = l.map(function (x, i) {
        var p = window.CESTA_DATOS[x.slug], sub = p.precio_cent * x.cantidad;
        total += sub;
        if (p.digital) hayPdf = true; else hayFisico = true;
        var tx = window.CelebraTexto || function (t) { return t; };  // 29-dic: días en que se tarda más (plazo_extra.js)
        var ops = Object.keys(x.opciones || {}).map(function (k) { return x.opciones[k]; }).join(" · ");
        if (p.fiesta) ops = x.fiesta.nombre + ", " + x.fiesta.edad + " · " + diaLargo(x.fiesta.fecha) + ", " + x.fiesta.hora + " · " + x.fiesta.lugar + (x.fiesta.confirma ? " · Confirma a: " + x.fiesta.confirma : "");
        return '<div class="cestalin"><img src="' + esc(p.imagen) + '" alt=""' + (p.fiesta ? ' style="object-position:50% 8%"' : "") + '><div class="cl"><b>' + esc(p.nombre) + "</b>" +
          (ops ? '<span class="op">' + esc(ops) + "</span>" : "") + (p.digital ? '<span class="op">' + (p.fiesta ? tx("PDF e imagen para WhatsApp con estos datos. Te llegan por correo en menos de 24 horas.") : p.con_nombre ? tx("PDF con el nombre que escribas al pagar. Lo preparamos y te llega por correo en menos de 24 horas.") : document.getElementById("cestapdf").dataset.solo ? "PDF: lo descargas al terminar el pago" : window.CELEBRA_EXTRA ? "PDF, por correo " + CELEBRA_EXTRA.pdf + ". ¿Lo quieres ya? Con «Comprar ahora» en su ficha lo descargas al pagar" : "PDF, por correo") + "</span>" : "") +
          '<div class="cc">' + (p.fiesta || p.con_nombre ? "" : '<button type="button" data-i="' + i + '" data-d="-1" aria-label="Quitar una unidad">&minus;</button><span>' + x.cantidad +
          '</span><button type="button" data-i="' + i + '" data-d="1" aria-label="Añadir una unidad">+</button>') + '<button type="button" class="qt" data-i="' + i +
          '" data-q="1">Quitar</button></div></div><b class="sub">' + euros(sub) + "</b></div>";
      }).join("");
      // 13-dic: socio fundador con la sesión iniciada -> el 10 % se ve aquí antes de pagar (y el servidor lo pone en Stripe)
      var so = null; try { so = JSON.parse(localStorage.getItem("celebra_cuenta_v2") || "null"); } catch (e) {}
      var excl = l.some(function (x) { return window.CESTA_DATOS[x.slug].sin_codigo; });
      var pct = ben ? ben.pct : so && so.fundador && so.token ? 10 : 0;
      var dto = pct && !excl ? Math.round(total * pct / 100) : 0;
      var cs = document.getElementById("cestasocio"), nota = document.getElementById("cestasocionota");
      if (cs) { cs.hidden = !dto; if (ben) document.getElementById("cestasociotxt").textContent = "\u2B50 " + (ben.motivo === "fundador" ? "Socio fundador" : ben.motivo === "primera" ? "Socio, primera compra" : "Socio") + " \u2212" + pct + " %"; document.getElementById("cestasociodto").textContent = "\u2212" + euros(dto); }
      if (nota) { nota.hidden = !(pct && excl) && !(ben && ben.confirmar);
        nota.textContent = pct && excl ? "Tu " + pct + " % de socio no se puede aplicar porque la cesta lleva un producto sin descuento." : "";
        if (!excl && ben && ben.confirmar) nota.innerHTML = '<a href="mi-cuenta.html" style="text-decoration:underline">Confirma tu correo</a> y activa tu 10 % ' + (ben.plazas ? 'para siempre.' : 'en tu primera compra.'); }
      if (conCuenta) {
        conCuenta.hidden = !(ben && (ben.correo || hayFisico));
        if (ben) {
          var d = ben.envio, co = document.getElementById("cestacorreo");
          co.hidden = !ben.correo; co.textContent = ben.correo ? "Correo del pedido: " + ben.correo : "";
          document.getElementById("cestadir").hidden = !(d && hayFisico);
          document.getElementById("cestasindir").hidden = !!d || !hayFisico;
          if (d) document.getElementById("cestadirtxt").innerHTML = "<b>Enviar a " + esc(d.nombre) + "</b><br>" + esc(d.linea1 + (d.piso ? ", " + d.piso : "")) + "<br>" + esc(d.cp + " " + d.poblacion + " (" + d.provincia + ")") + (d.telefono ? "<br>" + esc(d.telefono) : "") + '<br><a href="mi-cuenta.html#datos" style="text-decoration:underline">Cambiar</a>';
        }
      }
      document.getElementById("cestatotal").textContent = euros(total - dto);
      document.getElementById("cestapdf").hidden = !hayPdf;
      document.getElementById("cestaenvio").hidden = !hayFisico;
      var cond = document.querySelector("#cestacond .condenvio"); if (cond) cond.hidden = !hayFisico;  // 30-dic (Legal): solo con algo con envío
      pintarContador();
    };
    caja.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      var l = leer(), i = +b.dataset.i;
      if (!l[i]) return;
      if (b.dataset.q) l.splice(i, 1);
      else {
        l[i].cantidad += +b.dataset.d;
        if (l[i].cantidad < 1) l.splice(i, 1);
        else if (l[i].cantidad > MAX_UNIDADES) l[i].cantidad = MAX_UNIDADES;
      }
      guardar(l);
      pintar();
    });
    document.getElementById("cestapagar").addEventListener("click", function () {
      var pdf = document.getElementById("cestapdf"), acepta = document.getElementById("aceptapdf"), error = document.getElementById("cestaerror");
      if (!pdf.hidden && !acepta.checked) {
        error.hidden = false;
        error.textContent = "Para comprar un PDF, marca la casilla de entrega inmediata.";
        if (pdf.dataset.solo) {  // 28-dic: el aviso, pegado a la casilla, y la pantalla va hasta ella
          error.textContent = "Te falta marcar esta casilla: sin ella no podemos enviarte el PDF ya.";
          pdf.parentNode.insertBefore(error, pdf);
          pdf.style.outline = "3px solid #c8102e"; pdf.style.outlineOffset = "2px";
          acepta.setAttribute("aria-describedby", "cestaerror");
          acepta.focus({ preventScroll: true });
          error.scrollIntoView({ block: "center", behavior: "smooth" });
          acepta.onchange = function () { if (acepta.checked) { pdf.style.outline = ""; error.hidden = true; } };
        }
        return;
      }
      // 12-dic: el Worker de pagos prepara el pago con toda la cesta y se va a la página de pago de Stripe
      var boton = this, origen = "";
      /* 22-dic (AEPD): el origen ya no se guarda en el navegador */
      error.hidden = true;
      boton.disabled = true;
      boton.textContent = "Preparando el pago…";
      var fallo = function (t) {
        error.hidden = false;
        error.textContent = (t || "No hemos podido preparar el pago.") + " No se ha cobrado nada. " + (pdf.dataset.solo && !pdf.hidden ? "Si sigue fallando, escríbenos a hola@celebraparties.com." : "Si sigue fallando, usa «Comprar ahora» en cada producto.");
        boton.disabled = false;
        boton.textContent = "Ir a pagar";
      };
      var dirSel = document.getElementById("dircuenta"), usaDir = !!(ben && ben.envio && dirSel && dirSel.checked && !document.getElementById("cestadir").hidden);
      var datosPago = { lineas: leer(), acepta_pdf: !pdf.hidden && acepta.checked, origen: origen };
      if (datosPago.acepta_pdf && pdf.dataset.solo) datosPago.texto_pdf = pdf.dataset.solo;  // qué versión del texto aceptó (Legal, 28-dic)
      if (usaDir) datosPago.direccion = "cuenta";
      var cuerpo = JSON.stringify(datosPago);
      var so = null; try { so = JSON.parse(localStorage.getItem("celebra_cuenta_v2") || "null"); } catch (e) {}
      var cab = { "Content-Type": "application/json" }, socio = !!(so && so.token && (ben || so.fundador) && !document.getElementById("cestasocio").hidden);
      if (so && so.token) cab.Authorization = "Bearer " + so.token;
      window.CelebraCesta.api("/api/crear-pago", { method: "POST", headers: cab, body: cuerpo })
        .then(function (r) {
          return r.json().then(function (d) {
            if (!r.ok || !d.url) throw new Error(d.error || "");
            // Si el 10 % no ha podido ir puesto (servicio de respaldo o sesión caducada), se dice antes de pagar
            if (socio && ben && d.descuento && d.pct && d.pct < ben.pct && !confirm("Tu descuento en esta compra es del " + d.pct + " %, porque ya tienes un pedido anterior. ¿Seguimos?")) {
              boton.disabled = false; boton.textContent = "Ir a pagar"; return;
            }
            if (socio && !d.descuento && !confirm("Ahora mismo no podemos ponerte el " + (ben ? ben.pct : 10) + " % de socio. ¿Quieres pagar sin el descuento? (Si no, espera unos minutos y vuelve a intentarlo.)")) {
              boton.disabled = false; boton.textContent = "Ir a pagar"; return;
            }
            location.href = d.url;
          });
        }).catch(function (e) { fallo(e && e.message && !/fetch|JSON|network|abort|tiempo/i.test(e.message) ? e.message : ""); });
    });
    // 30-dic: Safari (iPhone) y otros, al volver atrás desde el pago, enseñan la cesta tal como se quedó: el botón seguía
    // bloqueado en «Preparando el pago…» y no se podía volver a pagar.
    window.addEventListener("pageshow", function (ev) {
      if (!ev.persisted) return;
      var b = document.getElementById("cestapagar");
      b.disabled = false; b.textContent = "Ir a pagar";
      pintar();
    });
    pintar();
    if (conCuenta) {
      var ses = null; try { ses = JSON.parse(localStorage.getItem("celebra_cuenta_v2") || "null"); } catch (e) {}
      if (ses && ses.token) fetch(window.CELEBRA_API + "/api/cuenta/cesta", { headers: { Authorization: "Bearer " + ses.token } })
        .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.pct) { ben = d; pintar(); } }).catch(function () {});
    }
  }
  pintarContador();
})();
