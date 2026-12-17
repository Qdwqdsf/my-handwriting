(function () {
  'use strict';

  /**
   * Hand-authored single-stroke vector letterforms for "我嘅字跡" v4.0.
   * Original informal handwriting polylines in a 0..100 normalized glyph box:
   *   y = 10: cap height / ascender top
   *   y = 18: t-top / i,j dot vertical center
   *   y = 34: x-height
   *   y = 78: baseline
   *   y = 98: descender bottom
   * Each glyph: { w: advanceWidth (0..100), s: [ [[x, y], ...], ... ] }
   */
  const GLYPHS = {
    // Uppercase A-Z
    A: {
      w: 62,
      s: [
        [[6, 78], [16, 48], [26, 22], [31, 10], [36, 22], [46, 48], [56, 78]],
        [[16, 54], [31, 53], [46, 54]]
      ]
    },
    B: {
      w: 60,
      s: [
        [[12, 11], [11, 44], [11, 78]],
        [[11, 12], [28, 10], [42, 13], [48, 22], [46, 33], [36, 40], [12, 42]],
        [[13, 42], [36, 42], [48, 48], [52, 60], [47, 72], [33, 77], [11, 77]]
      ]
    },
    C: {
      w: 58,
      s: [
        [[50, 22], [43, 13], [31, 10], [19, 14], [10, 27], [8, 45], [10, 63], [19, 75], [32, 78], [45, 74], [52, 66]]
      ]
    },
    D: {
      w: 60,
      s: [
        [[12, 11], [11, 44], [11, 78]],
        [[11, 12], [29, 11], [44, 18], [52, 32], [53, 48], [48, 64], [36, 74], [21, 78], [11, 77]]
      ]
    },
    E: {
      w: 54,
      s: [
        [[12, 11], [11, 44], [11, 77]],
        [[12, 11], [30, 10], [46, 11]],
        [[12, 43], [28, 42], [41, 43]],
        [[11, 77], [30, 78], [48, 77]]
      ]
    },
    F: {
      w: 52,
      s: [
        [[12, 11], [11, 44], [11, 78]],
        [[12, 11], [30, 10], [46, 11]],
        [[12, 44], [28, 43], [40, 44]]
      ]
    },
    G: {
      w: 62,
      s: [
        [[51, 21], [43, 12], [31, 10], [19, 14], [10, 27], [8, 45], [10, 63], [19, 75], [32, 78], [46, 74], [53, 63], [53, 47], [34, 47]]
      ]
    },
    H: {
      w: 60,
      s: [
        [[11, 10], [11, 44], [11, 78]],
        [[49, 10], [49, 44], [49, 78]],
        [[11, 43], [30, 42], [49, 43]]
      ]
    },
    I: {
      w: 32,
      s: [
        [[16, 11], [16, 44], [16, 77]],
        [[8, 11], [16, 10], [24, 11]],
        [[8, 77], [16, 78], [24, 77]]
      ]
    },
    J: {
      w: 46,
      s: [
        [[35, 11], [35, 48], [33, 66], [26, 75], [16, 78], [8, 72], [6, 62]],
        [[22, 11], [35, 10], [42, 11]]
      ]
    },
    K: {
      w: 56,
      s: [
        [[11, 10], [11, 44], [11, 78]],
        [[47, 11], [29, 29], [12, 46]],
        [[21, 38], [35, 58], [49, 78]]
      ]
    },
    L: {
      w: 50,
      s: [
        [[12, 10], [11, 44], [11, 77], [28, 78], [45, 77]]
      ]
    },
    M: {
      w: 72,
      s: [
        [[9, 78], [10, 44], [12, 11]],
        [[12, 11], [24, 34], [36, 56], [48, 34], [60, 11]],
        [[60, 11], [61, 44], [63, 78]]
      ]
    },
    N: {
      w: 60,
      s: [
        [[11, 78], [11, 44], [12, 11]],
        [[12, 11], [30, 45], [48, 77]],
        [[48, 77], [49, 44], [49, 10]]
      ]
    },
    O: {
      w: 62,
      s: [
        [[32, 10], [19, 13], [10, 26], [8, 44], [10, 63], [19, 75], [32, 78], [45, 75], [53, 62], [55, 44], [52, 26], [43, 13], [31, 10]]
      ]
    },
    P: {
      w: 56,
      s: [
        [[11, 11], [11, 44], [11, 78]],
        [[11, 12], [29, 10], [43, 14], [49, 24], [47, 36], [37, 44], [22, 46], [11, 45]]
      ]
    },
    Q: {
      w: 64,
      s: [
        [[32, 10], [19, 13], [10, 26], [8, 44], [10, 63], [19, 75], [32, 78], [45, 75], [53, 62], [55, 44], [52, 26], [43, 13], [31, 10]],
        [[37, 62], [47, 72], [58, 84]]
      ]
    },
    R: {
      w: 58,
      s: [
        [[11, 11], [11, 44], [11, 78]],
        [[11, 12], [29, 10], [43, 14], [48, 24], [46, 36], [35, 43], [12, 45]],
        [[28, 44], [40, 61], [52, 78]]
      ]
    },
    S: {
      w: 54,
      s: [
        [[46, 20], [39, 12], [27, 10], [15, 14], [10, 23], [13, 33], [26, 41], [40, 48], [47, 58], [45, 70], [34, 77], [19, 77], [9, 71], [7, 64]]
      ]
    },
    T: {
      w: 54,
      s: [
        [[6, 11], [27, 10], [48, 11]],
        [[27, 11], [27, 44], [27, 78]]
      ]
    },
    U: {
      w: 60,
      s: [
        [[11, 10], [11, 48], [13, 66], [21, 75], [31, 78], [41, 75], [48, 65], [50, 46], [50, 10]]
      ]
    },
    V: {
      w: 58,
      s: [
        [[7, 10], [18, 44], [29, 78]],
        [[29, 78], [40, 44], [51, 10]]
      ]
    },
    W: {
      w: 76,
      s: [
        [[7, 10], [15, 44], [23, 78]],
        [[23, 78], [31, 50], [38, 26], [45, 50], [53, 78]],
        [[53, 78], [61, 44], [69, 10]]
      ]
    },
    X: {
      w: 56,
      s: [
        [[8, 11], [28, 44], [48, 77]],
        [[48, 11], [28, 44], [8, 77]]
      ]
    },
    Y: {
      w: 56,
      s: [
        [[8, 10], [19, 28], [28, 44]],
        [[48, 10], [37, 28], [28, 44], [28, 61], [28, 78]]
      ]
    },
    Z: {
      w: 54,
      s: [
        [[9, 11], [28, 10], [46, 11]],
        [[46, 11], [27, 44], [8, 77]],
        [[8, 77], [28, 78], [47, 77]]
      ]
    },

    // Lowercase a-z (informal single-stroke handwriting forms)
    a: {
      w: 54,
      s: [
        [[42, 43], [35, 35], [24, 34], [14, 39], [9, 51], [10, 65], [17, 75], [28, 78], [38, 72], [42, 61]],
        [[43, 35], [42, 56], [43, 72], [47, 78], [50, 76]]
      ]
    },
    b: {
      w: 50,
      s: [
        [[11, 10], [11, 44], [11, 78]],
        [[12, 48], [19, 37], [30, 34], [40, 39], [44, 52], [43, 66], [35, 76], [23, 78], [14, 72], [11, 64]]
      ]
    },
    c: {
      w: 46,
      s: [
        [[41, 43], [35, 35], [25, 34], [15, 39], [9, 51], [10, 65], [17, 75], [28, 78], [38, 75], [43, 70]]
      ]
    },
    d: {
      w: 50,
      s: [
        [[41, 43], [34, 35], [24, 34], [14, 39], [9, 52], [10, 66], [17, 75], [27, 78], [37, 72], [41, 60]],
        [[42, 10], [41, 44], [42, 72], [44, 78]]
      ]
    },
    e: {
      w: 52,
      s: [
        [[11, 56], [28, 56], [44, 54], [44, 44], [37, 35], [25, 34], [15, 40], [9, 53], [11, 67], [19, 75], [31, 78], [42, 74], [46, 69]]
      ]
    },
    f: {
      w: 40,
      s: [
        [[36, 15], [30, 10], [22, 11], [18, 20], [18, 46], [18, 78]],
        [[7, 36], [19, 35], [33, 36]]
      ]
    },
    g: {
      w: 54,
      s: [
        [[43, 42], [35, 35], [24, 34], [14, 39], [9, 51], [10, 65], [17, 74], [28, 76], [38, 70], [43, 58]],
        [[44, 35], [44, 65], [42, 84], [34, 94], [24, 98], [13, 95], [9, 89]]
      ]
    },
    h: {
      w: 50,
      s: [
        [[11, 10], [11, 44], [11, 78]],
        [[11, 50], [18, 38], [28, 34], [37, 37], [41, 46], [41, 63], [42, 78]]
      ]
    },
    i: {
      w: 24,
      s: [
        [[12, 35], [12, 57], [12, 75], [15, 78]],
        [[12, 18]]
      ]
    },
    j: {
      w: 28,
      s: [
        [[17, 35], [17, 65], [16, 84], [11, 94], [5, 97], [2, 94]],
        [[17, 18]]
      ]
    },
    k: {
      w: 46,
      s: [
        [[11, 10], [11, 44], [11, 78]],
        [[39, 35], [25, 47], [12, 58]],
        [[21, 51], [31, 65], [41, 78]]
      ]
    },
    l: {
      w: 24,
      s: [
        [[12, 10], [12, 46], [12, 73], [15, 78], [19, 76]]
      ]
    },
    m: {
      w: 72,
      s: [
        [[9, 35], [9, 57], [9, 78]],
        [[9, 46], [16, 36], [25, 34], [33, 38], [36, 48], [36, 78]],
        [[36, 46], [43, 36], [52, 34], [60, 38], [63, 48], [63, 74], [66, 78]]
      ]
    },
    n: {
      w: 50,
      s: [
        [[10, 35], [10, 57], [10, 78]],
        [[10, 48], [17, 37], [27, 34], [36, 37], [40, 47], [40, 74], [43, 78]]
      ]
    },
    o: {
      w: 48,
      s: [
        [[24, 34], [14, 38], [9, 49], [9, 63], [14, 74], [24, 78], [34, 74], [40, 63], [40, 49], [34, 38], [24, 34]]
      ]
    },
    p: {
      w: 50,
      s: [
        [[11, 35], [11, 67], [11, 98]],
        [[11, 47], [18, 37], [28, 34], [38, 39], [43, 51], [42, 65], [34, 75], [23, 78], [14, 73], [11, 66]]
      ]
    },
    q: {
      w: 50,
      s: [
        [[41, 43], [34, 35], [24, 34], [14, 39], [9, 51], [10, 65], [17, 74], [27, 77], [37, 71], [41, 59]],
        [[41, 35], [41, 67], [41, 98], [46, 92]]
      ]
    },
    r: {
      w: 38,
      s: [
        [[11, 35], [11, 57], [11, 78]],
        [[11, 49], [16, 39], [24, 34], [31, 35], [35, 39]]
      ]
    },
    s: {
      w: 42,
      s: [
        [[36, 40], [30, 34], [20, 34], [11, 39], [10, 47], [17, 53], [29, 58], [37, 65], [35, 74], [25, 78], [14, 77], [8, 72]]
      ]
    },
    t: {
      w: 34,
      s: [
        [[15, 18], [15, 48], [15, 70], [19, 77], [26, 78], [31, 74]],
        [[6, 36], [17, 35], [29, 36]]
      ]
    },
    u: {
      w: 50,
      s: [
        [[10, 35], [10, 62], [13, 73], [21, 78], [31, 76], [38, 66], [40, 52]],
        [[40, 35], [40, 59], [41, 74], [44, 78]]
      ]
    },
    v: {
      w: 46,
      s: [
        [[7, 35], [15, 57], [23, 78]],
        [[23, 78], [31, 57], [39, 35]]
      ]
    },
    w: {
      w: 66,
      s: [
        [[6, 35], [13, 57], [19, 78]],
        [[19, 78], [26, 56], [33, 38], [40, 56], [47, 78]],
        [[47, 78], [54, 57], [60, 35]]
      ]
    },
    x: {
      w: 46,
      s: [
        [[8, 35], [23, 57], [38, 78]],
        [[38, 35], [23, 57], [8, 78]]
      ]
    },
    y: {
      w: 48,
      s: [
        [[8, 35], [16, 56], [24, 76]],
        [[40, 35], [31, 58], [22, 80], [15, 93], [8, 98], [4, 96]]
      ]
    },
    z: {
      w: 44,
      s: [
        [[8, 35], [22, 34], [36, 35]],
        [[36, 35], [22, 57], [7, 77]],
        [[7, 77], [22, 78], [38, 77]]
      ]
    },

    // Digits 0-9
    '0': {
      w: 56,
      s: [
        [[28, 11], [17, 14], [10, 27], [8, 44], [10, 62], [17, 75], [28, 78], [39, 75], [46, 62], [48, 44], [46, 27], [39, 14], [28, 11]]
      ]
    },
    '1': {
      w: 36,
      s: [
        [[10, 23], [19, 15], [24, 11], [24, 45], [24, 77]],
        [[11, 77], [24, 78], [33, 77]]
      ]
    },
    '2': {
      w: 54,
      s: [
        [[10, 24], [16, 14], [28, 10], [40, 14], [45, 24], [43, 36], [33, 49], [19, 63], [8, 77], [28, 78], [47, 77]]
      ]
    },
    '3': {
      w: 54,
      s: [
        [[11, 18], [20, 11], [33, 11], [43, 17], [44, 28], [37, 37], [23, 42], [38, 46], [46, 56], [45, 68], [36, 76], [22, 78], [11, 73], [8, 68]]
      ]
    },
    '4': {
      w: 56,
      s: [
        [[36, 11], [21, 35], [7, 57], [28, 56], [49, 57]],
        [[38, 11], [38, 45], [38, 78]]
      ]
    },
    '5': {
      w: 54,
      s: [
        [[43, 11], [27, 11], [14, 12], [12, 26], [11, 41], [23, 38], [36, 40], [45, 49], [46, 62], [39, 73], [27, 78], [15, 76], [9, 70]]
      ]
    },
    '6': {
      w: 54,
      s: [
        [[42, 16], [34, 11], [24, 12], [14, 22], [9, 39], [9, 58], [14, 72], [25, 78], [38, 76], [45, 66], [45, 53], [37, 44], [25, 42], [14, 47], [10, 56]]
      ]
    },
    '7': {
      w: 52,
      s: [
        [[8, 12], [27, 11], [45, 11], [34, 42], [24, 62], [19, 78]]
      ]
    },
    '8': {
      w: 54,
      s: [
        [[27, 42], [17, 37], [12, 27], [14, 16], [26, 10], [38, 15], [42, 26], [37, 37], [26, 43], [14, 50], [9, 61], [12, 72], [24, 78], [37, 76], [45, 66], [43, 54], [34, 46], [27, 42]]
      ]
    },
    '9': {
      w: 54,
      s: [
        [[44, 30], [39, 17], [29, 11], [17, 13], [10, 23], [10, 36], [17, 45], [29, 47], [40, 41], [45, 31]],
        [[45, 25], [43, 50], [38, 68], [29, 76], [18, 78], [11, 73]]
      ]
    },

    // 17 required punctuation symbols: . , ! ? ' " - : ; ( ) & % $ + = /
    '.': {
      w: 28,
      s: [
        [[14, 75]]
      ]
    },
    ',': {
      w: 28,
      s: [
        [[15, 73], [14, 81], [10, 88]]
      ]
    },
    '!': {
      w: 28,
      s: [
        [[14, 11], [14, 36], [14, 58]],
        [[14, 75]]
      ]
    },
    '?': {
      w: 48,
      s: [
        [[10, 23], [15, 13], [25, 10], [36, 14], [40, 23], [37, 34], [27, 43], [23, 51], [23, 58]],
        [[23, 75]]
      ]
    },
    "'": {
      w: 24,
      s: [
        [[13, 11], [12, 21], [9, 29]]
      ]
    },
    '"': {
      w: 40,
      s: [
        [[11, 11], [10, 21], [8, 29]],
        [[28, 11], [27, 21], [25, 29]]
      ]
    },
    '-': {
      w: 38,
      s: [
        [[8, 52], [19, 52], [30, 52]]
      ]
    },
    ':': {
      w: 24,
      s: [
        [[12, 42]],
        [[12, 74]]
      ]
    },
    ';': {
      w: 24,
      s: [
        [[12, 42]],
        [[13, 73], [12, 81], [8, 88]]
      ]
    },
    '(': {
      w: 32,
      s: [
        [[24, 8], [15, 24], [11, 44], [12, 65], [17, 81], [24, 92]]
      ]
    },
    ')': {
      w: 32,
      s: [
        [[9, 8], [17, 24], [21, 44], [20, 65], [15, 81], [9, 92]]
      ]
    },
    '&': {
      w: 62,
      s: [
        [[49, 77], [34, 62], [18, 43], [13, 26], [17, 14], [26, 10], [34, 15], [34, 26], [24, 38], [12, 51], [8, 63], [12, 74], [23, 78], [36, 74], [47, 62], [53, 52]]
      ]
    },
    '%': {
      w: 68,
      s: [
        [[19, 13], [12, 16], [9, 24], [12, 32], [20, 35], [27, 31], [29, 22], [25, 15], [19, 13]],
        [[53, 12], [34, 44], [15, 77]],
        [[50, 54], [43, 57], [40, 65], [43, 73], [51, 76], [58, 72], [60, 63], [56, 56], [50, 54]]
      ]
    },
    '$': {
      w: 54,
      s: [
        [[43, 22], [36, 15], [25, 14], [14, 18], [11, 27], [16, 36], [29, 43], [41, 49], [45, 59], [41, 70], [29, 75], [16, 74], [9, 67]],
        [[27, 5], [27, 44], [27, 84]]
      ]
    },
    '+': {
      w: 50,
      s: [
        [[25, 29], [25, 51], [25, 72]],
        [[8, 51], [25, 51], [42, 51]]
      ]
    },
    '=': {
      w: 48,
      s: [
        [[8, 41], [24, 41], [40, 41]],
        [[8, 60], [24, 60], [40, 60]]
      ]
    },
    '/': {
      w: 42,
      s: [
        [[34, 10], [21, 46], [8, 84]]
      ]
    },

    // Bonus common ASCII symbols
    '@': {
      w: 68,
      s: [
        [[46, 48], [41, 38], [32, 36], [23, 41], [20, 52], [23, 62], [32, 65], [41, 60], [46, 49]],
        [[46, 37], [44, 57], [47, 65], [54, 64], [60, 54], [61, 39], [55, 23], [42, 13], [26, 13], [13, 23], [7, 42], [9, 62], [18, 76], [33, 81], [48, 78]]
      ]
    },
    '#': {
      w: 58,
      s: [
        [[22, 16], [18, 47], [14, 77]],
        [[43, 16], [39, 47], [35, 77]],
        [[9, 37], [29, 37], [49, 37]],
        [[7, 57], [27, 57], [47, 57]]
      ]
    },
    '*': {
      w: 44,
      s: [
        [[22, 16], [22, 32], [22, 48]],
        [[9, 24], [22, 32], [35, 40]],
        [[35, 24], [22, 32], [9, 40]]
      ]
    },
    '[': {
      w: 32,
      s: [
        [[24, 10], [12, 10], [12, 50], [12, 88], [24, 88]]
      ]
    },
    ']': {
      w: 32,
      s: [
        [[9, 10], [21, 10], [21, 50], [21, 88], [9, 88]]
      ]
    },
    '_': {
      w: 48,
      s: [
        [[5, 84], [24, 84], [43, 84]]
      ]
    },
    '~': {
      w: 48,
      s: [
        [[7, 52], [15, 44], [24, 52], [33, 59], [41, 51]]
      ]
    },
    '\\': {
      w: 42,
      s: [
        [[8, 10], [21, 46], [34, 84]]
      ]
    },
    '<': {
      w: 48,
      s: [
        [[39, 30], [24, 41], [9, 51], [24, 62], [39, 73]]
      ]
    },
    '>': {
      w: 48,
      s: [
        [[9, 30], [24, 41], [39, 51], [24, 62], [9, 73]]
      ]
    },
    '|': {
      w: 24,
      s: [
        [[12, 8], [12, 49], [12, 90]]
      ]
    },
    '^': {
      w: 42,
      s: [
        [[9, 34], [21, 14], [33, 34]]
      ]
    }
  };

  const UPPER_SET = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
  const LOWER_SET = new Set('abcdefghijklmnopqrstuvwxyz'.split(''));
  const DIGIT_SET = new Set('0123456789'.split(''));
  const ASCENDER_SET = new Set(['b', 'd', 'f', 'h', 'k', 'l', 't']);
  const DESCENDER_SET = new Set(['g', 'j', 'p', 'q', 'y']);

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  // Deterministic pseudo-random helper in [-1, 1] seeded by integer index + salt
  function seededSigned(seed, salt) {
    let h = ((seed + 1) * 374761393 + (salt || 1) * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    return (h / 4294967295) * 2 - 1;
  }

  function hasChar(ch) {
    return Boolean(ch && Object.prototype.hasOwnProperty.call(GLYPHS, ch));
  }

  function getSupportedChars() {
    return Object.keys(GLYPHS);
  }

  function subdivideStroke(rawPts) {
    const pts = rawPts.map((pt) => ({ x: pt[0] / 100, y: pt[1] / 100 }));
    if (pts.length <= 1) return pts;

    const out = [pts[0]];
    const maxSeg = 0.13;
    const targetStep = 0.105;

    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist > maxSeg) {
        const steps = Math.ceil(dist / targetStep);
        for (let k = 1; k < steps; k++) {
          const t = k / steps;
          out.push({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t
          });
        }
      }
      out.push(b);
    }
    return out;
  }

  function generateGlyphStrokes(ch, profile, seed, opts) {
    const glyph = GLYPHS[ch];
    if (!glyph) return [];

    const options = opts || {};
    const neutral = Boolean(options.neutral);
    const prof = profile || {};
    const charSeed = (Number.isFinite(seed) ? seed : 0) * 31 + (ch.codePointAt(0) || 65);

    const baseSlantDeg = neutral ? 0 : clamp(prof.slantDeg || 0, -25, 25);
    const slantVarDeg = neutral ? 0 : seededSigned(charSeed, 41) * 1.4;
    const totalSlantRad = ((baseSlantDeg + slantVarDeg) * Math.PI) / 180;
    const tanSlant = Math.tan(totalSlantRad);

    const baseScaleX = neutral ? 1 : clamp(prof.scaleX || 1, 0.72, 1.32);
    const charScaleXVar = neutral ? 1 : 1 + seededSigned(charSeed, 31) * 0.045;
    const xScale = baseScaleX * charScaleXVar;

    let baseScaleY = neutral ? 1 : clamp(prof.scaleY || 1, 0.90, 1.10);
    if (!neutral) {
      if (UPPER_SET.has(ch) || DIGIT_SET.has(ch)) {
        baseScaleY = clamp(prof.upperScaleY || prof.scaleY || 1, 0.88, 1.14);
      } else if (LOWER_SET.has(ch)) {
        const ratioMod = prof.capToXRatio ? clamp(1.56 / prof.capToXRatio, 0.84, 1.16) : 1;
        const lowerBase = clamp(prof.lowerScaleY || prof.scaleY || 1, 0.88, 1.12);
        baseScaleY = clamp(lowerBase * (0.55 + 0.45 * ratioMod), 0.84, 1.16);
      }
    }
    const charScaleYVar = neutral ? 1 : 1 + seededSigned(charSeed, 37) * 0.04;
    const yScale = baseScaleY * charScaleYVar;

    const rotDeg = neutral ? 0 : seededSigned(charSeed, 23) * clamp(prof.rotationJitterDeg || 1.3, 0.5, 3.8);
    const rotRad = (rotDeg * Math.PI) / 180;
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);

    const cx = (glyph.w / 100) * 0.5;
    const yBase = 0.78;
    const yRotCenter = 0.54;
    const curvFactor = neutral ? 0 : clamp((prof.curvature || 0.28) / 0.28, 0.7, 1.4);

    const result = [];

    for (let sIdx = 0; sIdx < glyph.s.length; sIdx++) {
      const sub = subdivideStroke(glyph.s[sIdx]);
      if (sub.length === 0) continue;

      if (sub.length === 1) {
        const pt = sub[0];
        let x = cx + (pt.x - cx) * xScale;
        let y = yBase + (pt.y - yBase) * yScale;
        if (!neutral) {
          x += (yBase - y) * tanSlant;
          const dx = x - cx;
          const dy = y - yRotCenter;
          x = cx + dx * cosR - dy * sinR + seededSigned(charSeed + sIdx * 13, 53) * 0.008;
          y = yRotCenter + dx * sinR + dy * cosR + seededSigned(charSeed + sIdx * 13, 59) * 0.008;
        }
        result.push([{ x, y, p: neutral ? 0.5 : 0.62 }]);
        continue;
      }

      // Compute cumulative arc length for taper & smooth organic wobble
      const cumLen = [0];
      let totalLen = 0;
      for (let i = 1; i < sub.length; i++) {
        totalLen += Math.hypot(sub[i].x - sub[i - 1].x, sub[i].y - sub[i - 1].y);
        cumLen.push(totalLen);
      }
      const denom = Math.max(totalLen, 0.001);

      const bowAmpX = neutral ? 0 : seededSigned(charSeed + sIdx * 17, 61) * 0.015 * curvFactor;
      const bowAmpY = neutral ? 0 : seededSigned(charSeed + sIdx * 17, 67) * 0.012 * curvFactor;
      const pressurePhase = seededSigned(charSeed + sIdx * 19, 71);

      const outStroke = [];
      for (let i = 0; i < sub.length; i++) {
        const t = cumLen[i] / denom;
        let px = sub[i].x;
        let py = sub[i].y;

        if (!neutral) {
          const bow = Math.sin(Math.PI * t);
          const jitX = seededSigned(charSeed + sIdx * 29 + i * 7, 73) * 0.007 * curvFactor;
          const jitY = seededSigned(charSeed + sIdx * 29 + i * 7, 79) * 0.007 * curvFactor;
          px += bow * bowAmpX + jitX;
          py += bow * bowAmpY + jitY;
        }

        // Scale around center/baseline
        let x = cx + (px - cx) * xScale;
        let y = yBase + (py - yBase) * yScale;

        // Apply user slant (positive slantDeg leans top right)
        x += (yBase - y) * tanSlant;

        // Apply slight per-char rotation
        if (!neutral && rotRad !== 0) {
          const dx = x - cx;
          const dy = y - yRotCenter;
          x = cx + dx * cosR - dy * sinR;
          y = yRotCenter + dx * sinR + dy * cosR;
        }

        // Natural stroke taper: thinner at entry/exit ends, fuller in body
        let p = 0.5;
        if (!neutral) {
          const edgeT = clamp(t, 0.02, 0.98);
          const arch = Math.pow(Math.sin(Math.PI * edgeT), 0.65);
          const dyDir = i > 0 ? sub[i].y - sub[i - 1].y : (sub[1].y - sub[0].y);
          const downBonus = dyDir > 0.01 ? 0.08 : (dyDir < -0.01 ? -0.05 : 0);
          const ripple = Math.sin(Math.PI * 2 * t + pressurePhase) * 0.05;
          p = clamp(0.32 + 0.56 * arch + downBonus + ripple, 0.16, 0.98);
        } else {
          const edgeT = clamp(t, 0.03, 0.97);
          p = 0.44 + 0.24 * Math.sin(Math.PI * edgeT);
        }

        outStroke.push({ x, y, p });
      }

      result.push(outStroke);
    }

    return result;
  }

  function getAdvance(ch, fontSize, profile, inferActive) {
    const glyph = GLYPHS[ch];
    if (!glyph) return fontSize * 0.55;

    const boxSize = fontSize * 1.15;
    let adv = (glyph.w / 100) * boxSize;

    if (inferActive && profile) {
      const scaleX = clamp(profile.scaleX || 1, 0.78, 1.30);
      const slantRad = ((profile.slantDeg || 0) * Math.PI) / 180;
      const thickPad = Math.max(0, ((profile.thicknessFactor || 1) - 1) * fontSize * 0.055);
      adv = adv * scaleX + thickPad + Math.abs(Math.tan(slantRad)) * fontSize * 0.045 + fontSize * 0.04;
    } else {
      adv += fontSize * 0.03;
    }

    return Math.max(fontSize * 0.25, adv);
  }

  function drawChar(ctx, ch, originX, baselineY, fontSize, opts) {
    if (!hasChar(ch)) return 0;

    const options = opts || {};
    const profile = options.profile || null;
    const neutral = Boolean(options.neutral);
    const seed = Number.isFinite(options.seed) ? options.seed : 0;
    const color = options.color || '#1B498A';
    const offsetY = Number.isFinite(options.offsetY) ? options.offsetY : 0;

    const strokes = generateGlyphStrokes(ch, profile, seed, { neutral });
    if (strokes.length === 0) return 0;

    const boxSize = fontSize * 1.15;
    const boxLeft = originX;
    const boxTop = baselineY - 0.78 * boxSize + offsetY;
    const thickness = neutral ? 0.85 : clamp((profile && profile.thicknessFactor) || 1, 0.58, 1.65);
    const baseWidth = Math.max(1.15, fontSize * 0.072 * thickness);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;

    for (const stroke of strokes) {
      if (!stroke || stroke.length === 0) continue;

      if (stroke.length === 1) {
        const pt = stroke[0];
        const px = boxLeft + pt.x * boxSize;
        const py = boxTop + pt.y * boxSize;
        const r = Math.max(1.1, baseWidth * (0.56 + 0.28 * (pt.p || 0.5)));
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      let prevMidX = boxLeft + stroke[0].x * boxSize;
      let prevMidY = boxTop + stroke[0].y * boxSize;

      for (let i = 1; i < stroke.length; i++) {
        const prev = stroke[i - 1];
        const curr = stroke[i];
        const cx = boxLeft + prev.x * boxSize;
        const cy = boxTop + prev.y * boxSize;
        const nx = boxLeft + curr.x * boxSize;
        const ny = boxTop + curr.y * boxSize;

        const isLast = i === stroke.length - 1;
        const midX = isLast ? nx : (cx + nx) / 2;
        const midY = isLast ? ny : (cy + ny) / 2;

        const pAvg = ((prev.p || 0.5) + (curr.p || 0.5)) / 2;
        ctx.lineWidth = Math.max(0.9, baseWidth * (0.46 + 0.78 * pAvg));
        ctx.beginPath();
        ctx.moveTo(prevMidX, prevMidY);
        ctx.quadraticCurveTo(cx, cy, midX, midY);
        ctx.stroke();

        prevMidX = midX;
        prevMidY = midY;
      }
    }

    ctx.restore();
    return getAdvance(ch, fontSize, profile, !neutral);
  }

  window.HW = window.HW || {};
  window.HW.StrokeFont = {
    GLYPHS,
    hasChar,
    getSupportedChars,
    generateGlyphStrokes,
    getAdvance,
    drawChar
  };
})();
