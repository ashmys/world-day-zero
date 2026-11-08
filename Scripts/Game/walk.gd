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
	if job == null and Rng.dist(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), tx, ty) <= 1:
		Act.interact_at(tx, ty)
		return
	if job != null and Rng.dist(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), tx, ty) <= 1:
		if Act.move_player(tx - int(h[&"pos"][&"x"]), ty - int(h[&"pos"][&"y"])):
			Act.build_arrive(job)
		else:
			LOG.notify("No path there.")
		return
	var pass_fn := func(wx: int, wy: int) -> bool:
		if not WORLD.walkable(wx, wy):
			return false
		if WORLD.mob_at(wx, wy) != null or WORLD.npc_at(wx, wy) != null:
			return false
		return true
	var target_clear := WORLD.walkable(tx, ty) and WORLD.mob_at(tx, ty) == null and WORLD.npc_at(tx, ty) == null
	var path = Path.path_find(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), tx, ty, pass_fn, 16000)
	if path == null or path.is_empty():
		if not target_clear:
			var near = walkable_near(tx, ty)
			if near != null:
				path = Path.path_find(int(h[&"pos"][&"x"]), int(h[&"pos"][&"y"]), int(near[&"x"]), int(near[&"y"]), pass_fn, 16000)
		if path == null or path.is_empty():
			LOG.notify("No path there.")
			return
	var tgt := {"x": tx, "y": ty}
	if job != null:
		tgt[&"then_build"] = job
	STATE.node.walk_set(path, tgt)
	LOG.notify("Walking — any input stops you.")

static func walkable_near(wx: int, wy: int) -> Variant:
	for r in range(1, 7):
		for dy in range(-r, r + 1):
			for dx in range(-r, r + 1):
				if max(abs(dx), abs(dy)) != r:
					continue
				var nx := wx + dx
				var ny := wy + dy
				if WORLD.walkable(nx, ny) and WORLD.mob_at(nx, ny) == null and WORLD.npc_at(nx, ny) == null and Path.los_clear(wx, wy, nx, ny):
					return {"x": nx, "y": ny}
	return null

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
	var m = WORLD.mob_at(wx, wy)
	var n = WORLD.npc_at(wx, wy)
	var g = WORLD.ground_at(wx, wy)
	var has_target := m != null or n != null or g != null or WORLD.obj_at(wx, wy) != null or WORKABLE_TILES.find(WORLD.tile_at(wx, wy)) >= 0
	if not has_target and not WORLD.walkable(wx, wy):
		LOG.notify("You cannot walk there.")
		return
	start_walk_to(wx, wy)
