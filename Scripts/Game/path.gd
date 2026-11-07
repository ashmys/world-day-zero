class_name Path
extends RefCounted

# Port of path.js — A* with octile heuristic, diagonal cost 1.5, Bresenham LOS.
# Uses binary heap + jump-free A* (JPS successor pruning ported as straight A* for clarity,
# same cost function so chase behavior matches).

const PK_DIAG_COST: float = 1.5
static func pk_h(wx: int, wy: int, tx: int, ty: int) -> float:
	var dx := absi(tx - wx)
	var dy := absi(ty - wy)
	if dx > dy:
		return float(dx) + 0.5 * float(dy)
	return float(dy) + 0.5 * float(dx)

static func _heap_push(heap: Array, node: Dictionary) -> void:
	heap.append(node)
	var idx := heap.size() - 1
	while idx > 0:
		var p := (idx - 1) >> 1
		if _better(heap[p], heap[idx]):
			break
		var tmp = heap[p]
		heap[p] = heap[idx]
		heap[idx] = tmp
		idx = p

static func _better(a: Dictionary, b: Dictionary) -> bool:
	if float(a["f"]) != float(b["f"]):
		return float(a["f"]) < float(b["f"])
	return float(a["h"]) < float(b["h"])

static func _heap_pop(heap: Array) -> Dictionary:
	var top = heap[0]
	var last = heap.pop_back()
	if heap.size() > 0:
		heap[0] = last
		var idx := 0
		while true:
			var l := idx * 2 + 1
			var r := l + 1
			var m := idx
			if l < heap.size() and _better(heap[l], heap[m]):
				m = l
			if r < heap.size() and _better(heap[r], heap[m]):
				m = r
			if m == idx:
				break
			var tmp = heap[m]
			heap[m] = heap[idx]
			heap[idx] = tmp
			idx = m
	return top

static func path_find(sx: int, sy: int, tx: int, ty: int, pass_fn: Callable, budget: int = 16000) -> Variant:
	if not pass_fn.call(sx, sy) or not pass_fn.call(tx, ty):
		return null
	if sx == tx and sy == ty:
		return []
	var list := {}
	var par := {}
	var closed := {}
	var heap := []
	var sk := WORLD.gkey(sx, sy)
	list[sk] = 0.0
	par[sk] = 0
	_heap_push(heap, {"x": sx, "y": sy, "g": 0.0, "f": pk_h(sx, sy, tx, ty), "h": pk_h(sx, sy, tx, ty)})
	var found := false
	var used := 0
	while not heap.is_empty():
		var cur: Dictionary = _heap_pop(heap)
		var ck := WORLD.gkey(int(cur["x"]), int(cur["y"]))
		if closed.has(ck):
			continue
		closed[ck] = 1
		used += 1
		if used > budget:
			return null
		if int(cur["x"]) == tx and int(cur["y"]) == ty:
			found = true
			break
		for dy in range(-1, 2):
			for dx in range(-1, 2):
				if dx == 0 and dy == 0:
					continue
				if dx != 0 and dy != 0:
					if not pass_fn.call(int(cur["x"]) + dx, int(cur["y"])) and not pass_fn.call(int(cur["x"]), int(cur["y"]) + dy):
						continue
				var nx: int = int(cur["x"]) + dx
				var ny: int = int(cur["y"]) + dy
				if not pass_fn.call(nx, ny):
					continue
				var nk := WORLD.gkey(nx, ny)
				if closed.has(nk):
					continue
				var step := pk_h(0, 0, dx, dy) * PK_DIAG_COST / PK_DIAG_COST
				if dx != 0 and dy != 0:
					step *= PK_DIAG_COST
				var ng := float(cur["g"]) + step
				if list.has(nk) and float(list[nk]) <= ng:
					continue
				list[nk] = ng
				par[nk] = ck
				var nh := pk_h(nx, ny, tx, ty)
				_heap_push(heap, {"x": nx, "y": ny, "g": ng, "f": ng + nh, "h": nh})
	if not found:
		return null
	var chain := []
	var walk: int = WORLD.gkey(tx, ty)
	while true:
		chain.push_front(walk)
		if walk == sk:
			break
		walk = par.get(walk, sk)
		if walk == 0:
			break
	var out := []
	for idx in range(1, chain.size()):
		var ak: int = chain[idx - 1]
		var bk: int = chain[idx]
		var ax: int = (ak % 65536) - 32768
		var ay: int = int(ak / 65536.0) - 32768
		var bx: int = (bk % 65536) - 32768
		var by: int = int(bk / 65536.0) - 32768
		var dx := Rng.sgn(bx - ax)
		var dy := Rng.sgn(by - ay)
		var px := ax
		var py := ay
		while px != bx or py != by:
			px += dx
			py += dy
			out.append([px, py])
	return out

static func chase_step(fx: int, fy: int, tx: int, ty: int, pass_fn: Callable, budget: int = 700) -> Variant:
	var path = path_find(fx, fy, tx, ty, pass_fn, budget)
	if path == null or path.is_empty():
		return null
	var st: Array = path[0]
	if st[0] == tx and st[1] == ty:
		return null
	return [st[0] - fx, st[1] - fy]

static func path_find_cost(sx: int, sy: int, tx: int, ty: int, pass_fn: Callable, cost_fn: Callable, budget: int = 12000) -> Variant:
	if not pass_fn.call(sx, sy) or not pass_fn.call(tx, ty):
		return null
	if sx == tx and sy == ty:
		return []
	var list := {}
	var par := {}
	var closed := {}
	var heap := []
	var sk := WORLD.gkey(sx, sy)
	list[sk] = 0.0
	par[sk] = 0
	var sh := pk_h(sx, sy, tx, ty) * 0.7
	_heap_push(heap, {"x": sx, "y": sy, "g": 0.0, "f": sh, "h": sh})
	var found := false
	var used := 0
	while not heap.is_empty():
		var cur: Dictionary = _heap_pop(heap)
		var ck := WORLD.gkey(int(cur["x"]), int(cur["y"]))
		if closed.has(ck):
			continue
		closed[ck] = 1
		used += 1
		if used > budget:
			return null
		if int(cur["x"]) == tx and int(cur["y"]) == ty:
			found = true
			break
		for dy in range(-1, 2):
			for dx in range(-1, 2):
				if dx == 0 and dy == 0:
					continue
				var nx: int = int(cur["x"]) + dx
				var ny: int = int(cur["y"]) + dy
				if not pass_fn.call(nx, ny):
					continue
				var nk := WORLD.gkey(nx, ny)
				if closed.has(nk):
					continue
				var step := float(cost_fn.call(nx, ny))
				if dx != 0 and dy != 0:
					step *= PK_DIAG_COST
				var ng := float(cur["g"]) + step
				if list.has(nk) and float(list[nk]) <= ng:
					continue
				list[nk] = ng
				par[nk] = ck
				var nh := pk_h(nx, ny, tx, ty) * 0.7
				_heap_push(heap, {"x": nx, "y": ny, "g": ng, "f": ng + nh, "h": nh})
	if not found:
		return null
	var chain := []
	var walk: int = WORLD.gkey(tx, ty)
	while true:
		chain.push_front(walk)
		if walk == sk:
			break
		walk = par.get(walk, sk)
		if walk == 0:
			break
	var out := []
	for idx in range(1, chain.size()):
		var ak: int = chain[idx - 1]
		var bk: int = chain[idx]
		var ax: int = (ak % 65536) - 32768
		var ay: int = int(ak / 65536.0) - 32768
		var bx: int = (bk % 65536) - 32768
		var by: int = int(bk / 65536.0) - 32768
		var ddx := Rng.sgn(bx - ax)
		var ddy := Rng.sgn(by - ay)
		var px := ax
		var py := ay
		while px != bx or py != by:
			px += ddx
			py += ddy
			out.append([px, py])
	return out

static func los_clear(ax: int, ay: int, bx: int, by: int) -> bool:
	var dx := absi(bx - ax)
	var dy := absi(by - ay)
	var sx := Rng.sgn(bx - ax)
	var sy := Rng.sgn(by - ay)
	var err := dx - dy
	var wx := ax
	var wy := ay
	var guard := 0
	while (wx != bx or wy != by) and guard < 400:
		guard += 1
		var e2 := 2 * err
		if e2 > -dy:
			err -= dy
			wx += sx
		if e2 < dx:
			err += dx
			wy += sy
		if wx == bx and wy == by:
			break
		if WORLD.opq(wx, wy):
			return false
	return true

static func melee_line(ax: int, ay: int, bx: int, by: int) -> bool:
	if ax == bx or ay == by:
		return true
	if not WORLD.opq(ax + Rng.sgn(bx - ax), ay):
		return true
	if not WORLD.opq(ax, ay + Rng.sgn(by - ay)):
		return true
	return false

static func attack_line(ax: int, ay: int, bx: int, by: int) -> bool:
	var d := Rng.dist(ax, ay, bx, by)
	if d <= 1:
		return melee_line(ax, ay, bx, by)
	return los_clear(ax, ay, bx, by)
