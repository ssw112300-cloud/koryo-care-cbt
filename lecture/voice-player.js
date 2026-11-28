/* 강의 음성 재생기 (v457)
   교육원 AI 음성 파일이 있는 장은 그 파일로 들려준다. 없는 장은 앱이 휴대폰 음성으로 읽는다.
   파일 이름 = 읽을 글의 SHA-256 (<첫 글자>/<해시>.mp3). 파일은 세 곳에 나뉘어 있고, 곳마다 index.json 이 무엇이 있는지 알려 준다:
   ① 앱 폴더 lecture/voice/  ② 음성 전용 저장소 kvoice-a·b·c·d(해시 첫 글자 0~3·4~7·8~b·c~f). 아직 안 올라온 곳은 그냥 건너뛴다. */
(function () {
  'use strict';

  var sources = ['./lecture/voice/',
    'https://ssw112300-cloud.github.io/kvoice-a/',
    'https://ssw112300-cloud.github.io/kvoice-b/',
    'https://ssw112300-cloud.github.io/kvoice-c/',
    'https://ssw112300-cloud.github.io/kvoice-d/'];
  var settled = 0;
  var media = null;
  var active = null;
  var playbackRate = 1;
  var timer = null;
  var have = new Map();   /* 있는 파일의 해시 앞 12자 → 그 파일이 있는 곳(sources 의 순번. 여러 곳에 있으면 앞 순번) */
  var ids = {};
  var SILENCE = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//MkxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxCMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxEYAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxGkAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxIwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxK8AAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBV//MkxNIAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MkxNwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
  var constants = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];

  function rotate(value, bits) { return (value >>> bits) | (value << (32 - bits)); }

  function recordingId(text) {
    var bytes = new TextEncoder().encode(text);
    var padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
    padded.set(bytes);
    padded[bytes.length] = 128;
    var view = new DataView(padded.buffer);
    view.setUint32(padded.length - 8, Math.floor(bytes.length / 0x20000000));
    view.setUint32(padded.length - 4, bytes.length * 8);
    var hash = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
                                0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    var words = new Uint32Array(64);
    for (var offset = 0; offset < padded.length; offset += 64) {
      for (var i = 0; i < 16; i++) words[i] = view.getUint32(offset + 4 * i);
      for (i = 16; i < 64; i++) {
        var x = words[i - 15], y = words[i - 2];
        var s0 = rotate(x, 7) ^ rotate(x, 18) ^ (x >>> 3);
        var s1 = rotate(y, 17) ^ rotate(y, 19) ^ (y >>> 10);
        words[i] = words[i - 16] + s0 + words[i - 7] + s1;
      }
      var a = hash[0], b = hash[1], c = hash[2], d = hash[3];
      var e = hash[4], f = hash[5], g = hash[6], h = hash[7];
      for (i = 0; i < 64; i++) {
        var t1 = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) +
                  ((e & f) ^ (~e & g)) + constants[i] + words[i]) | 0;
        var t2 = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) +
                  ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a,b,c,d,e,f,g,h].forEach(function (word, j) { hash[j] += word; });
    }
    return Array.from(hash, function (word) { return word.toString(16).padStart(8, '0'); }).join('');
  }


  function textOf(slide, part) {
    var raw = part === 'question' ? slide.tq : String(slide.tt || slide.sy || '').replace(/<\/?b>/g, '');
    return String(raw || '').replace(/\r\n?/g, '\n').trim();
  }

  function idOf(text) {
    if (!ids[text]) ids[text] = recordingId(text);
    return ids[text];
  }

  function loadIndex() {
    sources.forEach(function (base, rank) {
      var done = function () { settled += 1; };
      try {
        fetch(base + 'index.json', {cache: 'no-cache'}).then(function (res) {
          return res.ok ? res.json() : null;
        }).then(function (list) {
          if (list && typeof list.p === 'string') {
            for (var i = 0; i + 12 <= list.p.length; i += 12) {
              var key = list.p.substr(i, 12);
              if (!have.has(key) || have.get(key) > rank) have.set(key, rank);
            }
          }
        }).catch(function () {}).then(done);
      } catch (error) { done(); }
    });
  }

  /* 이 장(또는 이 장의 문제 읽기)에 교육원 음성 파일이 있는가 */
  function has(slide, part) {
    if (!have.size || !slide) return false;
    var text = textOf(slide, part);
    return !!text && have.has(idOf(text).substr(0, 12));
  }

  function element() {
    if (!media) {
      media = new Audio();
      media.preload = 'auto';
      media.setAttribute('playsinline', '');
    }
    return media;
  }

  /* 사용자가 「음성 듣기」를 누른 바로 그때 불러 둔다(아이폰은 누른 적 없는 소리의 자동 재생을 막는다) */
  function unlock() {
    try {
      var el = element();
      if (active) return;
      el.src = SILENCE;
      var pending = el.play();
      if (pending && pending.catch) pending.catch(function () {});
    } catch (error) {}
  }

  function stop() {
    active = null;
    clearTimeout(timer);
    if (!media) return;
    media.onplaying = media.onwaiting = media.onended = media.onerror = null;
    media.pause();
    media.removeAttribute('src');
    media.load();
  }

  function setRate(value) {
    if (Number.isFinite(value) && value > 0) playbackRate = Math.max(0.5, Math.min(3, value));
    if (media) media.playbackRate = playbackRate;
  }

  function play(request) {
    stop();
    var text = textOf(request.slide, request.part);
    if (!text) { request.onError('이 장에 읽을 대본이 없습니다.'); return; }
    active = request;
    function fail(message) {
      if (active !== request) return;
      stop();
      request.onError(message);
    }
    function waiting() {
      if (active !== request) return;
      if (request.onStatus) request.onStatus('교육원 AI 강의 음성을 불러오는 중입니다.');
      clearTimeout(timer);
      timer = setTimeout(function () { fail('음성을 불러오는 데 시간이 걸립니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); }, 20000);
    }
    try {
      var id = idOf(text);
      var el = element();
      el.onwaiting = waiting;
      el.onplaying = function () {
        if (active !== request) return;
        clearTimeout(timer);
        el.playbackRate = playbackRate;
        if (request.onStatus) request.onStatus('');
      };
      el.onended = function () {
        if (active !== request) return;
        active = null;
        clearTimeout(timer);
        request.onEnd();
      };
      el.onerror = function () { fail('이 장의 교육원 음성 파일을 열 수 없습니다.'); };
      var rank = have.get(id.substr(0, 12));
      if (rank === undefined) { fail('이 장의 교육원 음성 파일이 없습니다.'); return; }
      el.src = sources[rank] + id.charAt(0) + '/' + id + '.mp3';
      setRate(request.rate);
      waiting();
      var pending = el.play();
      if (pending && pending.catch) pending.catch(function (error) {
        fail(error && error.name === 'NotAllowedError' ? '재생하려면 음성 버튼을 한 번 더 눌러 주세요.' : '교육원 음성을 재생하지 못했습니다.');
      });
    } catch (error) { fail('이 브라우저에서 교육원 음성을 열 수 없습니다.'); }
  }

  loadIndex();
  window.KLectureVoice = {play: play, stop: stop, setRate: setRate, has: has, unlock: unlock,
    ready: function () { return settled >= sources.length; }, count: function () { return have.size; }};
})();
