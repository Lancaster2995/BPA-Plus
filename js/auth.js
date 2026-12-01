/* Inicio de sesión real con Firebase Auth: la sesión queda recordada en el equipo, sin PIN. */
(function (global) {
  'use strict';

  var Cloud = global.BPAPLUS.cloud, message = Cloud.authMessage, currentUser = null, screen;

  function removeScreen() { if (screen) screen.remove(); screen = null; }
  function showLogin() {
    if (screen) return;
    screen = document.createElement('div'); screen.className = 'authscreen';
    screen.innerHTML = '<form class="auth-card" id="authForm">' +
      '<img class="auth-logo" src="icons/icon-192.png?v=6" alt="">' +
      '<h1>BPA Plus</h1><p class="auth-lead">Tus registros BPA, sincronizados y protegidos.</p>' +
      '<label>Correo electrónico<input class="auth-input" id="authEmail" type="email" autocomplete="email" required></label>' +
      '<label>Contraseña<input class="auth-input" id="authPassword" type="password" autocomplete="current-password" minlength="6" required></label>' +
      '<div class="auth-error" id="authError" role="alert"></div>' +
      '<button class="auth-primary" id="authLogin" type="submit">Iniciar sesión</button>' +
      '<button class="auth-secondary" id="authCreate" type="button">Crear mi cuenta</button>' +
      '<button class="auth-link" id="authReset" type="button">Olvidé mi contraseña</button>' +
      '</form>';
    document.body.appendChild(screen);

    var form = document.getElementById('authForm'), email = document.getElementById('authEmail');
    var password = document.getElementById('authPassword'), error = document.getElementById('authError');
    function busy(on) { form.querySelectorAll('button').forEach(function (b) { b.disabled = on; }); }
    function values() { error.textContent = ''; if (!form.reportValidity()) return null; return [email.value.trim(), password.value]; }
    function run(action) {
      var v = values(); if (!v) return;
      busy(true); action(Cloud.getAuth(), v[0], v[1]).catch(function (err) { error.textContent = message(err); busy(false); });
    }
    form.onsubmit = function (e) { e.preventDefault(); run(Cloud.api().signInWithEmailAndPassword); };
    document.getElementById('authCreate').onclick = function () { run(Cloud.api().createUserWithEmailAndPassword); };
    document.getElementById('authReset').onclick = function () {
      var address = email.value.trim();
      if (!address) { error.textContent = 'Escribe primero tu correo.'; email.focus(); return; }
      busy(true);
      Cloud.api().sendPasswordResetEmail(Cloud.getAuth(), address).then(function () {
        error.className = 'auth-error ok'; error.textContent = 'Te enviamos un enlace para restablecerla.'; busy(false);
      }).catch(function (err) { error.textContent = message(err); busy(false); });
    };
    setTimeout(function () { email.focus(); }, 0);
  }

  function gate(next) {
    Cloud.init().then(function () {
      var started = false;
      Cloud.api().onAuthStateChanged(Cloud.getAuth(), function (user) {
        currentUser = user || null;
        Cloud.setUid(user && user.uid);
        if (!user) { showLogin(); return; }
        removeScreen();
        // La sesión se cerró y volvió a abrirse sin recargar (quizá otra cuenta): lo que hay en memoria es de la anterior.
        if (started) return location.reload();
        started = true; next();
      });
    }).catch(function (err) {
      showLogin();
      document.getElementById('authError').textContent = message(err);
      document.getElementById('authForm').querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    });
  }

  function signOut() { return Cloud.api().signOut(Cloud.getAuth()); }

  global.BPAPLUS = global.BPAPLUS || {};
  global.BPAPLUS.auth = { gate: gate, signOut: signOut, current: function () { return currentUser; } };
})(window);
