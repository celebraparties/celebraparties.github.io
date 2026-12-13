// 13-dic (Armand, opción a): «Mi cuenta» sin contraseña. Correo -> código de 6 cifras -> «Hola, nombre» y sus compras.
// La sesión (firmada por el servicio de pagos) se guarda en este navegador 30 días. Nunca se guarda el código.
(function () {
  var CLAVE = "celebra_cuenta_v1";
  if (!document.getElementById("cuentapag")) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { var d = document.createElement("div"); d.textContent = t == null ? "" : t; return d.innerHTML; };
  var euros = function (c) { return (c / 100).toFixed(2).replace(".", ",") + " €"; };
  var fecha = function (s) { return new Date(s * 1000).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }); };
  var paso = function (id) { ["cuentacorreo", "cuentacodigo", "cuentacarga", "cuentadentro"].forEach(function (x) { $(x).hidden = x !== id; }); };
  var error = function (id, txt) { var e = $(id); e.textContent = txt || ""; e.hidden = !txt; };
  var api = function (ruta, metodo, cuerpo, token) {
    var cab = { "Content-Type": "application/json" };
    if (token) cab.Authorization = "Bearer " + token;
    return window.CelebraCesta.api(ruta, { method: metodo, headers: cab, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._estado = r.status; return d; }); });
  };
  var correo = "", reto = "";

  function cargar() {
    var token = localStorage.getItem(CLAVE);
    if (!token) { paso("cuentacorreo"); return; }
    paso("cuentacarga");
    api("/api/cuenta/pedidos", "GET", null, token).then(function (d) {
      if (d._estado === 401) { localStorage.removeItem(CLAVE); paso("cuentacorreo"); return; }
      if (d._estado !== 200) throw new Error(d.error);
      $("cuentahola").textContent = d.nombre ? "Hola, " + d.nombre : "Hola";
      $("cuentaquien").textContent = "Has entrado con " + d.correo + ".";
      var lista = d.pedidos || [];
      $("cuentanada").hidden = lista.length > 0;
      $("cuentapedidos").innerHTML = lista.map(function (p) {
        return '<div class="cuentaped"><div class="cpcab"><span>' + esc(fecha(p.fecha)) + '</span><b>' + euros(p.total) + "</b></div>" +
          "<ul>" + p.productos.map(function (x) { return "<li>" + (x.cantidad > 1 ? x.cantidad + " × " : "") + esc(x.nombre) + "</li>"; }).join("") + "</ul>" +
          '<div class="cppie"><span class="cpok">&#10004; Pagado</span>' + (p.descuento ? "<span>Ahorro con código: " + euros(p.descuento) + "</span>" : "") +
          "<span>Pedido " + esc(p.ref) + "</span></div></div>";
      }).join("");
      paso("cuentadentro");
    }).catch(function () {
      paso("cuentacorreo");
      error("cuentaerr1", "No hemos podido cargar tus pedidos. Prueba de nuevo en un momento.");
    });
  }

  $("cuentaform1").onsubmit = function (ev) {
    ev.preventDefault();
    error("cuentaerr1");
    var b = this.querySelector("button"); b.disabled = true;
    correo = $("cuentamail").value.trim();
    api("/api/cuenta/codigo", "POST", { correo: correo }).then(function (d) {
      if (d._estado !== 200) throw new Error(d.error || "No hemos podido mandarte el código.");
      reto = d.reto;
      $("cuentaa").textContent = correo;
      $("cuentademo").hidden = !d.codigo_prueba;
      if (d.codigo_prueba) $("cuentademo").textContent = "Web de prueba: tu código es " + d.codigo_prueba + " (en la web real llega por correo).";
      paso("cuentacodigo");
      $("cuentacod").value = ""; $("cuentacod").focus();
    }).catch(function (e) { error("cuentaerr1", e.message); }).then(function () { b.disabled = false; });
  };

  $("cuentaform2").onsubmit = function (ev) {
    ev.preventDefault();
    error("cuentaerr2");
    var b = this.querySelector("button"); b.disabled = true;
    api("/api/cuenta/entrar", "POST", { correo: correo, reto: reto, codigo: $("cuentacod").value }).then(function (d) {
      if (d._estado !== 200 || !d.token) throw new Error(d.error || "El código no es correcto.");
      localStorage.setItem(CLAVE, d.token);
      cargar();
    }).catch(function (e) { error("cuentaerr2", e.message); }).then(function () { b.disabled = false; });
  };

  $("cuentaotro").onclick = function () { error("cuentaerr2"); paso("cuentacorreo"); };
  $("cuentasalir").onclick = function () { localStorage.removeItem(CLAVE); $("cuentamail").value = ""; paso("cuentacorreo"); };
  cargar();
})();
