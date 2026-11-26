var seed_n = 1,
  seed_text = "start";

function hash(text) {
  var tmp_h = 2166136261 >>> 0;
  for (var idx = 0; idx < text.length; idx++) {
    tmp_h ^= text.charCodeAt(idx);
    tmp_h = Math.imul(tmp_h, 16777619);
  }
  return tmp_h >>> 0;
}

function set_seed(tmp_t) {
  seed_text = String(tmp_t);
  seed_n = hash(seed_text) || 1;
}

function rnd() {
  seed_n |= 0;
  seed_n = (seed_n + 1831565813) | 0;
  var tmp_t = Math.imul(seed_n ^ (seed_n >>> 15), 1 | seed_n);
  tmp_t = (tmp_t + Math.imul(tmp_t ^ (tmp_t >>> 7), 61 | tmp_t)) ^ tmp_t;
  return ((tmp_t ^ (tmp_t >>> 14)) >>> 0) / 4294967296;
}

function pick(tmp_a) {
  return tmp_a[Math.floor(rnd() * tmp_a.length)];
}

function roll(tmp_a, tmp_b) {
  return tmp_a + Math.floor(rnd() * (tmp_b - tmp_a + 1));
}

function chance(tmp_p) {
  return rnd() < tmp_p;
}

function shuffle(tmp_a) {
  for (var idx = tmp_a.length - 1; idx > 0; idx--) {
    var roll_val = Math.floor(rnd() * (idx + 1));
    var tmp_t = tmp_a[idx];
    tmp_a[idx] = tmp_a[roll_val];
    tmp_a[roll_val] = tmp_t;
  }
  return tmp_a;
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function cap(val, tmp_a) {
  if (val > tmp_a) return tmp_a;
  return val;
}

function rand_seed_text() {
  var words = [
    "jade",
    "ash",
    "iron",
    "mist",
    "ember",
    "dusk",
    "veil",
    "bone",
    "fern",
    "storm",
    "silk",
    "glass",
  ];
  var seed_word = words[Math.floor(Math.random() * words.length)];
  var seed_num = 100 + Math.floor(Math.random() * 900);
  if (typeof performance == "object" && performance.now) seed_num = (seed_num + Math.floor(performance.now() % 899)) % 900;
  return seed_word + "-" + (100 + seed_num);
}
