class_name Vfs
extends RefCounted

static func split(path: String) -> Dictionary:
	var idx := path.rfind("/")
	if idx < 0:
		return {"dir": "", "name": path}
	return {"dir": path.substr(0, idx), "name": path.substr(idx + 1)}

static func list(dir: String) -> Array:
	var out: Array = []
	var da := DirAccess.open(dir)
	if da == null:
		return out
	da.list_dir_begin()
	var fname := da.get_next()
	while fname != "":
		if da.current_is_dir():
			out.append(fname + "/")
		else:
			out.append(fname)
		fname = da.get_next()
	da.list_dir_end()
	out.sort()
	return out

static func read_text(path: String) -> String:
	if not FileAccess.file_exists(path):
		return ""
	return FileAccess.get_file_as_string(path)

static func write_text(path: String, text: String) -> bool:
	var parent: String = split(path)["dir"]
	if parent != "":
		DirAccess.make_dir_recursive_absolute(parent)
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(text)
	f.close()
	return true

static func read_json(path: String) -> Variant:
	var txt := read_text(path)
	if txt.is_empty():
		return null
	var parsed: Variant = JSON.parse_string(txt)
	return parsed

static func write_json(path: String, data: Variant) -> bool:
	return write_text(path, JSON.stringify(data))

static func del(path: String) -> void:
	if FileAccess.file_exists(path):
		DirAccess.remove_absolute(path)
		return
	if DirAccess.dir_exists_absolute(path):
		DirAccess.remove_absolute(path)

static func status() -> Dictionary:
	return {"mode": "native", "label": "user://", "supported": true}
