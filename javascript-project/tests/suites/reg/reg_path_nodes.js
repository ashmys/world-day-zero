suite("regression", "pathfinding nodes and LOD");
sys_world("path-diag-1");
section("diagonal pathfinding");
var grid = [];
var PW = 24,
  PH = 24;
for (var i = 0; i < PW * PH; i++) grid.push(".");
var pass_open = function (wx, wy) {
  if (wx < 0 || wy < 0 || wx >= PW || wy >= PH) return false;
  return grid[wy * PW + wx] == ".";
};
var p_diag = path_find(2, 2, 9, 9, pass_open, 800);
ok(p_diag && p_diag.length == 7, "open-field diagonal path is 7 steps");
var has_diag = false;
for (var k = 1; k < p_diag.length; k++) {
  if (p_diag[k][0] != p_diag[k - 1][0] && p_diag[k][1] != p_diag[k - 1][1]) has_diag = true;
}
ok(has_diag, "path contains diagonal steps");
var grid2 = [];
for (var i2 = 0; i2 < PW * PH; i2++) grid2.push(".");
for (var wx2 = 0; wx2 < PW; wx2++) {
  if (wx2 == 12) continue;
  grid2[10 * PW + wx2] = "#";
}
var pass_gap = function (wx, wy) {
  if (wx < 0 || wy < 0 || wx >= PW || wy >= PH) return false;
  return grid2[wy * PW + wx] == ".";
};
var p_gap = path_find(5, 5, 12, 15, pass_gap, 3000);
ok(p_gap && p_gap.length >= 10, "wall with diagonal gap is pathable");
var p_gap_c = path_find_cost(5, 5, 12, 15, pass_gap, tile_cost, 3000);
ok(p_gap_c && p_gap_c.length >= 10, "weighted path also crosses the diagonal gap");
var grid3 = [];
for (var i3 = 0; i3 < PW * PH; i3++) grid3.push(".");
grid3[5 * PW + 5] = "#";
grid3[5 * PW + 6] = "#";
grid3[6 * PW + 5] = "#";
var pass_pocket = function (wx, wy) {
  if (wx < 0 || wy < 0 || wx >= PW || wy >= PH) return false;
  return grid3[wy * PW + wx] == ".";
};
var p_pocket = path_find(4, 4, 7, 7, pass_pocket, 400);
var p_pocket_c = path_find_cost(4, 4, 7, 7, pass_pocket, tile_cost, 400);
ok(!!p_pocket == !!p_pocket_c && !!p_pocket, "JPS and weighted A* agree around a wall pocket");
section("node pool reuse");
var pool_len = 0;
path_find(1, 1, 8, 8, pass_open, 800);
pool_len = PK_NODE_POOL.length;
ok(pool_len > 0 && pool_len <= 4096, "node pool retains freed nodes");
section("chunk radius culling");
var hero_c = hero();
var before_cull = Object.keys(WORLD.chunks).length;
hero_c.pos = { x: hero_c.pos.x + 30 * CS, y: hero_c.pos.y, z: 0 };
ensure_chunks(true);
fov();
var ccx = chunk_of_x(hero_c.pos.x),
  ccy = chunk_of_x(hero_c.pos.y);
var max_d = 0;
for (var ckey in WORLD.chunks) {
  var cc = WORLD.chunks[ckey];
  max_d = Math.max(max_d, Math.max(Math.abs(cc.cx - ccx), Math.abs(cc.cy - ccy)));
}
ok(max_d <= chunk_keep_radius(), "chunks culled to the keep radius (SET slider, default 7)");
section("rough LOD radius");
eq(ROUGH_RAD_SEC, rough_rad_sec(), "rough radius var tracks the SET slider");
eq(ROUGH_RAD_SEC, 8, "rough radius default is 8 sectors");
gt(ROUGH_RAD_SEC, 0, "rough radius is positive");
