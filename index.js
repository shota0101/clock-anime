(function () {
  function val(id) { return document.getElementById(id).value.trim(); }

  function launch() {
    const p = new URLSearchParams();
    const sh = val('sh'), sm = val('sm');
    const eh = val('eh'), em = val('em');
    const min = val('min'), speed = val('speed');

    if (sh !== '' && (isNaN(+sh) || +sh < 0 || +sh > 23)) { alert('開始「時」は 0〜23 で入力してください。'); return; }
    if (sm !== '' && (isNaN(+sm) || +sm < 0 || +sm > 59)) { alert('開始「分」は 0〜59 で入力してください。'); return; }
    if (eh !== '' && (isNaN(+eh) || +eh < 0 || +eh > 23)) { alert('終了「時」は 0〜23 で入力してください。'); return; }
    if (em !== '' && (isNaN(+em) || +em < 0 || +em > 59)) { alert('終了「分」は 0〜59 で入力してください。'); return; }
    if (min !== '' && (isNaN(+min) || +min < 1))           { alert('経過分数は 1 以上で入力してください。'); return; }
    if (speed !== '' && (isNaN(+speed) || +speed <= 0))    { alert('速度は 0 より大きい数値を入力してください。'); return; }

    if (sh !== '') p.set('sh', sh);
    if (sm !== '') p.set('sm', sm);
    if (eh !== '') p.set('eh', eh);
    if (em !== '') p.set('em', em);
    if (min !== '') p.set('min', min);
    if (speed !== '' && speed !== '60') p.set('speed', speed);
    window.location.href = 'clock.html?' + p.toString();
  }

  document.getElementById('launch-btn').addEventListener('click', launch);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter') launch(); });
})();
