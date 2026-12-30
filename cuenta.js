// 13-dic, «Mi cuenta» v2 (Armand por Decisiones): la cuenta es el Club Celebra, con nombre, correo y contraseña.
// - En todas las páginas: si has entrado, arriba sale tu nombre (junto a la cesta y el Club) con un menú.
// - club.html: crear la cuenta.   - mi-cuenta.html: entrar, «he olvidado mi contraseña», pedidos, datos y Lázaro.
// La sesión (firmada por el servidor) se guarda en este navegador 30 días. La contraseña nunca se guarda aquí.
(function () {
  var CLAVE = "celebra_cuenta_v2";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { var d = document.createElement("div"); d.textContent = t == null ? "" : t; return d.innerHTML; };
  var euros = function (c) { return (c / 100).toFixed(2).replace(".", ",") + " €"; };
  var fecha = function (s) { return new Date(s * 1000).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }); };
  var sesion = function () { try { return JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { return null; } };
  var guardar = function (d) {
    try { localStorage.setItem(CLAVE, JSON.stringify({ token: d.token, nombre: d.nombre, fundador: !!d.fundador, dto: !!d.dto })); return true; } catch (e) { return false; }
  };
  var salir = function () { try { localStorage.removeItem(CLAVE); } catch (e) {} };
  // 30-dic: con las cookies bloqueadas no se puede guardar la sesión; antes no pasaba nada al pulsar y no se decía por qué
  var SINGUARDAR = "Tu navegador no deja guardar la sesión. Permite las cookies de celebraparties.com en los ajustes y vuelve a entrar. También puedes comprar sin cuenta.";
  var nombreCorto = function (n) { return String(n || "").split(" ")[0]; };
  var api = function (ruta, metodo, cuerpo) {
    var cab = { "Content-Type": "application/json" }, s = sesion();
    if (s && s.token) cab.Authorization = "Bearer " + s.token;
    return fetch(window.CELEBRA_API + "/api/cuenta/" + ruta, { method: metodo, headers: cab, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._estado = r.status; return d; }); });
  };
  var error = function (id, txt) { var e = $(id); if (!e) return; e.textContent = txt || ""; e.hidden = !txt; };
  var enviar = function (form, fn) {
    form.onsubmit = function (ev) {
      ev.preventDefault();
      var b = form.querySelector("button[type=submit]"); b.disabled = true;
      fn().then(function () { b.disabled = false; }, function () { b.disabled = false; });
    };
  };
  // Web de prueba: el servidor no manda correos, devuelve el que mandaría y aquí se enseña.
  var demo = function (id, c, enlace) {
    var e = $(id); if (!e) return;
    e.hidden = !c;
    if (c) e.innerHTML = "<b>Web de prueba.</b> En la web real llegaría este correo a " + esc(c.para) + ":<br><i>«" + esc(c.asunto) + "»</i><br>" + esc(c.texto) +
      (enlace ? '<br><a href="' + esc(enlace) + '">Abrir el enlace</a>' : "");
  };

  // ---------- Plazas de socio fundador: contador real (13-dic, «los 1.000 primeros socios») ----------
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
  if (document.querySelector(".plazastxt,.plazasmini")) {
    api("plazas", "GET").then(function (d) {
      if (d._estado !== 200) return;
      // 13-dic (Armand): el número no se enseña («da inseguridad si está a cero»); solo cuando quedan menos de 100
      if (d.quedan === 0) document.querySelectorAll(".solofund").forEach(function (x) { x.hidden = true; });
      if (d.quedan == null || d.quedan <= 0) return;
      var largo = "Quedan <b>" + fmt(d.quedan) + "</b> plazas.", corto = "Quedan " + fmt(d.quedan) + " plazas.";
      document.querySelectorAll(".plazastxt").forEach(function (x) { x.innerHTML = largo; });
      document.querySelectorAll(".plazasmini").forEach(function (x) { x.textContent = corto; });
    }).catch(function () {});
  }

  // ---------- Cabecera: tu nombre y el menú ----------
  function cabecera() {
  var btn = document.querySelector(".cuentabtn");
  if (btn) {
    var base = btn.getAttribute("href").replace("mi-cuenta.html", "");
    var s = sesion();
    if (s && s.nombre) {
      document.querySelectorAll(".avisocuenta").forEach(function (x) { x.hidden = true; });
      var caja = document.createElement("div");
      caja.className = "cuentamenu";
      caja.innerHTML = '<button type="button" class="cuentanom" aria-expanded="false">&#128100; ' + esc(nombreCorto(s.nombre)) + " &#9662;</button>" +
        '<div class="cuentalista" hidden><a href="' + base + 'mi-cuenta.html#pedidos">Mis pedidos</a><a href="' + base + 'mi-cuenta.html#datos">Mis datos</a>' +
        '<button type="button" class="cuentafuera">Cerrar sesión</button></div>';
      btn.replaceWith(caja);
      var lista = caja.querySelector(".cuentalista"), nom = caja.querySelector(".cuentanom");
      nom.onclick = function (ev) { ev.stopPropagation(); lista.hidden = !lista.hidden; nom.setAttribute("aria-expanded", String(!lista.hidden)); };
      document.addEventListener("click", function () { lista.hidden = true; nom.setAttribute("aria-expanded", "false"); });
      caja.querySelector(".cuentafuera").onclick = function () { salir(); location.href = base + "mi-cuenta.html"; };
    }
  }
  }
  cabecera();

  // ---------- Socio fundador con sesión: «Comprar ahora» pasa por la cesta, donde se pone el 10 % ----------
  var add = $("addcesta");
  if (add) {
    document.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-link]"), s = sesion();
      if (!b || !s || !(s.fundador || s.dto)) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      add.dataset.comprar = "1"; add.click(); delete add.dataset.comprar;
      var aviso = $("cestaaviso");
      if (aviso && /bien/.test(aviso.className)) location.href = add.dataset.base + "cesta.html";
      else if (aviso) aviso.scrollIntoView({ block: "center" });
    }, true);
  }

  // 30-dic (Legal): los botones «Comprar · 18,90 €» de las listas iban directos al pago, sin el descuento de la cuenta.
  // Con sesión y descuento, abren la ficha, donde «Comprar ahora» pasa por la cesta. Sin sesión, siguen igual.
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]"), s = sesion();
    if (!a || !s || !(s.fundador || s.dto) || /\/p\//.test(location.pathname)) return;
    var m = /^((?:\.\.\/)*)ir\/([a-z0-9-]+)\//.exec(a.getAttribute("href"));
    if (!m) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    location.href = m[1] + "p/" + m[2] + ".html";
  }, true);

  // ---------- club.html: crear la cuenta ----------
  var alta = $("altaform");
  if (alta) {
    if (sesion()) { alta.hidden = true; $("altaya").hidden = false; }
    $("altaver").onclick = function () { var c = $("altaclave"); c.type = c.type === "password" ? "text" : "password"; this.textContent = c.type === "password" ? "Ver" : "Ocultar"; };
    enviar(alta, function () {
      error("altaerr");
      return api("alta", "POST", { nombre: alta.nombre.value, correo: alta.correo.value, clave: alta.clave.value,
        privacidad: true, ofertas: alta.ofertas.checked }).then(function (d) {
        if (d._estado !== 200) {
          error("altaerr", d.error || "No hemos podido crear la cuenta. Prueba de nuevo.");
          $("altaentrar").hidden = !d.ya_existe;
          return;
        }
        if (!guardar(d)) { error("altaerr", "Tu cuenta ya está creada. " + SINGUARDAR); return; }
        alta.hidden = true;
        $("altahecho").hidden = false;
        cabecera();
        $("altahecho").scrollIntoView({ block: "start" });
        $("altanom").textContent = nombreCorto(d.nombre);
        if (d.fundador) $("altacod").hidden = false;
        else if ($("altadto")) {
          $("altadto").hidden = false;
          if (d.plazas) { $("altadtotxt").textContent = "para siempre"; $("altadtosig").hidden = true; }
        }
        if ($("cuentacodigo") && d.dto) {
          $("cuentacodigo").hidden = false; $("codcorreo").textContent = alta.correo.value.trim();
          if (d.codigo_enviado) {
            $("codtxt").textContent = "Te hemos mandado un código de 6 cifras a"; $("codpedir").hidden = true; $("codform").hidden = false;
            demo("coddemo", d.correo_prueba);
          }
        } else demo("altademo", d.correo_prueba);
      });
    });
  }

  // ---------- Lázaro pregunta (16-dic, Armand): al confirmar el correo en club.html y arriba del todo en mi-cuenta.html ----------
  // Es la misma pregunta en los dos sitios: contestada o cerrada, el servidor la apunta en la cuenta y no vuelve a salir.
  // A quien viene de la cesta no se le pregunta en esa visita: está comprando.
  var deCesta = /^https?:\/\/[^\/]+\/cesta(\.html)?([?#]|$)/.test(document.referrer) && document.referrer.indexOf(location.origin + "/") === 0;
  function bocadillo(d) {
    var n = nombreCorto(d.nombre);
    $("lazresp").hidden = true;
    if ($("lazayuda")) { $("lazayuda").hidden = true; $("lazdemo").hidden = true; }
    if (d.pregunta && !deCesta) {
      $("laztxt").innerHTML = "¡Hola, " + esc(n) + "! ¿Qué tal <b>" + esc(d.pregunta.corto) + "</b>? Cuéntame, que me hace ilusión saberlo.";
      $("lazresp").hidden = false;
      $("lazresp").dataset.producto = d.pregunta.producto;
      $("lazcaja").value = "";
    } else if (d.confirmar) {
      $("laztxt").innerHTML = "¡Hola, " + esc(n) + "! Qué alegría verte por aquí.";
    } else if (d.pedidos.length) {
      $("laztxt").innerHTML = "¡Hola, " + esc(n) + "! Qué alegría verte por aquí. Aquí tienes tus pedidos y tus datos.";
    } else {
      $("laztxt").innerHTML = "¡Hola, " + esc(n) + "! Aquí tendrás tus pedidos y tus datos. Cuando compres algo, te preguntaré qué tal.";
    }
  }

  if ($("lazresp")) {
    enviar($("lazresp"), function () {
      var texto = $("lazcaja").value.trim();
      if (!texto) return Promise.resolve();
      return api("respuesta", "POST", { producto: $("lazresp").dataset.producto, texto: texto }).then(function (d) {
        if (d._estado !== 200) return;
        $("lazresp").hidden = true;
        $("laztxt").innerHTML = "Gracias, " + esc(nombreCorto(sesion().nombre)) + ". Lo leemos nosotros mismos.";
        if ($("lazayuda")) $("lazayuda").hidden = false;
        if ($("lazdemo") && d.aviso_prueba) { $("lazdemo").hidden = false; $("lazdemo").textContent = "Web de prueba. En la web real, este aviso llegaría a nuestro Telegram: " + d.aviso_prueba; }
      });
    });
    $("lazno").onclick = function () {
      var b = this; b.disabled = true;
      api("respuesta", "POST", { producto: $("lazresp").dataset.producto, cerrar: true }).then(function (d) {
        b.disabled = false;
        if (d._estado !== 200) return;
        $("lazresp").hidden = true;
        $("laztxt").innerHTML = "Sin problema, " + esc(nombreCorto(sesion().nombre)) + ". Aquí me tienes si me necesitas.";
      }, function () { b.disabled = false; });
    };
  }

  // ---------- Confirmar el correo con el código (15-dic): en club.html tras el alta y en mi-cuenta.html ----------
  var alConfirmar = function (d) {
    var s = sesion(); if (s) guardar({ token: s.token, nombre: s.nombre, fundador: d.fundador, dto: true });
    if ($("altadto")) $("altadto").hidden = true;
    if ($("altacod") && d.fundador) $("altacod").hidden = false;
    $("cuentacodigo").innerHTML = '<p class="cuentaok">&#10004; Correo confirmado.' + (d.fundador ? " Eres socio fundador." : " Tienes un 10&nbsp;% en tu primera compra y un 5&nbsp;% en las siguientes.") + ' Ya puedes ver tus pedidos en <a href="mi-cuenta.html" style="text-decoration:underline"><b>Mi cuenta</b></a>.</p>';
    if ($("lazclub")) api("yo", "GET").then(function (y) {
      if (y._estado !== 200 || !y.pregunta || deCesta) return;
      bocadillo(y); $("lazclub").hidden = false;
    }).catch(function () {});
  };
  // 15-dic: confirmar el correo con un código de 6 cifras (solo si la página lo lleva y el servidor lo tiene encendido)
  if ($("cuentacodigo")) {
    var pedirCodigo = function (b) {
      error("coderr"); $("codok").hidden = true; b.disabled = true;
      api("codigo", "POST", {}).then(function (d) {
        b.disabled = false;
        if (d._estado === 401) { salir(); location.reload(); return; }
        if (d.ya) { location.reload(); return; }
        if (d._estado !== 200) { error("coderr", d.error || "No hemos podido mandarte el código."); return; }
        $("codpedir").hidden = true; $("codform").hidden = false;
        $("codok").textContent = "Código enviado. Si no lo ves, mira en spam."; $("codok").hidden = false;
        $("codnum").value = ""; $("codnum").focus();
        demo("coddemo", d.correo_prueba);
      }, function () { b.disabled = false; error("coderr", "No hemos podido mandarte el código."); });
    };
    $("codpedir").onclick = function () { pedirCodigo(this); };
    $("codotro").onclick = function () { pedirCodigo(this); };
    enviar($("codform"), function () {
      error("coderr"); $("codok").hidden = true;
      return api("confirmar", "POST", { codigo: $("codnum").value }).then(function (d) {
        if (d._estado === 401) { salir(); location.reload(); return; }
        if (d._estado !== 200) { error("coderr", d.error || "No hemos podido comprobarlo."); return; }
        alConfirmar(d);
      });
    });
  }
  // ---------- mi-cuenta.html ----------
  if (!$("cuentapag")) return;
  alConfirmar = function () { cargar(); };
  var VISTAS = ["vcarga", "ventrar", "volvido", "vnueva", "vdentro"];
  var ver = function (id) { VISTAS.forEach(function (x) { $(x).hidden = x !== id; }); window.scrollTo(0, 0); };
  var pestana = function (p) {
    ["pedidos", "datos"].forEach(function (x) {
      $("t" + x).classList.toggle("activa", x === p); $("p" + x).hidden = x !== p;
    });
  };
  $("tpedidos").onclick = function () { pestana("pedidos"); history.replaceState(null, "", "#pedidos"); };
  $("tdatos").onclick = function () { pestana("datos"); history.replaceState(null, "", "#datos"); };

  // Solo lo que sabemos de verdad: sin dato de envío, «Pagado» y nada más
  var ESTADOS = { preparando: "Preparando tu pedido", camino: "En camino", entregado: "Entregado", pdf: "PDF enviado a tu correo" };
  function estadoDe(p) {
    var t = ESTADOS[p.estado]; if (!t) return "";
    if (p.estado === "entregado" && p.entregado) t += " el " + new Date(p.entregado + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "long" });
    return '<div class="cpestado" style="margin:8px 0 2px"><b>' + esc(t) + "</b>" + (p.seguimiento ? '<br><span style="overflow-wrap:anywhere">Seguimiento: ' + esc(p.seguimiento) + "</span>" : "") + "</div>";
  }

  function pintarPedidos(lista, confirmar) {
    var conCodigo = !!(confirmar && confirmar.codigo && $("cuentacodigo"));
    if ($("cuentacodigo")) $("cuentacodigo").hidden = !conCodigo;
    $("cuentaconfirmar").hidden = !confirmar || conCodigo;
    $("cuentanada").hidden = !!confirmar || lista.length > 0;
    $("cuentapedidos").innerHTML = lista.map(function (p) {
      return '<div class="cuentaped"><div class="cpcab"><span>' + esc(fecha(p.fecha)) + "</span><b>" + euros(p.total) + "</b></div><ul>" +
        p.productos.map(function (x) { return "<li>" + (x.cantidad > 1 ? x.cantidad + " × " : "") + esc(x.nombre) + "</li>"; }).join("") +
        '</ul>' + estadoDe(p) + '<div class="cppie"><span class="cpok">&#10004; Pagado</span>' + (p.descuento ? "<span>Ahorro: " + euros(p.descuento) + "</span>" : "") +
        "<span>Pedido " + esc(p.ref) + "</span></div></div>";
    }).join("");
  }

  var DIR = ["telefono", "linea1", "piso", "cp", "poblacion", "provincia"];
  // Provincia a partir del código postal (las dos primeras cifras), si está vacía
  var PROV = "Álava,Albacete,Alicante,Almería,Ávila,Badajoz,Illes Balears,Barcelona,Burgos,Cáceres,Cádiz,Castellón,Ciudad Real,Córdoba,A Coruña,Cuenca,Girona,Granada,Guadalajara,Gipuzkoa,Huelva,Huesca,Jaén,León,Lleida,La Rioja,Lugo,Madrid,Málaga,Murcia,Navarra,Ourense,Asturias,Palencia,Las Palmas,Pontevedra,Salamanca,Santa Cruz de Tenerife,Cantabria,Segovia,Sevilla,Soria,Tarragona,Teruel,Toledo,Valencia,Valladolid,Bizkaia,Zamora,Zaragoza,Ceuta,Melilla".split(",");
  if ($("datborrar")) $("datborrar").onclick = function () {
    if (!confirm("¿Borramos tu teléfono y tu dirección de tu cuenta?")) return;
    var b = this; b.disabled = true; error("datoserr"); $("datosok").hidden = true;
    api("datos", "POST", { envio: {} }).then(function (d) {
      b.disabled = false;
      if (d._estado !== 200) { error("datoserr", d.error || "No hemos podido borrarla."); return; }
      guardar(d); DIR.forEach(function (k) { $("dat" + k).value = ""; }); $("datosok").hidden = false; $("datosok").textContent = "Borrada.";
    }, function () { b.disabled = false; error("datoserr", "No hemos podido borrarla."); });
  };
  if ($("datcp")) $("datcp").addEventListener("change", function () {
    var p = PROV[parseInt(this.value.slice(0, 2), 10) - 1];
    if (/^\d{5}$/.test(this.value) && p) $("datprovincia").value = p;
  });

  function cargar() {
    var m = /#nueva=([\w.-]+)/.exec(location.hash);
    if (m) { $("nuevaform").dataset.token = m[1]; ver("vnueva"); return; }
    if (!sesion()) { ver("ventrar"); return; }
    ver("vcarga");
    api("yo", "GET").then(function (d) {
      if (d._estado === 401) { salir(); ver("ventrar"); return; }
      if (d._estado !== 200) throw new Error();
      guardar({ token: sesion().token, nombre: d.nombre, fundador: (d.socio || {}).fundador, dto: !!(d.socio || {}).pct });
      bocadillo(d);
      var so = d.socio || {};
      $("cuentasocio").hidden = !so.fundador;
      if (so.fundador) $("cuentasocio").innerHTML = "<b>&#11088; Socio: 10&nbsp;% para siempre</b>Se descuenta solo en la cesta.";
      else if (so.pct) {
        $("cuentasocio").hidden = false;
        $("cuentasocio").innerHTML = so.motivo === "primera" ? "<b>&#11088; Socio: 10&nbsp;% en tu primera compra</b>Se descuenta solo en la cesta. Después, un 5&nbsp;% siempre."
          : "<b>&#11088; Socio: 5&nbsp;% siempre</b>Se descuenta solo en la cesta." + (so.confirmar ? "<br>Confirma tu correo y activa tu 10&nbsp;% " + (so.plazas ? "para siempre." : "en tu primera compra.") : "");
      }
      pintarPedidos(d.pedidos || [], d.confirmar ? { codigo: d.codigo } : null);
      if ($("codcorreo")) $("codcorreo").textContent = d.correo;
      $("datnombre").value = d.nombre; $("datcorreo").textContent = d.correo; $("datofertas").checked = !!d.ofertas;
      if ($("datlinea1")) DIR.forEach(function (k) { $("dat" + k).value = (d.envio || {})[k] || ""; });
      pestana(location.hash === "#datos" ? "datos" : "pedidos");
      ver("vdentro");
    }).catch(function () { ver("ventrar"); error("entrarerr", "No hemos podido cargar tu cuenta. Prueba de nuevo en un momento."); });
  }

  enviar($("entrarform"), function () {
    error("entrarerr");
    return api("entrar", "POST", { correo: $("entcorreo").value, clave: $("entclave").value }).then(function (d) {
      if (d._estado !== 200) { error("entrarerr", d.error || "No hemos podido entrar."); return; }
      if (!guardar(d)) { error("entrarerr", SINGUARDAR); return; }
      location.hash = ""; location.reload();
    });
  });
  $("irolvido").onclick = function () { error("olvidoerr"); $("olvidook").hidden = true; $("olvcorreo").value = $("entcorreo").value; ver("volvido"); };
  $("volverentrar").onclick = function () { ver("ventrar"); };
  enviar($("olvidoform"), function () {
    error("olvidoerr");
    return api("olvido", "POST", { correo: $("olvcorreo").value }).then(function (d) {
      if (d._estado !== 200) { error("olvidoerr", d.error || "No hemos podido mandarlo."); return; }
      $("olvidook").hidden = false; $("olvidook").textContent = d.mensaje;
      demo("olvidodemo", d.correo_prueba, d.enlace_prueba);
    });
  });
  enviar($("nuevaform"), function () {
    error("nuevaerr");
    if ($("nueva1").value !== $("nueva2").value) { error("nuevaerr", "Las dos contraseñas no coinciden."); return Promise.resolve(); }
    return api("nueva-clave", "POST", { token: $("nuevaform").dataset.token, clave: $("nueva1").value }).then(function (d) {
      if (d._estado !== 200) { error("nuevaerr", d.error || "No hemos podido cambiarla."); return; }
      if (!guardar(d)) { error("nuevaerr", "Contraseña cambiada. " + SINGUARDAR); return; }
      history.replaceState(null, "", location.pathname); location.reload();
    });
  });
  enviar($("datosform"), function () {
    error("datoserr"); $("datosok").hidden = true;
    var cuerpo = { nombre: $("datnombre").value, ofertas: $("datofertas").checked };
    if ($("datlinea1")) { cuerpo.envio = {}; DIR.forEach(function (k) { cuerpo.envio[k] = $("dat" + k).value; }); }
    return api("datos", "POST", cuerpo).then(function (d) {
      if (d._estado !== 200) { error("datoserr", d.error); return; }
      guardar(d); $("datosok").hidden = false; $("datosok").textContent = "Guardado.";
    });
  });
  enviar($("claveform"), function () {
    error("claveerr"); $("claveok").hidden = true;
    return api("datos", "POST", { actual: $("clvactual").value, nueva: $("clvnueva").value }).then(function (d) {
      if (d._estado !== 200) { error("claveerr", d.error); return; }
      guardar(d); $("claveok").hidden = false; $("clvactual").value = ""; $("clvnueva").value = "";
    });
  });
  $("cuentasalir").onclick = function () { salir(); location.href = "mi-cuenta.html"; };
  window.addEventListener("hashchange", function () { if (/#nueva=/.test(location.hash)) cargar(); });
  cargar();
})();
