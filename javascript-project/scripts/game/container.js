function container_label_at(wx, wy) {
  var ch = tile_at(wx, wy);
  if (ch == "c") return "Campfire";
  var tmp_o = obj_at(wx, wy);
  if (tmp_o && tmp_o.k == "chest") return "Chest";
  var tmp_g = ground_at(wx, wy);
  if (tmp_g && tmp_g.kind == "chest") return "Chest";
  return "Ground";
}

function container_ground_piles(wx, wy) {
  return WORLD.ground.filter((tmp_g) => tmp_g.x == wx && tmp_g.y == wy);
}

function container_chest_items(wx, wy) {
  var tmp_o = obj_at(wx, wy);
  if (!tmp_o || tmp_o.k != "chest") return null;
  return chest_store(wx, wy);
}

function container_take_ground(wx, wy, pile) {
  var hero_ent = hero();
  if (!pile) return false;
  if (pile.kind == "gold") return take_ground(pile, 2) > 0;
  if (pile.kind == "chest") {
    if (!add_item(pile.it)) return false;
    if (pile.goal) goal_done();
    WORLD.ground = WORLD.ground.filter((tmp_g) => tmp_g !== pile);
    ach_count();
    log("Taken from the ground: " + itx(pile.it.name) + ".", "good");
    AUD.play("pickup");
    return true;
  }
  return take_ground(pile, 2) > 0;
}

function container_take_chest(wx, wy, it) {
  var store = container_chest_items(wx, wy);
  if (!store) return false;
  var idx = store.indexOf(it);
  if (idx < 0) return false;
  var hero_ent = hero();
  if (!add_item(it)) {
    log("Too heavy to carry that out of the chest.", "warn");
    return false;
  }
  store.splice(idx, 1);
  log("Taken from the chest: " + itx(it.name) + ".", "good");
  AUD.play("pickup");
  return true;
}

function container_put_ground(wx, wy, bag_idx, n) {
  var hero_ent = hero();
  var it = hero_ent.bag[bag_idx];
  if (!it) return false;
  var stack = it.n || 1;
  var take = clamp(Math.round(n || stack), 1, stack);
  var dropped = it;
  if (take < stack) {
    dropped = clone(it);
    dropped.n = take;
    it.n = stack - take;
    stack_kg(it);
  } else hero_ent.bag.splice(bag_idx, 1);
  WORLD.ground.push({ kind: "item", x: wx, y: wy, it: dropped });
  ground_cache_bump(wx, wy);
  log("Put down: " + itx(dropped.name) + (take > 1 ? " x" + take : "") + ".", "sys");
  return true;
}

function container_put_chest(wx, wy, bag_idx) {
  var store = container_chest_items(wx, wy);
  if (!store) return false;
  var hero_ent = hero();
  var it = hero_ent.bag[bag_idx];
  if (!it) return false;
  store.push(it);
  hero_ent.bag.splice(bag_idx, 1);
  log("Stored in the chest: " + itx(it.name) + ".", "sys");
  AUD.play("place");
  return true;
}

function cook_bag_item(bag_idx) {
  var hero_ent = hero();
  var it = hero_ent.bag[bag_idx];
  if (!it || !it.raw) return false;
  if (!cook_spot_near(hero_ent.pos.x, hero_ent.pos.y)) {
    log("Nothing to cook over — stand next to a campfire, camp, town or floor tile.", "warn");
    refresh();
    return false;
  }
  var count = it.cook_n || 1;
  var made = [];
  for (var idx = 0; idx < count; idx++) made.push(gen_cooked_meat());
  bag_take_one(hero_ent, it);
  made.forEach((ck) => {
    bag_add(hero_ent, ck);
  });
  log(
    "You cook the " + itx(it.name) + " over the coals. Got " + numx(count) + " " + itx("cooked meat") + ".",
    "good",
  );
  AUD.play("heal");
  end_turn();
  refresh();
  return true;
}

function cook_spot_near(wx, wy) {
  var here = cook_spot_here();
  if (here) return true;
  if (typeof wx != "number") return false;
  var hero_ent = hero();
  if (dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y) > 1) return false;
  for (var dy = -1; dy <= 1; dy++)
    for (var dx = -1; dx <= 1; dx++) {
      if (tile_at(wx + dx, wy + dy) == "c") return true;
    }
  return false;
}
