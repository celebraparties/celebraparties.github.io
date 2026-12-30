// Vuelta del pago: solo da las gracias y vacía la cesta si Stripe confirma que está pagado.
(async function () {
  var API = window.CELEBRA_API, sesion = new URLSearchParams(location.search).get("sesion");
  var mostrar = function (id) {
    ["pedcarga", "pedbien", "pedespera", "pedmal"].forEach(function (x) { document.getElementById(x).hidden = x !== id; });
  };
  if (!sesion) { mostrar("pedmal"); return; }
  try {
    var r = await window.CelebraCesta.api("/api/estado-pago?sesion=" + encodeURIComponent(sesion), {}), d = await r.json();
    if (!r.ok) throw new Error();
    if (d.pagado) {
      window.CelebraCesta.guardar([]);
      window.CelebraCesta.pintarContador();
      mostrar("pedbien");
      // 28-dic: descarga de los PDF al terminar el pago (solo si el servicio la manda; si no, queda el aviso del correo)
      var z = document.getElementById("peddesc"), q = d.descargas;
      if (z && q && ((q.listas || []).length || (q.por_correo || []).length)) {
        (q.listas || []).forEach(function (x) {
          if (String(x.url).indexOf("https://drive.google.com/") !== 0) return;
          var p = document.createElement("p"), a = document.createElement("a");
          a.className = "btn"; a.href = x.url; a.target = "_blank"; a.rel = "noopener noreferrer";
          a.textContent = "Descargar: " + x.nombre; a.style.cssText = "display:block;text-align:center"; p.appendChild(a); z.appendChild(p);
        });
        (q.por_correo || []).forEach(function (n) {
          var p = document.createElement("p"); p.textContent = (window.CelebraTexto || String)("«" + n + "»: te llega por correo en menos de 24 horas."); z.appendChild(p);
        });
        z.hidden = false;
        var v = document.getElementById("pedvolver"); if (v && (q.listas || []).length) { v.classList.add("sec"); v.style.borderColor = "currentColor"; }  // «Descargar» manda
        var t = document.getElementById("pedtexto");
        if (t) t.textContent = (q.listas || []).length ? "Te mandamos también el enlace por correo. Si no lo ves, mira en spam." : "Te hemos enviado la confirmación por correo. Si no la ves, mira en spam.";
      }
    } else if (d.en_tramite) {
      mostrar("pedespera");
    } else {
      mostrar("pedmal");
    }
  } catch (e) { mostrar("pedespera"); }
})();
