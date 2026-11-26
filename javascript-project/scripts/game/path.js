var PK_NODE_POOL = [];
var PK_DIAG_COST = 1.5;

function pk_key(wx, wy) {
  return (wx + 32768) + (wy + 32768) * 65536;
}

function pk_node(x, y, g, f, h) {
  var nd = PK_NODE_POOL.pop();
  if (nd) {
    nd.x = x;
    nd.y = y;
    nd.g = g;
    nd.f = f;
    nd.h = h;
    return nd;
  }
  return { x: x, y: y, g: g, f: f, h: h };
}

function pk_pool_free(heap) {
  while (heap.length) PK_NODE_POOL.push(heap.pop());
  if (PK_NODE_POOL.length > 4096) PK_NODE_POOL.length = 4096;
}

function pk_h(wx, wy, tx, ty) {
  var dx = Math.abs(tx - wx),
    dy = Math.abs(ty - wy);
  if (dx > dy) return dx + 0.5 * dy;
  return dy + 0.5 * dx;
}

function pk_better(a, b) {
  if (a.f != b.f) return a.f < b.f;
  return a.h < b.h;
}

function pk_heap_push(heap, node) {
  heap.push(node);
  var idx = heap.length - 1;
  while (idx > 0) {
    var tmp_p = (idx - 1) >> 1;
    if (pk_better(heap[tmp_p], heap[idx])) break;
    var tmp = heap[tmp_p];
    heap[tmp_p] = heap[idx];
    heap[idx] = tmp;
    idx = tmp_p;
  }
}

function pk_heap_pop(heap) {
  var top = heap[0];
  var last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    var idx = 0;
    for (;;) {
      var tmp_l = idx * 2 + 1,
        tmp_r = tmp_l + 1,
        tmp_m = idx;
      if (tmp_l < heap.length && pk_better(heap[tmp_l], heap[tmp_m])) tmp_m = tmp_l;
      if (tmp_r < heap.length && pk_better(heap[tmp_r], heap[tmp_m])) tmp_m = tmp_r;
      if (tmp_m == idx) break;
      var tmp = heap[tmp_m];
      heap[tmp_m] = heap[idx];
      heap[idx] = tmp;
      idx = tmp_m;
    }
  }
  return top;
}

function pk_forced_straight(pass, wx, wy, dx, dy) {
  if (dy == 0) {
    if (!pass(wx, wy + 1) && pass(wx + dx, wy + 1)) return true;
    if (!pass(wx, wy - 1) && pass(wx + dx, wy - 1)) return true;
    return false;
  }
  if (!pass(wx + 1, wy) && pass(wx + 1, wy + dy)) return true;
  if (!pass(wx - 1, wy) && pass(wx - 1, wy + dy)) return true;
  return false;
}

function pk_forced_diag(pass, wx, wy, dx, dy) {
  if (!pass(wx - dx, wy) && pass(wx - dx, wy + dy)) return true;
  if (!pass(wx, wy - dy) && pass(wx + dx, wy - dy)) return true;
  return false;
}

function pk_jump(pass, wx, wy, dx, dy, tx, ty) {
  if (dx != 0 && dy != 0) {
    for (;;) {
      wx += dx;
      wy += dy;
      if (!pass(wx, wy)) return null;
      if (wx == tx && wy == ty) return [wx, wy];
      if (pk_forced_diag(pass, wx, wy, dx, dy)) return [wx, wy];
      if (pk_jump(pass, wx, wy, dx, 0, tx, ty)) return [wx, wy];
      if (pk_jump(pass, wx, wy, 0, dy, tx, ty)) return [wx, wy];
    }
  }
  for (;;) {
    wx += dx;
    wy += dy;
    if (!pass(wx, wy)) return null;
    if (wx == tx && wy == ty) return [wx, wy];
    if (pk_forced_straight(pass, wx, wy, dx, dy)) return [wx, wy];
  }
}

function pk_succ(pass, wx, wy, dx, dy, out) {
  if (dx == 0 && dy == 0) {
    for (var sy = -1; sy <= 1; sy++)
      for (var sx = -1; sx <= 1; sx++) {
        if (!sx && !sy) continue;
        if (pass(wx + sx, wy + sy)) out.push([sx, sy]);
      }
    return;
  }
  if (dx != 0 && dy != 0) {
    if (pass(wx + dx, wy + dy)) out.push([dx, dy]);
    if (pass(wx + dx, wy)) out.push([dx, 0]);
    if (pass(wx, wy + dy)) out.push([0, dy]);
    if (!pass(wx - dx, wy) && pass(wx - dx, wy + dy)) out.push([-dx, dy]);
    if (!pass(wx, wy - dy) && pass(wx + dx, wy - dy)) out.push([dx, -dy]);
    return;
  }
  if (dx != 0) {
    if (pass(wx + dx, wy)) out.push([dx, 0]);
    if (!pass(wx, wy + 1) && pass(wx + dx, wy + 1)) out.push([dx, 1]);
    if (!pass(wx, wy - 1) && pass(wx + dx, wy - 1)) out.push([dx, -1]);
    return;
  }
  if (pass(wx, wy + dy)) out.push([0, dy]);
  if (!pass(wx + 1, wy) && pass(wx + 1, wy + dy)) out.push([1, dy]);
  if (!pass(wx - 1, wy) && pass(wx - 1, wy + dy)) out.push([-1, dy]);
}

function path_find(sx, sy, tx, ty, pass, budget) {
  if (!pass || !pass(sx, sy) || !pass(tx, ty)) return null;
  if (sx == tx && sy == ty) return [];
  budget = budget || 16000;
  var list = {},
    par = {},
    dir = {},
    closed = {},
    heap = [];
  var sk = pk_key(sx, sy);
  list[sk] = 0;
  par[sk] = 0;
  dir[sk] = [0, 0];
  pk_heap_push(heap, pk_node(sx, sy, 0, pk_h(sx, sy, tx, ty), pk_h(sx, sy, tx, ty)));
  var found = false,
    used = 0;
  while (heap.length) {
    var cur = pk_heap_pop(heap);
    var ck = pk_key(cur.x, cur.y);
    if (closed[ck]) continue;
    closed[ck] = 1;
    used++;
    if (used > budget) {
          pk_pool_free(heap);
          return null;
        }
    if (cur.x == tx && cur.y == ty) {
      found = true;
      break;
    }
    var succ = [];
    pk_succ(pass, cur.x, cur.y, dir[ck][0], dir[ck][1], succ);
    for (var idx = 0; idx < succ.length; idx++) {
      var tmp_d = succ[idx];
      var jp = pk_jump(pass, cur.x, cur.y, tmp_d[0], tmp_d[1], tx, ty);
      if (!jp) continue;
      var nk = pk_key(jp[0], jp[1]);
      if (closed[nk]) continue;
      var nh = pk_h(jp[0], jp[1], tx, ty);
      var ng = cur.g + pk_h(cur.x, cur.y, jp[0], jp[1]);
      if (list[nk] != null && list[nk] <= ng) continue;
      list[nk] = ng;
      par[nk] = ck;
      dir[nk] = tmp_d;
      pk_heap_push(heap, {
        x: jp[0],
        y: jp[1],
        g: ng,
        f: ng + nh,
        h: nh,
      });
    }
  }
  if (!found) {
    pk_pool_free(heap);
    return null;
  }
  var chain = [],
    walk = pk_key(tx, ty);
  while (walk) {
    chain.unshift(walk);
    if (walk == sk) break;
    walk = par[walk];
  }
  var out = [];
  for (var tmp_c = 1; tmp_c < chain.length; tmp_c++) {
    var ak = chain[tmp_c - 1],
      bk = chain[tmp_c];
    var ax = (ak % 65536) - 32768,
      ay = Math.floor(ak / 65536) - 32768;
    var bx = (bk % 65536) - 32768,
      by = Math.floor(bk / 65536) - 32768;
    var dx = sgn(bx - ax),
      dy = sgn(by - ay);
    var px = ax,
      py = ay;
    while (px != bx || py != by) {
      px += dx;
      py += dy;
      out.push([px, py]);
    }
  }
  pk_pool_free(heap);
  return out;
}

function chase_step(fx, fy, tx, ty, pass, budget) {
  var path = path_find(fx, fy, tx, ty, pass, budget || 700);
  if (!path || !path.length) return null;
  return [path[0][0] - fx, path[0][1] - fy];
}

function path_find_cost(sx, sy, tx, ty, pass, cost, budget) {
  if (!pass || !cost) return path_find(sx, sy, tx, ty, pass, budget);
  if (!pass(sx, sy) || !pass(tx, ty)) return null;
  if (sx == tx && sy == ty) return [];
  budget = budget || 12000;
  var list = {},
    par = {},
    closed = {},
    heap = [];
  var sk = pk_key(sx, sy);
  list[sk] = 0;
  par[sk] = 0;
  var sh = pk_h(sx, sy, tx, ty) * 0.7;
  pk_heap_push(heap, pk_node(sx, sy, 0, sh, sh));
  var found = false,
    used = 0;
  while (heap.length) {
    var cur = pk_heap_pop(heap);
    var ck = pk_key(cur.x, cur.y);
    if (closed[ck]) continue;
    closed[ck] = 1;
    used++;
    if (used > budget) return null;
    if (cur.x == tx && cur.y == ty) {
      found = true;
      break;
    }
    for (var dy = -1; dy <= 1; dy++)
      for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var nx = cur.x + dx,
          ny = cur.y + dy;
        if (!pass(nx, ny)) continue;
        var nk = pk_key(nx, ny);
        if (closed[nk]) continue;
        var step = cost(nx, ny);
        if (dx && dy) step = step * PK_DIAG_COST;
        var ng = cur.g + step;
        if (list[nk] != null && list[nk] <= ng) continue;
        list[nk] = ng;
        par[nk] = ck;
        var nh = pk_h(nx, ny, tx, ty) * 0.7;
        pk_heap_push(heap, {
          x: nx,
          y: ny,
          g: ng,
          f: ng + nh,
          h: nh,
        });
      }
  }
  if (!found) {
    pk_pool_free(heap);
    return null;
  }
  var chain = [],
    walk = pk_key(tx, ty);
  while (walk) {
    chain.unshift(walk);
    if (walk == sk) break;
    walk = par[walk];
  }
  var out = [];
  for (var tmp_c = 1; tmp_c < chain.length; tmp_c++) {
    var ak = chain[tmp_c - 1],
      bk = chain[tmp_c];
    var ax = (ak % 65536) - 32768,
      ay = Math.floor(ak / 65536) - 32768;
    var bx = (bk % 65536) - 32768,
      by = Math.floor(bk / 65536) - 32768;
    var ddx = sgn(bx - ax),
      ddy = sgn(by - ay);
    var px = ax,
      py = ay;
    while (px != bx || py != by) {
      px += ddx;
      py += ddy;
      out.push([px, py]);
    }
  }
  pk_pool_free(heap);
  return out;
}

function los_clear(ax, ay, bx, by) {
  var dx = Math.abs(bx - ax),
    dy = Math.abs(by - ay);
  var sx = sgn(bx - ax),
    sy = sgn(by - ay);
  var err = dx - dy,
    wx = ax,
    wy = ay;
  var guard = 0;
  while ((wx != bx || wy != by) && guard < 400) {
    guard++;
    var e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      wx += sx;
    }
    if (e2 < dx) {
      err += dx;
      wy += sy;
    }
    if (wx == bx && wy == by) break;
    if (opq(wx, wy)) return false;
  }
  return true;
}

function melee_line(ax, ay, bx, by) {
  if (ax == bx || ay == by) return true;
  if (!opq(ax + sgn(bx - ax), ay)) return true;
  if (!opq(ax, ay + sgn(by - ay))) return true;
  return false;
}

function attack_line(ax, ay, bx, by) {
  var dist_val = dist(ax, ay, bx, by);
  if (dist_val <= 1) return melee_line(ax, ay, bx, by);
  return los_clear(ax, ay, bx, by);
}
