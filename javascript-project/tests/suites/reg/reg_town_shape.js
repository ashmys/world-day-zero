suite("regression", "town shape and interiors");
sys_world("town-fix-1");
section("town roads width");
var road_town = null;
for (var tsy = -2; tsy <= 2 && !road_town; tsy++)
  for (var tsx = -2; tsx <= 2 && !road_town; tsx++) if (has_town(tsx, tsy)) road_town = { sx: tsx, sy: tsy };
ok(road_town, "road test town found");
var rsh = town_shape(road_town.sx, road_town.sy);
var rpos = town_pos(road_town.sx, road_town.sy);
var road_ok = true;
rsh.road_lines.forEach((line) => {
  if (!line.cells.length) return;
  var mid = line.cells[Math.floor(line.cells.length / 2)];
  var wide_n = 0;
  for (var off = -1; off <= 1; off++) {
    var px = mid.x + (line.dir[0] ? 0 : off);
    var py = mid.y + (line.dir[1] ? 0 : off);
    if (rsh.roads[px + "," + py]) wide_n++;
  }
  if (wide_n < 3) road_ok = false;
});
ok(road_ok, "in-town roads are 3 tiles wide");
var stamp_wide = true;
var stamp_r = Math.ceil(rsh.r_max) + 2;
for (var sy3 = -stamp_r; sy3 <= stamp_r; sy3++)
  for (var sx3 = -stamp_r; sx3 <= stamp_r; sx3++) {
    if (!rsh.roads[sx3 + "," + sy3]) continue;
    var near_bld = false;
    for (var by2 = -1; by2 <= 1 && !near_bld; by2++)
      for (var bx2 = -1; bx2 <= 1 && !near_bld; bx2++) {
        if (town_spot_hit(rsh.spots, rpos.x, rpos.y, sx3 + bx2, sy3 + by2)) near_bld = true;
      }
    if (near_bld) continue;
    var perp_n = 0;
    for (var oy = -1; oy <= 1; oy++)
      for (var ox = -1; ox <= 1; ox++) {
        if (rsh.roads[(sx3 + ox) + "," + (sy3 + oy)]) perp_n++;
      }
    if (perp_n < 3) stamp_wide = false;
  }
ok(stamp_wide, "open-area road cells keep a 3-wide road band");
section("building interiors");
var spots3 = town_building_spots(road_town.sx, road_town.sy, rpos.x, rpos.y);
var interior_ok = true;
spots3.forEach((sl) => {
  if (sl.kind == "stall") return;
  if (sl.kind == "magic_tower") return;
  var iw = 2 * sl.hw - 1;
  var ih = 2 * sl.hh - 1;
  if (iw < 3 || ih < 3) interior_ok = false;
});
ok(interior_ok, "all buildings have >= 3x3 interior");
ok(spots3.length >= 5, "town planned spots");
section("procedural town shape and size");
var radii = town_radii(road_town.sx, road_town.sy);
eq(radii.length, 8, "eight octant radii");
var smooth_ok = true;
for (var ri = 0; ri < 8; ri++) {
  var nxt = radii[(ri + 1) % 8];
  if (Math.abs(radii[ri] - nxt) / Math.max(radii[ri], nxt) > 0.4) smooth_ok = false;
}
ok(smooth_ok, "adjacent octant radii are noise-smooth");
var size_a = town_size_mul(1, 0);
var size_b = town_size_mul(2, 0);
ok(size_a > 0.7 && size_a < 1.4 && size_b > 0.7 && size_b < 1.4, "town size noise in range");
var grand2 = null;
for (var gy2 = -9; gy2 <= 9 && !grand2; gy2++)
  for (var gx2 = -9; gx2 <= 9 && !grand2; gx2++) {
    if (has_town(gx2, gy2) && town_tier(gx2, gy2) == 3) grand2 = { sx: gx2, sy: gy2 };
  }
if (grand2) {
  var gsh2 = town_shape(grand2.sx, grand2.sy);
  ok(gsh2.r_max > 22, "grand city stays huge");
}
section("shape expansion when tight");
var exp_ok = true;
for (var ey = -3; ey <= 3; ey++)
  for (var ex2 = -3; ex2 <= 3; ex2++) {
    if (!has_town(ex2, ey)) continue;
    var esh = town_shape(ex2, ey);
    if (!esh.spots || esh.spots.length < 4) exp_ok = false;
  }
ok(exp_ok, "every near town has enough planned spots");
section("castle keep interior");
var keep_ok = true;
spots3.forEach((sl) => {
  if (sl.kind != "castle") return;
  var iw = sl.hw - 2;
  var ih = sl.hh - 2;
  if (2 * iw - 1 < 3 || 2 * ih - 1 < 3) keep_ok = false;
});
ok(keep_ok, "castle inner keep >= 3x3");
section("organic village shape");
var organic_ok = true;
var organic_spread = 0;
var organic_towns = 0;
for (var vy2 = -3; vy2 <= 3 && organic_ok; vy2++)
  for (var vx3 = -3; vx3 <= 3 && organic_ok; vx3++) {
    if (!has_town(vx3, vy2)) continue;
    organic_towns++;
    var vsh = town_shape(vx3, vy2);
    var fields = 0;
    var spread = 0;
    for (var dy5 = -24; dy5 <= 24; dy5++)
      for (var dx5 = -24; dx5 <= 24; dx5++) {
        var in_new = vsh.inside(dx5, dy5);
        var in_blob = Math.sqrt(dx5 * dx5 + dy5 * dy5) <= town_radius_at(vsh.rads, dx5, dy5);
        if (in_blob && !in_new) fields++;
        if (in_new && !in_blob) spread++;
      }
    if (spread >= 1) organic_spread++;
    if (fields < 10) organic_ok = false;
  }
ok(organic_ok, "town shapes carve fields and gaps into their base blob");
ok(organic_spread >= 1, "at least one town shape spreads soft edges beyond the base blob (" + organic_spread + "/" + organic_towns + " towns)");
