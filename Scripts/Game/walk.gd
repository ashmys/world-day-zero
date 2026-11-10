class_name Walk
extends RefCounted

var map_walk: Array = []
var walk_timer: float = 0.0
var walk_hostile_near: bool = false

static var _pending_tgt: Variant = null

static func stop_walk() -> void:
	if STATE.node == null:
		return
	STATE.node.walk_clear()

static func map_active() -> bool:
	if STATE.node == null:
		return false
	return STATE.node.walk_active()

static func start_walk_to(tx: int, ty: int, job: Variant = null) -> void:
	var h = STATE.hero()
	if STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return
	var hx := int(h[&"pos"][&"x"])
	var hy := int(h[&"pos"][&"y"])
	if job == null and Rng.dist(hx, hy, tx, ty) <= 1:
		Act.interact_at(tx, ty)
		return
	if job != null and Rng.dist(hx, hy, tx, ty) <= 1:
		if Act.move_player(tx - hx, ty - hy):
			Act.build_arrive(job)
		else:
			LOG.notify("No path there.")
		return
	WORLD.ensure_line(hx, hy, tx, ty)
	var pass_fn := func(wx: int, wy: int) -> bool:
		if not WORLD.walkable(wx, wy):
			return false
		if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			return false
		return true
	var path: Variant = null
	var open_tgt := WORLD.walkable(tx, ty) and WORLD.mob_at(tx, ty) == null and WORLD.npc_at(tx, ty) == null
	if open_tgt:
		path = Path.path_find(hx, hy, tx, ty, pass_fn, 16000)
	if path == null or path.is_empty():
		var near = walkable_near(tx, ty, 6)
		if near != null:
			var nx: int = int(near[&"x"])
			var ny: int = int(near[&"y"])
			if nx == hx and ny == hy:
				LOG.notify("You are already standing at the closest open tile to there.")
				return
			path = Path.path_find(hx, hy, nx, ny, pass_fn, 16000)
			if path != null and not path.is_empty():
				tx = nx
				ty = ny
	if path == null or path.is_empty():
		LOG.notify("No path there.")
		return
	var tgt := {"x": tx, "y": ty}
	if job != null:
		tgt[&"then_build"] = job
	STATE.node.walk_set(path, tgt)
	LOG.notify("Walking — any input stops you.")

static func walkable_near(wx: int, wy: int, max_r: int = 6) -> Variant:
	var h = STATE.hero()
	var hx := int(h[&"pos"][&"x"])
	var hy := int(h[&"pos"][&"y"])
	var best: Variant = null
	var best_score: int = 2147483647
	for r in range(1, max_r + 1):
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				if maxi(absi(dx), absi(dy)) != r:
					continue
				var nx := wx + dx
				var ny := wy + dy
				if not WORLD.walkable(nx, ny) or WORLD.mob_at(nx, ny) != null or WORLD.npc_at(nx, ny) != null:
					continue
				var spot_d := Rng.dist(hx, hy, nx, ny)
				var score := r * 1000 + spot_d
				if score < best_score:
					best_score = score
					best = {"x": nx, "y": ny}
	return best

static func walk_step(node) -> void:
	if not node.walk_active():
		return
	var h = STATE.hero()
	var hostile := false
	for m in WORLD.world[&"mobs"]:
		if int(m[&"hp"]) > 0 and Combat.ent_hostile(m) and Rng.dist(int(m[&"x"]), int(m[&"y"]), int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"])) <= 6:
			hostile = true
			break
	if hostile:
		LOG.notify("Hostile nearby — walk paused.")
		node.walk_pause()
		return
	var path: Array = node.walk_path_get()
	if path.is_empty():
		node.walk_clear()
		return
	var step: Array = path.pop_front()
	var moved := Act.move_player(int(step[0]) - int(h[&"pos"][&"x"]), int(step[1]) - int(h[&"pos"][&"y"]))
	if not moved:
		LOG.notify("The way is blocked — walk stopped.")
		node.walk_clear()
		return
	Turn.end_turn()
	var tgt = node.walk_target()
	if path.is_empty() and tgt != null:
		if Turn.turn_busy():
			_pending_tgt = tgt
			node.walk_clear()
			return
		_walk_arrive(node, tgt)
		return

static func _walk_arrive(node, tgt) -> void:
	var g = WORLD.ground_at(int(tgt[&"x"]), int(tgt[&"y"]))
	if g != null:
		Act.pickup_at(int(tgt[&"x"]), int(tgt[&"y"]))
	if WORLD.obj_at(int(tgt[&"x"]), int(tgt[&"y"])) != null or WORKABLE_TILES.find(WORLD.tile_at(int(tgt[&"x"]), int(tgt[&"y"]))) >= 0:
		Tilework.work_tile(int(tgt[&"x"]), int(tgt[&"y"]))
		Turn.end_turn()
	if tgt is Dictionary and tgt.has(&"then_build"):
		Act.build_arrive(tgt[&"then_build"])
	node.walk_clear()

static func arrival_pump() -> void:
	if _pending_tgt == null:
		return
	if Turn.turn_busy() or WORLD.fov_busy():
		return
	var tgt: Variant = _pending_tgt
	_pending_tgt = null
	if STATE.node != null:
		_walk_arrive(STATE.node, tgt)

const WORKABLE_TILES: String = "gshnmaRKtFKQq"

static func tap_action(wx: int, wy: int) -> void:
	if STATE.state == null or STATE.state[&"phase"] != "play" or STATE.state.get(&"dying", 0):
		return
	if Act.build_active():
		Act.build_tap(wx, wy)
		return
	if Items.throw_active():
		Items.throw_tap(wx, wy)
		return
	if Skills.tgt_active():
		Skills.tgt_tap(wx, wy)
		return
	var h = STATE.hero()
	var d := Rng.dist(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy)
	if d == 0:
		var g0 = WORLD.ground_at(wx, wy)
		if g0 != null:
			Act.pickup()
			Turn.end_turn()
			return
		if tile_interact_or_wait():
			return
		LOG.log_line("You wait a turn.")
		Turn.end_turn()
		return
	if d == 1:
		tap_adjacent(wx, wy)
		return
	tap_far(wx, wy)

static func tile_interact_or_wait() -> bool:
	if Act.tile_interactable(int(STATE.hero()[&"pos"][&"x"]), int(STATE.hero()[&"pos"][&"y"])):
		if Act.interact():
			Turn.end_turn()
			return true
	return false

static func tap_adjacent(wx: int, wy: int) -> void:
	var h = STATE.hero()
	var m = WORLD.mob_at(wx, wy)
	if m != null:
		if Combat.ent_hostile(m):
			if Path.melee_line(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy):
				Combat.swing(m)
				Turn.end_turn()
			else:
				LOG.log_line("No clear line to strike " + str(m[&"name"]) + ".")
		else:
			Needs.shoo_mob(m)
		return
	var n = WORLD.npc_at(wx, wy)
	if n != null:
		if Combat.ent_hostile(n):
			if Path.melee_line(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), wx, wy):
				Combat.swing_npc(n)
				Turn.end_turn()
			else:
				LOG.log_line("No clear line to strike " + str(n[&"name"]) + ".")
		else:
			Talk.interact_npc(n)
		return
	var w = Hero.ranged_weapon_of(h)
	if w != null:
		var hostile = WORLD.ent_any_at(wx, wy)
		if hostile != null and Combat.ent_hostile(hostile):
			Combat.player_ranged_shot(hostile)
			return
	if WORLD.door_state_closed(wx, wy) or WORLD.tile_at(wx, wy) == "D":
		Act.interact_at(wx, wy)
		Turn.end_turn()
		return
	if WORLD.obj_at(wx, wy) != null or WORKABLE_TILES.find(WORLD.tile_at(wx, wy)) >= 0:
		if Tilework.work_tile(wx, wy):
			Turn.end_turn()
			return
	if not Act.move_player(wx - int(h[&"pos"][&"x"]), wy - int(h[&"pos"][&"y"])):
		if Act.tile_interactable(wx, wy):
			Act.interact_at(wx, wy)
			Turn.end_turn()
		else:
			Act.move_player(wx - int(h[&"pos"][&"x"]), wy - int(h[&"pos"][&"y"]))
			if int(h[&"pos"][&"x"]) != wx or int(h[&"pos"][&"y"]) != wy:
				pass
			else:
				Turn.end_turn()
	return

static func tap_far(wx: int, wy: int) -> void:
	start_walk_to(wx, wy)
