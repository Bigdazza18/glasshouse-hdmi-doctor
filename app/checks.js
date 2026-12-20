/* Expected modes are user goals, never inferred device capabilities. */
(function (root) {
  'use strict';
  var profiles = ['inspect', 'game', 'film', 'pc'];
  var labels = ['Signal overview', 'Console  /  4K 120 Hz + VRR', 'Film  /  4K 24 Hz HDR', 'PC  /  4K 60+ Hz, full chroma'];
  function positive(n) { return typeof n === 'number' && isFinite(n) && n > 0; }
  function flag(v) { return v === true ? 'On' : v === false ? 'Off' : ''; }
  function hasTiming(s) {
    return positive(s.hz) || (positive(s.width) && positive(s.height));
  }
  function assess(s, profile) {
    // Some TVs still report VRR or SDR when HDMI has no stable timing.
    // Either a full frame size or a rate can be available on its own.
    if (!hasTiming(s)) return [];
    var rows = [];
    var game = profile === 'game', film = profile === 'film', pc = profile === 'pc';
    var uhd = game || film || pc;
    function row(name, value, expected, meets, explanation, fix) {
      var status = !value ? 'unknown' : !expected ? 'info' : meets ? 'pass' : 'check';
      rows.push({ name: name, value: value || 'Unknown', status: status, target: expected,
        help: status === 'unknown' ? 'The TV did not report this reading. Try again during playback. Some models omit it.' :
          status === 'check' ? fix : explanation });
    }
    var size = positive(s.width) && positive(s.height);
    row('Resolution', size && s.width + ' × ' + s.height, uhd && '3840 × 2160',
      s.width === 3840 && s.height === 2160, 'This is the incoming signal size. An external player may already have upscaled the content.',
      'Choose 3840 × 2160 on the source. If unavailable, try connecting directly to the TV to rule out a receiver or switch.');
    var rate = positive(s.hz);
    row('Refresh rate', rate && s.hz + ' Hz', game ? '120 Hz' : film ? '24 Hz' : pc && '60 Hz or higher',
      game ? Math.abs(s.hz - 120) < 0.6 : film ? Math.abs(s.hz - 24) < 0.15 : s.hz >= 59.5,
      'The HDMI timing can differ from the content frame rate. A variable refresh rate can fluctuate.',
      game ? 'Start a game with a 120 Hz mode. Enable it in the game and console. Menus and variable refresh can show lower rates.' :
      film ? 'Try frame rate matching on the player during a 24 fps film. Other film rates and fixed 60 Hz output can be intentional.' :
      'Select 60 Hz or higher in the computer display settings. Check the dock or adapter supports that rate at 4K.');
    var hdr = s.hdr || '';
    var known = /^(SDR|HDR.*|HLG.*|Dolby.*|Technicolor.*)$/i.test(hdr);
    row('Dynamic range', known || !film ? hdr : '', film && 'HDR', !/^SDR$/i.test(hdr),
      'This is the range reported by the TV. A player can convert SDR content to HDR before output.',
      'Play a known HDR title. Check the player’s HDR output and the TV’s HDMI Deep Colour setting for this port.');
    row('Variable refresh', flag(s.vrr), game && 'On', s.vrr === true,
      'VRR allows refresh timing to follow a game. The source, game and TV must support it.',
      'Enable VRR on the console and TV, then check during gameplay. Some games and menus use fixed timing.');
    row('Chroma', s.chroma, pc && 'RGB or 4:4:4', /RGB|4:?4:?4/i.test(s.chroma || ''),
      'RGB and 4:4:4 retain full colour detail. Reduced chroma is common for video.',
      'Try RGB or 4:4:4 on the computer for sharper coloured text. If unavailable, test a lower refresh rate.');
    row('Colour depth', positive(s.bits) && s.bits + '-bit', false, false,
      'Reported bit depth describes the HDMI signal. It does not establish the panel’s native bit depth.');
    row('Low latency request', flag(s.allm), false, false,
      'ALLM lets the source request low latency. This flag does not measure actual input lag.');
    row('HDCP', s.hdcp, false, false, 'The reported content protection version alone cannot confirm that a title will play.');
    row('Picture mode', s.pictureMode, false, false, 'The active TV preset can change with the input and dynamic range.');
    row('Colour space', s.colorimetry, false, false, 'The colour standard signalled by the source does not measure actual panel coverage.');
    if (game) rows.splice(2, 0, rows.splice(3, 1)[0]);
    if (pc) rows.splice(2, 0, rows.splice(4, 1)[0]);
    return rows;
  }
  root.doctor = { profiles: profiles, labels: labels, hasTiming: hasTiming, assess: assess };
})(typeof module === 'object' ? module.exports : window);
