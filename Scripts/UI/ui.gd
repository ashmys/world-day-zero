class_name UiStore
extends CanvasLayer

var root: Control
var top_bar_panel: PanelContainer
var top_bar_box: VBoxContainer
var top_row: HBoxContainer
var xp_row: HBoxContainer
var hud_box: Control
var bars: Dictionary = {}
var bar_labels: Dictionary = {}
var info_line: Label
var gold_line: Label
var clock_line: Label
var clock_icon: TextureRect
var depth_line: Label
var depth_box: HBoxContainer
var danger_line: Label
var coord_line: Label
var coord_box: HBoxContainer
var log_panel: PanelContainer
var log_label: RichTextLabel
var act_bar_panel: PanelContainer
var act_bar: HBoxContainer
var zoom_box: VBoxContainer
var sheet_mask: ColorRect
var sheet: PanelContainer
var sheet_tabs_row: HBoxContainer
var sheet_body: ScrollContainer
var current_tab: String = ""
var last_sheet_sig: int = -1
var modal_stack: Array = []
var toasts_box: VBoxContainer
var toast_list: Array = []
var xp_bar: ProgressBar
var xp_label: Label
var icon_cache: Dictionary = {}

const PANEL_TABS: Array = [["hero", "Stats"], ["equip", "Equipment"], ["skills", "Skills"], ["quests", "Quests"], ["folks", "Folks"], ["others", "Info"]]

const C_BG := Color(0.067, 0.071, 0.078)
const C_CARD := Color(0.122, 0.125, 0.137)
const C_CARD2 := Color(0.169, 0.173, 0.188)
const C_INK := Color(0.902, 0.894, 0.875)
const C_MUT := Color(0.545, 0.576, 0.639)
const C_LINE := Color(0.282, 0.286, 0.302)
const C_LINE2 := Color(0.2, 0.204, 0.22)
const C_ACC := Color(0.247, 0.435, 0.71)
const C_BLUE := Color(0.357, 0.549, 1.0)
const C_GOOD := Color(0.298, 0.753, 0.478)
const C_BAD := Color(0.878, 0.337, 0.337)
const C_WARN := Color(0.875, 0.651, 0.247)
const C_GOLD := Color(0.847, 0.706, 0.353)
const C_PURPLE := Color(0.604, 0.42, 0.847)
const C_BAR := Color(0.102, 0.106, 0.118, 0.88)
const C_BAR2 := Color(0.125, 0.129, 0.145, 0.84)

const C_HP_FILL := Color(0.18, 0.49, 0.31)
const C_MP_FILL := Color(0.227, 0.373, 0.769)
const C_ST_FILL := Color(0.659, 0.455, 0.122)
const C_HU_FILL := Color(0.659, 0.435, 0.18)
const C_WP_FILL := Color(0.478, 0.373, 0.722)
const C_XP_FILL := Color(0.416, 0.278, 0.659)

const C_BAR_BG := Color(0.169, 0.173, 0.188)
const C_BAR_BORDER := Color(0.2, 0.204, 0.22)

var mono_font: Font
var mono_font_bold: Font

func _ready() -> void:
	layer = 20
	mono_font = load("res://Assets/fonts/JetBrainsMono-Regular.ttf")
	mono_font_bold = load("res://Assets/fonts/JetBrainsMono-Bold.ttf")
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	_build_hud()
	_build_log()
	_build_act_bar()
	_build_zoomer()
	_build_sheet()
	STATE.state_changed.connect(refresh)
	LOG.toast_added.connect(_on_toast)
	LOG.line_added.connect(func(_t, _c): _refresh_log())
	_refresh_log()
	refresh()

func _panel_style(bg: Color = C_CARD, border: Color = C_LINE, bw: int = 1) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(bw)
	sb.set_corner_radius_all(0)
	sb.set_content_margin_all(0)
	return sb

func _bar_panel_style(bg: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = C_LINE
	sb.border_width_bottom = 1
	sb.set_corner_radius_all(0)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 5
	sb.content_margin_bottom = 5
	return sb

func _btn_style_normal() -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.031, 0.039, 0.055, 0.55)
	sb.border_color = C_LINE2
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(0)
	sb.content_margin_left = 12
	sb.content_margin_right = 12
	sb.content_margin_top = 5
	sb.content_margin_bottom = 5
	return sb

func _btn_style_hover() -> StyleBoxFlat:
	var sb := _btn_style_normal()
	sb.border_color = C_ACC
	return sb

func _btn_style_pressed() -> StyleBoxFlat:
	var sb := _btn_style_normal()
	sb.border_color = C_ACC
	sb.bg_color = Color(0.031, 0.039, 0.055, 0.7)
	return sb

func _btn_style_disabled() -> StyleBoxFlat:
	var sb := _btn_style_normal()
	sb.bg_color = Color(0.031, 0.039, 0.055, 0.3)
	return sb

func _btn(label: String, cb: Callable, tip: String = "") -> Button:
	var b := Button.new()
	b.text = label
	b.tooltip_text = tip
	b.focus_mode = Control.FOCUS_NONE
	b.pressed.connect(cb)
	b.add_theme_font_override("font", mono_font)
	b.add_theme_font_size_override("font_size", 13)
	b.add_theme_color_override("font_color", C_INK)
	b.add_theme_color_override("font_hover_color", C_INK)
	b.add_theme_color_override("font_pressed_color", C_INK)
	b.add_theme_color_override("font_disabled_color", Color(C_INK, 0.45))
	b.add_theme_stylebox_override("normal", _btn_style_normal())
	b.add_theme_stylebox_override("hover", _btn_style_hover())
	b.add_theme_stylebox_override("pressed", _btn_style_pressed())
	b.add_theme_stylebox_override("disabled", _btn_style_disabled())
	return b

func _pri_btn(label: String, cb: Callable) -> Button:
	var b := _btn(label, cb)
	var ns := _btn_style_normal()
	ns.bg_color = Color(C_ACC.r, C_ACC.g, C_ACC.b, 0.16)
	ns.border_color = C_ACC
	b.add_theme_stylebox_override("normal", ns)
	b.add_theme_color_override("font_color", C_ACC)
	b.add_theme_color_override("font_hover_color", C_ACC)
	b.add_theme_font_override("font", mono_font_bold)
	var hs := _btn_style_hover()
	hs.bg_color = Color(C_ACC.r, C_ACC.g, C_ACC.b, 0.22)
	b.add_theme_stylebox_override("hover", hs)
	return b

func _danger_btn(label: String, cb: Callable) -> Button:
	var b := _btn(label, cb)
	var ns := _btn_style_normal()
	ns.bg_color = Color(0, 0, 0, 0)
	ns.border_color = C_BAD
	b.add_theme_stylebox_override("normal", ns)
	b.add_theme_color_override("font_color", C_BAD)
	b.add_theme_color_override("font_hover_color", C_BAD)
	return b

func _icon_tex(icon: String) -> Texture2D:
	if icon_cache.has(icon):
		return icon_cache[icon]
	var tex: Texture2D = null
	for bucket: String in ["ui", "items", "entity", "object", "tiles"]:
		var p := "res://Assets/icons/" + bucket + "/" + icon + ".svg"
		if ResourceLoader.exists(p):
			tex = load(p)
			break
	icon_cache[icon] = tex
	return tex

func _icon_rect(icon: String, px: int, tint: Color = C_INK) -> TextureRect:
	var tr := TextureRect.new()
	tr.texture = _icon_tex(icon)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	tr.custom_minimum_size = Vector2(px, px)
	tr.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	tr.modulate = tint
	tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return tr

func _add_corner_accents(ctrl: Control) -> void:
	var overlay := Control.new()
	overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ctrl.add_child(overlay)
	var col := Color(C_ACC.r, C_ACC.g, C_ACC.b, 0.85)
	var tl_h := ColorRect.new()
	tl_h.color = col
	tl_h.set_anchors_preset(Control.PRESET_TOP_LEFT)
	tl_h.offset_right = 9
	tl_h.offset_bottom = 2
	tl_h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.add_child(tl_h)
	var tl_v := ColorRect.new()
	tl_v.color = col
	tl_v.set_anchors_preset(Control.PRESET_TOP_LEFT)
	tl_v.offset_right = 2
	tl_v.offset_bottom = 9
	tl_v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.add_child(tl_v)
	var br_h := ColorRect.new()
	br_h.color = col
	br_h.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	br_h.offset_left = -9
	br_h.offset_top = -2
	br_h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.add_child(br_h)
	var br_v := ColorRect.new()
	br_v.color = col
	br_v.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	br_v.offset_left = -2
	br_v.offset_top = -9
	br_v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.add_child(br_v)

func _label(txt: String, size: int = 13, col: Color = C_INK) -> Label:
	var l := Label.new()
	l.text = txt
	l.add_theme_font_override("font", mono_font)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	return l

func _make_bar(label: String, fill_col: Color) -> ProgressBar:
	var wrap := Control.new()
	wrap.custom_minimum_size = Vector2(104, 13)
	wrap.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var bar := ProgressBar.new()
	bar.set_anchors_preset(Control.PRESET_FULL_RECT)
	bar.min_value = 0
	bar.max_value = 100
	bar.value = 100
	bar.show_percentage = false
	var fill := StyleBoxFlat.new()
	fill.bg_color = fill_col
	fill.set_corner_radius_all(0)
	var bg := StyleBoxFlat.new()
	bg.bg_color = C_BAR_BG
	bg.border_color = C_BAR_BORDER
	bg.set_border_width_all(1)
	bg.set_corner_radius_all(0)
	bar.add_theme_stylebox_override("fill", fill)
	bar.add_theme_stylebox_override("background", bg)
	wrap.add_child(bar)
	bars[label] = bar
	var val_label := _label(label, 9, Color.WHITE)
	val_label.add_theme_font_override("font", mono_font_bold)
	val_label.set_anchors_preset(Control.PRESET_FULL_RECT)
	val_label.offset_left = 5
	val_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	val_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	wrap.add_child(val_label)
	bar_labels[label] = val_label
	top_row.add_child(wrap)
	return bar

func _build_hud() -> void:
	var hud_stack := VBoxContainer.new()
	hud_stack.name = "HudStack"
	hud_stack.set_anchors_preset(Control.PRESET_TOP_WIDE)
	hud_stack.add_theme_constant_override("separation", 0)
	hud_stack.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(hud_stack)
	top_bar_panel = PanelContainer.new()
	top_bar_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var tb_style := _bar_panel_style(C_BAR)
	tb_style.content_margin_right = 0
	tb_style.content_margin_top = 0
	tb_style.content_margin_bottom = 0
	top_bar_panel.add_theme_stylebox_override("panel", tb_style)
	hud_stack.add_child(top_bar_panel)
	var tb_outer := HBoxContainer.new()
	tb_outer.add_theme_constant_override("separation", 8)
	top_bar_panel.add_child(tb_outer)
	var tb_margin := MarginContainer.new()
	tb_margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tb_margin.add_theme_constant_override("margin_top", 5)
	tb_margin.add_theme_constant_override("margin_bottom", 5)
	tb_outer.add_child(tb_margin)
	top_bar_box = VBoxContainer.new()
	top_bar_box.add_theme_constant_override("separation", 3)
	tb_margin.add_child(top_bar_box)
	top_row = HBoxContainer.new()
	top_row.add_theme_constant_override("separation", 8)
	top_row.alignment = BoxContainer.ALIGNMENT_BEGIN
	top_bar_box.add_child(top_row)
	var id_box := HBoxContainer.new()
	id_box.add_theme_constant_override("separation", 5)
	id_box.add_child(_icon_rect("comp", 15, C_INK))
	info_line = _label("", 12, C_INK)
	info_line.add_theme_font_override("font", mono_font_bold)
	id_box.add_child(info_line)
	top_row.add_child(id_box)
	_make_bar("HP", C_HP_FILL)
	_make_bar("MP", C_MP_FILL)
	_make_bar("ST", C_ST_FILL)
	_make_bar("HU", C_HU_FILL)
	_make_bar("TH", C_WP_FILL)
	_make_bar("WT", C_WP_FILL)
	var gold_box := HBoxContainer.new()
	gold_box.add_theme_constant_override("separation", 4)
	gold_box.add_child(_icon_rect("gold", 14, C_GOLD))
	gold_line = _label("", 12, C_GOLD)
	gold_line.add_theme_font_override("font", mono_font_bold)
	gold_box.add_child(gold_line)
	top_row.add_child(gold_box)
	var clock_box := HBoxContainer.new()
	clock_box.add_theme_constant_override("separation", 4)
	clock_icon = _icon_rect("sun", 14, C_MUT)
	clock_box.add_child(clock_icon)
	clock_line = _label("", 12, C_INK)
	clock_line.add_theme_font_override("font", mono_font_bold)
	clock_box.add_child(clock_line)
	top_row.add_child(clock_box)
	var danger_box := HBoxContainer.new()
	danger_box.add_theme_constant_override("separation", 4)
	danger_box.add_child(_icon_rect("danger", 14, C_MUT))
	danger_line = _label("", 12, C_INK)
	danger_line.add_theme_font_override("font", mono_font_bold)
	danger_box.add_child(danger_line)
	top_row.add_child(danger_box)
	depth_box = HBoxContainer.new()
	depth_box.add_theme_constant_override("separation", 4)
	depth_box.add_child(_icon_rect("cavedown", 14, C_MUT))
	depth_line = _label("", 12, C_INK)
	depth_line.add_theme_font_override("font", mono_font_bold)
	depth_box.add_child(depth_line)
	top_row.add_child(depth_box)
	coord_box = HBoxContainer.new()
	coord_box.add_theme_constant_override("separation", 4)
	coord_box.add_child(_icon_rect("compass", 13, C_MUT))
	coord_line = _label("", 12, C_INK)
	coord_line.add_theme_font_override("font", mono_font_bold)
	coord_box.add_child(coord_line)
	top_row.add_child(coord_box)
	var sp := Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_row.add_child(sp)
	xp_row = HBoxContainer.new()
	xp_row.add_theme_constant_override("separation", 8)
	top_bar_box.add_child(xp_row)
	var xp_wrap := Control.new()
	xp_wrap.custom_minimum_size = Vector2(0, 13)
	xp_wrap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	xp_wrap.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	xp_bar = ProgressBar.new()
	xp_bar.set_anchors_preset(Control.PRESET_FULL_RECT)
	xp_bar.min_value = 0
	xp_bar.max_value = 100
	xp_bar.value = 0
	xp_bar.show_percentage = false
	var xp_fill := StyleBoxFlat.new()
	xp_fill.bg_color = C_XP_FILL
	xp_fill.set_corner_radius_all(0)
	var xp_bg := StyleBoxFlat.new()
	xp_bg.bg_color = C_BAR_BG
	xp_bg.border_color = C_BAR_BORDER
	xp_bg.set_border_width_all(1)
	xp_bg.set_corner_radius_all(0)
	xp_bar.add_theme_stylebox_override("fill", xp_fill)
	xp_bar.add_theme_stylebox_override("background", xp_bg)
	xp_wrap.add_child(xp_bar)
	xp_label = _label("XP", 9, Color.WHITE)
	xp_label.add_theme_font_override("font", mono_font_bold)
	xp_label.set_anchors_preset(Control.PRESET_FULL_RECT)
	xp_label.offset_left = 5
	xp_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	xp_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	xp_wrap.add_child(xp_label)
	xp_row.add_child(xp_wrap)
	var menu_btn := Button.new()
	menu_btn.focus_mode = Control.FOCUS_NONE
	menu_btn.pressed.connect(func(): show_pause())
	menu_btn.custom_minimum_size = Vector2(44, 34)
	menu_btn.size_flags_vertical = Control.SIZE_FILL
	menu_btn.add_theme_stylebox_override("normal", _menu_btn_style())
	menu_btn.add_theme_stylebox_override("hover", _menu_btn_style())
	menu_btn.add_theme_stylebox_override("pressed", _menu_btn_style())
	var menu_ico := _icon_rect("menu", 16, C_INK)
	menu_ico.set_anchors_preset(Control.PRESET_CENTER)
	menu_ico.offset_left = -8
	menu_ico.offset_top = -8
	menu_ico.offset_right = 8
	menu_ico.offset_bottom = 8
	menu_btn.add_child(menu_ico)
	tb_outer.add_child(menu_btn)
	toasts_box = VBoxContainer.new()
	toasts_box.set_anchors_preset(Control.PRESET_CENTER_TOP)
	toasts_box.offset_top = 14
	toasts_box.offset_left = -220
	toasts_box.offset_right = 220
	toasts_box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	toasts_box.alignment = BoxContainer.ALIGNMENT_CENTER
	toasts_box.add_theme_constant_override("separation", 6)
	toasts_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(toasts_box)

func _menu_btn_style() -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = C_CARD
	sb.border_color = C_LINE2
	sb.border_width_left = 1
	sb.set_corner_radius_all(0)
	sb.content_margin_left = 0
	sb.content_margin_right = 0
	sb.content_margin_top = 0
	sb.content_margin_bottom = 0
	return sb

func _build_log() -> void:
	var hud_stack: VBoxContainer = root.get_node("HudStack")
	log_panel = PanelContainer.new()
	log_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	log_panel.custom_minimum_size = Vector2(0, 84)
	var log_style := StyleBoxFlat.new()
	log_style.bg_color = C_BAR2
	log_style.border_color = C_LINE
	log_style.border_width_bottom = 1
	log_style.set_corner_radius_all(0)
	log_style.content_margin_left = 12
	log_style.content_margin_right = 46
	log_style.content_margin_top = 5
	log_style.content_margin_bottom = 5
	log_panel.add_theme_stylebox_override("panel", log_style)
	log_label = RichTextLabel.new()
	log_label.bbcode_enabled = true
	log_label.scroll_following = true
	log_label.add_theme_font_override("normal_font", mono_font)
	log_label.add_theme_font_size_override("normal_font_size", 11)
	log_label.add_theme_color_override("default_color", C_INK)
	log_panel.add_child(log_label)
	hud_stack.add_child(log_panel)

func _build_act_bar() -> void:
	act_bar_panel = PanelContainer.new()
	act_bar_panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	act_bar_panel.offset_top = -54
	var ab_style := StyleBoxFlat.new()
	ab_style.bg_color = C_BAR
	ab_style.border_color = C_LINE
	ab_style.border_width_top = 1
	ab_style.set_corner_radius_all(0)
	ab_style.content_margin_left = 10
	ab_style.content_margin_right = 10
	ab_style.content_margin_top = 7
	ab_style.content_margin_bottom = 7
	act_bar_panel.add_theme_stylebox_override("panel", ab_style)
	act_bar = HBoxContainer.new()
	act_bar.add_theme_constant_override("separation", 6)
	act_bar_panel.add_child(act_bar)
	root.add_child(act_bar_panel)
	_rebuild_act_bar()

func _rebuild_act_bar() -> void:
	for c in act_bar.get_children():
		c.queue_free()
	var hero: Variant = STATE.hero()
	if hero == null:
		return
	var btns: Array = [
		["Wait", "wait", func(): Main.act("wait")],
		["Act", "star", func(): Main.act("act")],
		["Attack", "danger", func(): Main.act("attack")],
		["Shoot", "bow", func(): Main.act("shoot")],
		["Get", "bag", func(): Main.act("get")],
		["Talk", "folks", func(): Main.act("talk")],
		["Work", "hammer", func(): Main.act("interact")],
		["Stats", "comp", func(): open_sheet("hero")],
		["Gear", "cuirass", func(): open_sheet("equip")],
		["Skills", "arts", func(): open_sheet("skills")],
		["Quests", "flag", func(): open_sheet("quests")],
	]
	var idx := 0
	for item in btns:
		var kb := ""
		if idx < 9:
			kb = str(idx + 1)
		var b := _act_btn(item[0], item[1], kb, item[2])
		act_bar.add_child(b)
		idx += 1

func _act_btn(label: String, icon_name: String, kb_num: String, cb: Callable) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.pressed.connect(cb)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size = Vector2(46, 38)
	var v := VBoxContainer.new()
	v.set_anchors_preset(Control.PRESET_FULL_RECT)
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_theme_constant_override("separation", 2)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var ico := _icon_rect(icon_name, 17, C_INK)
	ico.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(ico)
	var name_label := _label(label, 9, C_MUT)
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(name_label)
	b.add_child(v)
	if kb_num != "":
		var kb := _label(kb_num, 8, C_MUT)
		kb.set_anchors_preset(Control.PRESET_TOP_RIGHT)
		kb.offset_left = -12
		kb.offset_right = -3
		kb.offset_top = 1
		kb.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		kb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(kb)
	var ns := _btn_style_normal()
	ns.content_margin_left = 2
	ns.content_margin_right = 2
	ns.content_margin_top = 5
	ns.content_margin_bottom = 5
	b.add_theme_stylebox_override("normal", ns)
	var hs := _btn_style_hover()
	hs.content_margin_left = 2
	hs.content_margin_right = 2
	hs.content_margin_top = 5
	hs.content_margin_bottom = 5
	b.add_theme_stylebox_override("hover", hs)
	var ps := _btn_style_pressed()
	ps.content_margin_left = 2
	ps.content_margin_right = 2
	ps.content_margin_top = 5
	ps.content_margin_bottom = 5
	b.add_theme_stylebox_override("pressed", ps)
	return b

func _zoom_btn(icon_name: String, cb: Callable, tip: String) -> Button:
	var b := _btn("", cb, tip)
	b.custom_minimum_size = Vector2(40, 40)
	var ico := _icon_rect(icon_name, 18, C_INK)
	ico.set_anchors_preset(Control.PRESET_CENTER)
	ico.offset_left = -9
	ico.offset_top = -9
	ico.offset_right = 9
	ico.offset_bottom = 9
	b.add_child(ico)
	return b

func _build_zoomer() -> void:
	zoom_box = VBoxContainer.new()
	zoom_box.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	zoom_box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	zoom_box.offset_left = -50
	zoom_box.offset_right = -10
	zoom_box.offset_top = 144
	zoom_box.offset_bottom = 276
	zoom_box.add_theme_constant_override("separation", 6)
	zoom_box.add_child(_zoom_btn("zin", func():
		if STATE.node != null:
			STATE.node.zoom_in(), "Zoom In [=]"))
	zoom_box.add_child(_zoom_btn("zout", func():
		if STATE.node != null:
			STATE.node.zoom_out(), "Zoom Out [-]"))
	zoom_box.add_child(_zoom_btn("center", func():
		if STATE.node != null:
			STATE.node.zoom_reset(), "Reset Zoom [0]"))
	root.add_child(zoom_box)

func _build_sheet() -> void:
	sheet_mask = ColorRect.new()
	sheet_mask.color = Color(0, 0, 0, 0.62)
	sheet_mask.set_anchors_preset(Control.PRESET_FULL_RECT)
	sheet_mask.visible = false
	sheet_mask.mouse_filter = Control.MOUSE_FILTER_STOP
	root.add_child(sheet_mask)
	sheet = PanelContainer.new()
	sheet.anchor_left = 0.01
	sheet.anchor_right = 0.99
	sheet.anchor_top = 0.02
	sheet.anchor_bottom = 0.98
	var sheet_style := _panel_style(C_CARD, C_LINE)
	sheet_style.set_content_margin_all(0)
	sheet.add_theme_stylebox_override("panel", sheet_style)
	sheet.visible = false
	sheet_mask.add_child(sheet)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	sheet.add_child(v)
	var hdr := PanelContainer.new()
	var hdr_style := StyleBoxFlat.new()
	hdr_style.bg_color = Color(0, 0, 0, 0)
	hdr_style.border_color = C_LINE
	hdr_style.border_width_bottom = 1
	hdr_style.set_corner_radius_all(0)
	hdr_style.set_content_margin_all(0)
	hdr.add_theme_stylebox_override("panel", hdr_style)
	v.add_child(hdr)
	sheet_tabs_row = HBoxContainer.new()
	sheet_tabs_row.add_theme_constant_override("separation", 0)
	hdr.add_child(sheet_tabs_row)
	sheet_body = ScrollContainer.new()
	sheet_body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sheet_body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var body_margin := MarginContainer.new()
	body_margin.add_theme_constant_override("margin_left", 16)
	body_margin.add_theme_constant_override("margin_right", 16)
	body_margin.add_theme_constant_override("margin_top", 14)
	body_margin.add_theme_constant_override("margin_bottom", 14)
	body_margin.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body_margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body_margin.add_child(sheet_body)
	v.add_child(body_margin)
	_add_corner_accents(sheet)
	root.move_child(sheet_mask, root.get_child_count() - 1)

func _tab_btn(label: String, tab_id: String) -> Button:
	var b := Button.new()
	b.text = label
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_override("font", mono_font)
	b.add_theme_font_size_override("font_size", 12)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var ns := StyleBoxFlat.new()
	ns.bg_color = Color(0, 0, 0, 0)
	ns.set_corner_radius_all(0)
	ns.content_margin_top = 9
	ns.content_margin_bottom = 9
	ns.content_margin_left = 6
	ns.content_margin_right = 6
	if tab_id == current_tab:
		b.add_theme_color_override("font_color", C_INK)
		ns.border_color = C_ACC
		ns.border_width_bottom = 2
	else:
		b.add_theme_color_override("font_color", C_MUT)
		b.add_theme_color_override("font_hover_color", C_INK)
	b.add_theme_stylebox_override("normal", ns)
	b.add_theme_stylebox_override("hover", ns)
	b.add_theme_stylebox_override("pressed", ns)
	b.pressed.connect(func(): open_sheet(tab_id))
	return b

func _rebuild_tabs() -> void:
	for c in sheet_tabs_row.get_children():
		c.queue_free()
	for tab in PANEL_TABS:
		sheet_tabs_row.add_child(_tab_btn(tab[1], tab[0]))
	var close := Button.new()
	close.text = "✕"
	close.focus_mode = Control.FOCUS_NONE
	close.add_theme_font_override("font", mono_font)
	close.add_theme_font_size_override("font_size", 16)
	close.add_theme_color_override("font_color", C_MUT)
	close.add_theme_color_override("font_hover_color", C_INK)
	close.custom_minimum_size = Vector2(44, 0)
	var cs := StyleBoxFlat.new()
	cs.bg_color = Color(0, 0, 0, 0)
	cs.set_corner_radius_all(0)
	cs.content_margin_top = 9
	cs.content_margin_bottom = 9
	close.add_theme_stylebox_override("normal", cs)
	close.add_theme_stylebox_override("hover", cs)
	close.add_theme_stylebox_override("pressed", cs)
	close.pressed.connect(close_sheet)
	sheet_tabs_row.add_child(close)

func sheet_open() -> bool:
	return sheet.visible

func _sheet_sig(hero: Dictionary) -> int:
	var sig := int(hero[&"gold"]) + (hero[&"bag"] as Array).size() * 977 + int(hero[&"lvl"]) * 31
	sig += int(hero.get(&"skill_pts", 0)) * 7 + int(hero.get(&"stat_pts", 0)) * 13
	return sig

func open_sheet(tab: String) -> void:
	current_tab = tab
	sheet_mask.visible = true
	sheet.visible = true
	last_sheet_sig = -1
	_rebuild_tabs()
	_render_tab()

func close_sheet() -> void:
	sheet.visible = false
	sheet_mask.visible = false
	current_tab = ""

func _clear_body() -> void:
	for c in sheet_body.get_children():
		sheet_body.remove_child(c)
		c.queue_free()

func _render_tab() -> void:
	_clear_body()
	var hero: Variant = STATE.hero()
	if hero == null:
		return
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 7)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sheet_body.add_child(v)
	match current_tab:
		"hero":
			_tab_hero(v, hero)
		"equip":
			_tab_equip(v, hero)
		"skills":
			_tab_skills(v, hero)
		"quests":
			_tab_quests(v, hero)
		"folks":
			_tab_folks(v, hero)
		"others":
			_tab_others(v, hero)

func _section_header(text: String) -> Label:
	var l := _label(text, 11, C_MUT)
	l.add_theme_font_override("font", mono_font_bold)
	l.uppercase = true
	return l

func _li_box() -> PanelContainer:
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = C_CARD2
	sb.border_color = C_LINE2
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(0)
	sb.content_margin_left = 9
	sb.content_margin_right = 9
	sb.content_margin_top = 7
	sb.content_margin_bottom = 7
	p.add_theme_stylebox_override("panel", sb)
	_add_corner_accents(p)
	return p

func _kv_line(key: String, val: String) -> HBoxContainer:
	var row := HBoxContainer.new()
	var k := _label(key, 12, C_INK)
	k.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(k)
	var v := _label(val, 12, C_INK)
	v.add_theme_font_override("font", mono_font_bold)
	row.add_child(v)
	return row

func _row(parent: Control, txt: String, col: Color = C_INK) -> Label:
	var l := _label(txt, 13, col)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(l)
	return l

func _tab_hero(v: VBoxContainer, hero: Dictionary) -> void:
	var derived := Hero.calc_derived(hero)
	_row(v, str(hero["name"]) + " — level " + str(hero["lvl"]) + " " + str(Hero.class_def(str(hero["cls"]))["name"]), C_GOLD)
	_row(v, "XP " + str(hero["xp"]) + " / " + str(derived["xp_need"]) + "    Gold " + str(hero["gold"]) + "    Fame " + str(hero["fame"]))
	_row(v, "STR " + str(derived["str"]) + "  AGI " + str(derived["agi"]) + "  INT " + str(derived["int"]) + "  VIT " + str(derived["vit"]) + "  LUK " + str(hero["stats"].get("luk", 5)))
	_row(v, "ATK " + str(derived["atk"]) + "  DEF " + str(derived["def"]) + "  Crit " + str(derived["crit"]) + "%  Dodge " + str(derived["dodge"]) + "%")
	_row(v, "Age " + str(hero["age"]) + " / " + str(hero["lifespan"]) + "    Hunger " + str(int(hero["feed"])) + "  Thirst " + str(int(hero["hydr"])))
	_row(v, "Points: " + str(int(hero.get("stat_pts", 0))) + " stat, " + str(int(hero.get("skill_pts", 0))) + " skill", C_GOOD)
	if int(hero.get("stat_pts", 0)) > 0:
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 6)
		v.add_child(row)
		for stat in ["str", "agi", "int", "vit", "luk"]:
			row.add_child(_btn("+ " + stat, func():
				hero["stats"][stat] = int(hero["stats"][stat]) + 1
				hero["stat_pts"] = int(hero["stat_pts"]) - 1
				STATE.state_changed.emit()))
	_row(v, "Carry: " + Items.fmt_kg(Items.bag_weight(hero)) + " / " + str(Hero.carry_caps(hero)["w"]) + " kg")
	var lore: Dictionary = STATE.state.get("lore", {})
	if lore.has("world"):
		_row(v, str(lore["world"]), C_MUT)
		_row(v, str(lore["origin"]), C_MUT)
		_row(v, str(lore["threat"]), C_MUT)
	_row(v, "Goal: " + Quests.goal_text(), C_GOLD)
	_row(v, "World: " + str(STATE.state["world"]["name"]) + " — seed " + str(STATE.state["seed_text"]) + ", day " + str(STATE.state["day"]) + ", act " + str(STATE.state["act"]) + "/" + str(STATE.state["size"]))

func _tab_equip(v: VBoxContainer, hero: Dictionary) -> void:
	v.add_child(_section_header("GEAR"))
	for slot in DATA.GEAR_SLOTS:
		var it: Variant = hero["gear"].get(slot, null)
		var item_desc := "—"
		if it != null:
			item_desc = str(it["name"]) + " (atk " + str(it.get("atk", 0)) + " def " + str(it.get("def", 0))
			if it.has("cond"):
				item_desc += ", cond " + str(int(it["cond"])) + "%"
			item_desc += ")"
		var txt := Items.slot_label(slot) + ": " + item_desc
		var li := _li_box()
		v.add_child(li)
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 6)
		li.add_child(row)
		var l := _label(txt, 12, C_INK)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		row.add_child(l)
		if it != null:
			row.add_child(_btn("Stow", func():
				Hero.unequip(hero, slot)))
	v.add_child(_section_header("PACK (" + Items.fmt_kg(Items.bag_weight(hero)) + ")"))
	var idx := 0
	for it in hero["bag"]:
		var bag_idx := idx
		var n: int = int(it.get("n", 1))
		var count_suffix := ""
		if n > 1:
			count_suffix = " x" + str(n)
		var txt := str(it["name"]) + count_suffix + " (" + Items.fmt_kg(float(it.get("kg", 0))) + ")"
		var li := _li_box()
		v.add_child(li)
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 6)
		li.add_child(row)
		var l := _label(txt, 12)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		row.add_child(l)
		var kind := str(it.get("kind", ""))
		if kind == "weapon" or kind == "armor" or kind == "pack" or kind == "trinket":
			row.add_child(_btn("Equip", func():
				Act.use_item(bag_idx)
				_render_tab()))
		elif kind == "use":
			row.add_child(_btn("Use", func():
				Act.use_item(bag_idx)
				_render_tab()))
		if kind != "ammo":
			row.add_child(_btn("Throw", func():
				Items.throw_begin(bag_idx)
				close_sheet()
				LOG.notify("Throw armed — click a tile within 4.")))
		row.add_child(_btn("Drop", func():
			Items.bag_take_one(hero, it)
			WORLD.world["ground"].append({"kind": "item", "x": int(hero["pos"]["x"]), "y": int(hero["pos"]["y"]), "it": it})
			STATE.state_changed.emit()
			_render_tab()))
		idx += 1

func _tab_skills(v: VBoxContainer, hero: Dictionary) -> void:
	_row(v, "Skill points: " + str(int(hero.get("skill_pts", 0))), C_GOOD)
	v.add_child(_section_header("KNOWN SKILLS"))
	for sid in hero["skill_ids"]:
		var sk: Variant = Skills.skill_def(str(sid))
		if sk == null:
			continue
		var li := _li_box()
		v.add_child(li)
		var inner := VBoxContainer.new()
		li.add_child(inner)
		_row(inner, str(sk["name"]) + " (" + str(sk["mp"]) + " MP): " + str(sk["txt"]))
		inner.add_child(_btn("Use", func():
			Skills.use_skill(str(sid), null)))
	v.add_child(_section_header("LEARN TREE"))
	for cat in DATA.tree["tree"]["cats"]:
		_row(v, str(cat["name"]), C_GOOD)
		for node in cat["nodes"]:
			var rank := int(hero["tree"].get(node["id"], 0))
			var txt := str(node["name"]) + " [" + str(rank) + "/" + str(node.get("max", 1)) + "] — " + str(node["txt"])
			var li := _li_box()
			v.add_child(li)
			var nrow := HBoxContainer.new()
			nrow.add_theme_constant_override("separation", 6)
			li.add_child(nrow)
			var l := _label(txt, 12)
			l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			nrow.add_child(l)
			if rank < int(node.get("max", 1)):
				var nid := str(node["id"])
				nrow.add_child(_btn("Learn", func():
					Skills.tree_learn(nid)
					_render_tab()))

func _skill_target(_sid: String) -> Dictionary:
	var h: Variant = STATE.hero()
	for dy in range(-3, 4):
		for dx in range(-3, 4):
			var e: Variant = WORLD.ent_any_at(int(h["pos"]["x"]) + dx, int(h["pos"]["y"]) + dy)
			if e != null and Combat.ent_hostile(e):
				return {"x": int(e["x"]), "y": int(e["y"])}
	return {"x": int(h["pos"]["x"]), "y": int(h["pos"]["y"])}

func _tab_quests(v: VBoxContainer, hero: Dictionary) -> void:
	v.add_child(_section_header("MAIN GOAL — Act " + str(STATE.state["act"]) + "/" + str(STATE.state["size"])))
	var stage: Variant = Quests.camp_stage_cur()
	if stage != null:
		_row(v, "STAGE: " + Quests.camp_stage_title(stage), C_GOLD)
		_row(v, Quests.camp_stage_text(stage), C_MUT)
	_row(v, Quests.goal_text())
	var site: Variant = Quests.site_for()
	if site != null:
		var d := Rng.dist(int(site["x"]), int(site["y"]), int(hero["pos"]["x"]), int(hero["pos"]["y"]))
		_row(v, "Objective at (" + str(site["x"]) + ", " + str(site["y"]) + ") — " + Rng.compass(int(site["x"]) - int(hero["pos"]["x"]), int(site["y"]) - int(hero["pos"]["y"])) + ", " + str(d) + " tiles", C_GOOD)
	v.add_child(_section_header("SIDE QUESTS"))
	var any := false
	for q in STATE.state["quests"]["side"]:
		if q.get("done", 0):
			continue
		any = true
		var def: Variant = Quests.quest_def(str(q["id"]))
		var li := _li_box()
		v.add_child(li)
		_row(li, str(def["name"]) + " (" + str(Quests.quest_progress(q)) + "/" + str(q["goal"]) + "): " + str(def["txt"]))
	if not any:
		_row(v, "None yet — ask an elder, teacher, librarian, priest, captain or healer.", C_MUT)

func _tab_folks(v: VBoxContainer, _hero: Dictionary) -> void:
	v.add_child(_section_header("FACTIONS"))
	for fac in DATA.world["factions"].keys():
		var s := Combat.stance("player", str(fac))
		var known: bool = STATE.state["rel_known"].has(Combat.rel_key("player", str(fac)))
		var col := C_GOLD
		if s < 0:
			col = C_BAD
		elif s > 0:
			col = C_GOOD
		var stance_txt := ": unknown"
		if known:
			stance_txt = ": " + Combat.stance_desc(s)
		var li := _li_box()
		v.add_child(li)
		var inner := VBoxContainer.new()
		li.add_child(inner)
		_row(inner, str(DATA.world["fac_names"][fac]) + stance_txt, col)
		_row(inner, str(DATA.world["fac_desc"][fac]), C_MUT)
	v.add_child(_section_header("COMPANIONS"))
	if (STATE.state["npcs"]["comps"] as Array).is_empty():
		_row(v, "No companions yet — win the trust of a companion NPC in towns.", C_MUT)
	for c in STATE.state["npcs"]["comps"]:
		var li := _li_box()
		v.add_child(li)
		_row(li, str(c["name"]) + " (bond " + str(c["bond"]) + "/10)")
	if int(STATE.state["npcs"].get("married", 0)) == 1:
		_row(v, "Married: " + str(STATE.state["npcs"].get("love", "")), C_PURPLE)
	if STATE.state["npcs"].get("rival", null) != null:
		_row(v, "Rival: " + str(STATE.state["npcs"]["rival"]), C_BAD)

func _tab_others(v: VBoxContainer, _hero: Dictionary) -> void:
	v.add_child(_section_header("HISTORY"))
	for l in LOG.lines.slice(maxi(0, LOG.lines.size() - 30)):
		var n: String = str(l["m"])
		if int(l.get("n", 1)) > 1:
			n += " (x" + str(l["n"]) + ")"
		_row(v, n, C_MUT)

func _refresh_log() -> void:
	if log_label == null:
		return
	var bb := ""
	for l in LOG.lines.slice(maxi(0, LOG.lines.size() - 9)):
		var col := "#c8c4b8"
		match str(l["c"]):
			"good":
				col = "#4cc07a"
			"bad":
				col = "#e05656"
			"sys":
				col = "#5b8cff"
			"warn":
				col = "#dfa63f"
		var n: String = str(l["m"])
		if int(l.get("n", 1)) > 1:
			n += " (x" + str(l["n"]) + ")"
		bb += "[color=" + col + "]" + n.replace("[", "[lb]") + "[/color]\n"
	log_label.text = bb.replace("[lb]", "[")

func refresh() -> void:
	var hero: Variant = STATE.hero()
	if hero == null:
		if top_bar_panel != null:
			top_bar_panel.visible = false
		if act_bar_panel != null:
			act_bar_panel.visible = false
		if log_panel != null:
			log_panel.visible = false
		if zoom_box != null:
			zoom_box.visible = false
		return
	if top_bar_panel != null:
		top_bar_panel.visible = true
	if act_bar_panel != null:
		act_bar_panel.visible = true
	if log_panel != null:
		log_panel.visible = true
	if zoom_box != null:
		zoom_box.visible = true
	var derived := Hero.calc_derived(hero)
	bars["HP"].max_value = derived["hp_max"]
	bars["HP"].value = hero["hp"]
	if bar_labels.has("HP"):
		bar_labels["HP"].text = "HP " + str(maxi(0, int(hero["hp"]))) + "/" + str(int(derived["hp_max"]))
	bars["MP"].max_value = derived["mp_max"]
	bars["MP"].value = hero["mp"]
	if bar_labels.has("MP"):
		bar_labels["MP"].text = "MP " + str(maxi(0, int(hero["mp"]))) + "/" + str(int(derived["mp_max"]))
	bars["ST"].max_value = derived["stam_max"]
	bars["ST"].value = hero["stam"]
	if bar_labels.has("ST"):
		bar_labels["ST"].text = "ST " + str(maxi(0, int(hero["stam"]))) + "/" + str(int(derived["stam_max"]))
	bars["HU"].value = hero["feed"]
	if bar_labels.has("HU"):
		bar_labels["HU"].text = "HU " + str(maxi(0, int(hero["feed"]))) + "/100"
	bars["TH"].value = hero["hydr"]
	if bar_labels.has("TH"):
		bar_labels["TH"].text = "TH " + str(maxi(0, int(hero["hydr"]))) + "/100"
	if bars.has("WT"):
		var caps: Dictionary = Hero.carry_caps(hero)
		bars["WT"].max_value = maxf(1.0, float(caps.get("w", 100.0)))
		bars["WT"].value = Items.bag_weight(hero)
		if bar_labels.has("WT"):
			bar_labels["WT"].text = "WT " + Items.fmt_kg(Items.bag_weight(hero)) + "/" + Items.fmt_kg(float(caps.get("w", 100.0)))
	info_line.text = str(hero["name"]) + " Lv " + str(hero["lvl"])
	if gold_line != null:
		gold_line.text = str(hero["gold"])
	var depth := WORLD.z()
	if depth_box != null:
		if depth >= 1:
			depth_line.text = "D" + str(depth)
			depth_box.visible = true
		else:
			depth_line.text = ""
			depth_box.visible = false
	if danger_line != null:
		danger_line.text = str(Turn.danger_now())
	if clock_icon != null:
		if STATE.is_night():
			clock_icon.texture = _icon_tex("moon")
		else:
			clock_icon.texture = _icon_tex("sun")
	clock_line.text = "Day " + str(STATE.state["day"]) + " · " + STATE.day_time_text()
	if coord_box != null:
		var show_coords := bool(SET.getv("show_coords"))
		coord_box.visible = show_coords
		if show_coords:
			var pos: Dictionary = hero.get("pos", {"x": 0, "y": 0})
			coord_line.text = str(pos["x"]) + ", " + str(pos["y"])
	if xp_bar != null:
		xp_bar.max_value = derived["xp_need"]
		xp_bar.value = hero["xp"]
	if xp_label != null:
		xp_label.text = "XP " + str(int(hero["xp"])) + "/" + str(int(derived["xp_need"]))
	if sheet.visible:
		var sig := _sheet_sig(hero)
		if sig != last_sheet_sig:
			last_sheet_sig = sig
			_render_tab()

func _process(delta: float) -> void:
	for t in toast_list.duplicate():
		t["t"] = float(t["t"]) - delta
		if float(t["t"]) <= 0.0:
			if t.has("label") and is_instance_valid(t["label"]):
				t["label"].queue_free()
			toast_list.erase(t)

func _on_toast(txt: String) -> void:
	var toast_panel := PanelContainer.new()
	var ts := StyleBoxFlat.new()
	ts.bg_color = C_CARD
	ts.border_color = C_ACC
	ts.set_border_width_all(1)
	ts.set_corner_radius_all(0)
	ts.content_margin_left = 16
	ts.content_margin_right = 16
	ts.content_margin_top = 7
	ts.content_margin_bottom = 7
	toast_panel.add_theme_stylebox_override("panel", ts)
	var lbl := _label(str(txt), 13, C_INK)
	toast_panel.add_child(lbl)
	toasts_box.add_child(toast_panel)
	toast_list.append({"label": toast_panel, "t": 3.0})

func _modal_base(title: String) -> Dictionary:
	var mask := ColorRect.new()
	mask.color = Color(0, 0, 0, 0.62)
	mask.set_anchors_preset(Control.PRESET_FULL_RECT)
	mask.mouse_filter = Control.MOUSE_FILTER_STOP
	root.add_child(mask)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	mask.add_child(center)
	var panel := PanelContainer.new()
	var ps := _panel_style(C_CARD, C_LINE)
	ps.content_margin_left = 0
	ps.content_margin_right = 0
	ps.content_margin_top = 0
	ps.content_margin_bottom = 0
	panel.add_theme_stylebox_override("panel", ps)
	panel.custom_minimum_size = Vector2(560, 0)
	_add_corner_accents(panel)
	center.add_child(panel)
	var outer := VBoxContainer.new()
	outer.add_theme_constant_override("separation", 0)
	panel.add_child(outer)
	var hdr := PanelContainer.new()
	var hdr_style := StyleBoxFlat.new()
	hdr_style.bg_color = Color(0, 0, 0, 0)
	hdr_style.border_color = C_LINE
	hdr_style.border_width_bottom = 1
	hdr_style.set_corner_radius_all(0)
	hdr_style.content_margin_left = 16
	hdr_style.content_margin_right = 16
	hdr_style.content_margin_top = 12
	hdr_style.content_margin_bottom = 12
	hdr.add_theme_stylebox_override("panel", hdr_style)
	var hdr_row := HBoxContainer.new()
	hdr.add_child(hdr_row)
	var title_label := _label(title, 15, C_INK)
	title_label.add_theme_font_override("font", mono_font_bold)
	title_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr_row.add_child(title_label)
	var close := Button.new()
	close.text = "✕"
	close.focus_mode = Control.FOCUS_NONE
	close.add_theme_font_override("font", mono_font)
	close.add_theme_font_size_override("font_size", 16)
	close.add_theme_color_override("font_color", C_MUT)
	close.add_theme_color_override("font_hover_color", C_INK)
	var cs := StyleBoxFlat.new()
	cs.bg_color = Color(0, 0, 0, 0)
	cs.set_corner_radius_all(0)
	close.add_theme_stylebox_override("normal", cs)
	close.add_theme_stylebox_override("hover", cs)
	close.add_theme_stylebox_override("pressed", cs)
	close.pressed.connect(func(): close_modal())
	hdr_row.add_child(close)
	outer.add_child(hdr)
	var body_margin := MarginContainer.new()
	body_margin.add_theme_constant_override("margin_left", 16)
	body_margin.add_theme_constant_override("margin_right", 16)
	body_margin.add_theme_constant_override("margin_top", 14)
	body_margin.add_theme_constant_override("margin_bottom", 14)
	outer.add_child(body_margin)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	body_margin.add_child(v)
	modal_stack.append({"mask": mask, "v": v})
	return {"mask": mask, "v": v}

func close_modal() -> void:
	if modal_stack.is_empty():
		return
	var m: Dictionary = modal_stack.pop_back()
	m["mask"].queue_free()

func modal_open() -> bool:
	return not modal_stack.is_empty()

func _show_simple(title: String, lines: Array, buttons: Array) -> void:
	if modal_open():
		close_modal()
	var m := _modal_base(title)
	for txt in lines:
		_row(m["v"], str(txt), C_INK)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	m["v"].add_child(row)
	for b in buttons:
		row.add_child(_btn(b[0], b[1]))

func show_death() -> void:
	var cause := str(STATE.state.get("death_cause", "Your wounds caught up with you."))
	var permadeath: bool = STATE.state.get("permadeath", false)
	var buttons := []
	if not permadeath:
		buttons.append(["Wake at checkpoint", func():
			close_modal()
			STATE.state["dying"] = 0
			Store.restore_checkpoint()
			refresh()])
	buttons.append(["End run (menu)", func():
		close_modal()
		STATE.state["dying"] = 0
		STATE.state["phase"] = "menu"
		show_title()])
	var lines: Array = ["Permadeath — this life is over.", "Cause: " + cause]
	if not permadeath:
		lines = ["Cause: " + cause, "Day " + str(STATE.state["day"]) + ", turn " + str(STATE.state["turn"]) + "."]
	_show_simple("YOU DIED", lines, buttons)

func show_resolution() -> void:
	var m := _modal_base("THE THREAT FALLS")
	_row(m["v"], str(STATE.state["threat"]["name"]) + " is beaten. How does the story end?", C_INK)
	for res in DATA.story["resolutions"]:
		var rid := str(res["id"])
		_row(m["v"], str(res["name"]) + " — " + str(res["txt"]), C_MUT)
		m["v"].add_child(_pri_btn("Choose: " + str(res["name"]), func():
			close_modal()
			Quests.finish_run(rid)))

func show_ending(ending: Dictionary) -> void:
	var m := _modal_base(str(ending["title"]))
	for p in ending["paras"]:
		_row(m["v"], str(p), C_INK)
	m["v"].add_child(_pri_btn("Return to menu", func():
		close_modal()
		show_title()))

func show_dilemma(ev: Dictionary) -> void:
	var m := _modal_base("A moment of choice")
	_row(m["v"], str(ev["txt"]), C_INK)
	var idx := 0
	for o in ev["opts"]:
		var oi := idx
		m["v"].add_child(_btn(str(o["t"]), func():
			close_modal()
			Quests.apply_dilemma(ev, oi)
			refresh()))
		idx += 1

func show_pause() -> void:
	if sheet.visible:
		close_sheet()
	if modal_open():
		close_modal()
		return
	var m := _modal_base("Paused")
	m["v"].add_child(_btn("Resume", func(): close_modal()))
	m["v"].add_child(_btn("Mods", func():
		close_modal()
		UiMods.open_panel()))
	m["v"].add_child(_btn("Feats", func():
		close_modal()
		UiAch.open_panel()))
	m["v"].add_child(_btn("Save now", func():
		Store.auto_save()
		LOG.notify("Saved to auto slot.")))
	m["v"].add_child(_btn("Load autosave", func():
		close_modal()
		if Store.load_from("auto"):
			LOG.log_line("Autosave loaded.", "sys")
			STATE.state_changed.emit()
		else:
			LOG.notify("No autosave found.")))
	m["v"].add_child(_btn("Settings", func():
		close_modal()
		show_settings()))
	m["v"].add_child(_btn("Quit to menu", func():
		Store.auto_save()
		close_modal()
		show_title()))

func show_settings() -> void:
	var m := _modal_base("Settings")
	for key in [["view_rad", "Render distance", 8, 72], ["fog_shade", "Unexplored fog %", 0, 100], ["fog_shadow", "Shadowed tiles %", 0, 100], ["turn_ms", "Turn speed ms", 22, 140]]:
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 8)
		m["v"].add_child(row)
		var lbl := _label(str(key[1]) + ": " + str(SET.getv(key[0])), 12)
		row.add_child(lbl)
		var s := HSlider.new()
		s.min_value = key[2]
		s.max_value = key[3]
		s.value = int(SET.getv(key[0]))
		s.custom_minimum_size = Vector2(240, 16)
		s.value_changed.connect(func(val):
			SET.setv(key[0], int(val))
			lbl.text = str(key[1]) + ": " + str(int(val)))
		row.add_child(s)
	var auto_label := "OFF"
	if bool(SET.getv("auto_eat")):
		auto_label = "ON"
	var auto := _btn("Auto-eat: " + auto_label, func():
		SET.setv("auto_eat", not bool(SET.getv("auto_eat")))
		close_modal()
		show_settings())
	m["v"].add_child(auto)
	m["v"].add_child(_btn("Close", func(): close_modal()))

func show_npc_panel(n: Dictionary, is_companion: bool) -> void:
	if modal_open():
		close_modal()
	var m := _modal_base(str(n["name"]) + " — " + str(DATA.world["fac_names"].get(str(n["fac"]), str(n["fac"]))))
	Talk.met_record(n)
	Quests.campaign_stage_talk(n)
	_row(m["v"], Talk.talk_line(n), C_GOOD)
	_row(m["v"], "Mood " + str(int(n.get("mood", 50))) + " · HP " + str(n.get("hp", "?")) + "/" + str(n.get("hp_max", "?")), C_MUT)
	m["v"].add_child(_btn("Talk more", func():
		for c in m["v"].get_children():
			if c is Label:
				c.queue_free()
		_row(m["v"], Talk.talk_line(n), C_GOOD)))
	if n.has("stock") and n["stock"].size() > 0:
		m["v"].add_child(_btn("Trade", func():
			close_modal()
			show_trade(n)))
	if str(n.get("role", "")) == "heal":
		m["v"].add_child(_btn("Ask for healing (" + str(int(n.get("price", 12))) + " gold)", func():
			Talk.heal_offer(n)
			close_modal()
			Turn.end_turn()
			refresh()))
	if str(n.get("cls", "")) != "" and not is_companion:
		m["v"].add_child(_btn("Invite along", func():
			Talk.recruit(n)
			close_modal()
			refresh()))
	if is_companion:
		m["v"].add_child(_btn("Fight beside me", func():
			Talk.talk_comp(n)
			close_modal()
			refresh()))
	if Talk.love_of(n) != null:
		m["v"].add_child(_btn("Flirt", func():
			Talk.flirt(n)
			close_modal()
			refresh()))
	if Talk.propose_available(n):
		m["v"].add_child(_btn("Propose", func():
			Talk.propose(n)
			close_modal()
			refresh()))
	if Talk.rival_of(n) != null:
		m["v"].add_child(_btn("Rival", func():
			_row(m["v"], Talk.rival_line(n), C_BAD)))
	var q: Variant = Quests.quest_offer_for(n)
	if q != null:
		_row(m["v"], str(q), C_GOLD)
	m["v"].add_child(_btn("Leave", func():
		close_modal()
		Turn.end_turn()
		refresh()))

func show_trade(n: Dictionary) -> void:
	var m := _modal_base("Trade — " + str(n["name"]) + " (your gold: " + str(STATE.hero()["gold"]) + ")")
	m["v"].add_child(_section_header("STOCK"))
	var sidx := 0
	for it in n.get("stock", []):
		if it == null:
			continue
		var price: int = maxi(1, int(round(float(it.get("price", 5)) * STATE.eff_price())))
		var sold: bool = it.get("sold_t", 0) != 0
		var li := _li_box()
		m["v"].add_child(li)
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 6)
		li.add_child(row)
		var count_suffix := ""
		if int(it.get("n", 1)) > 1:
			count_suffix = " x" + str(it.get("n", 1))
		var sold_suffix := ""
		if sold:
			sold_suffix = " (sold out)"
		var l := _label(str(it["name"]) + count_suffix + " — " + str(price) + "g" + sold_suffix, 12)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(l)
		if not sold:
			var si := sidx
			row.add_child(_pri_btn("Buy", func():
				Talk.buy_from(n, si)
				close_modal()
				show_trade(n)))
		sidx += 1
	m["v"].add_child(_section_header("YOUR PACK"))
	var bidx := 0
	for it in STATE.hero()["bag"]:
		var price2: int = maxi(1, int(round(float(it.get("price", 2)) * 0.5 * STATE.eff_price())))
		var li := _li_box()
		m["v"].add_child(li)
		var row2 := HBoxContainer.new()
		row2.add_theme_constant_override("separation", 6)
		li.add_child(row2)
		var l2 := _label(str(it["name"]) + " — sells for " + str(price2) + "g", 12)
		l2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row2.add_child(l2)
		var bi := bidx
		row2.add_child(_btn("Sell", func():
			Talk.sell_to(n, bi)
			close_modal()
			show_trade(n)))
		bidx += 1
	m["v"].add_child(_btn("Done", func():
		close_modal()
		refresh()))

func show_title() -> void:
	if STATE.state != null and STATE.state["phase"] == "play":
		STATE.state["phase"] = "menu"
	if modal_open():
		close_modal()
	BGM.set_kind("menu")
	var m := _modal_base("WORLD DAY ZERO")
	_row(m["v"], "You die on Earth and wake up somewhere else. Nobody explains the rules.", C_MUT)
	m["v"].add_child(_pri_btn("New Run", func():
		close_modal()
		show_mode_select()))
	if Store.list_slots().has("auto") and FileAccess.file_exists(Store.save_path("auto")):
		m["v"].add_child(_btn("Continue (autosave)", func():
			close_modal()
			if Store.load_from("auto"):
				STATE.state["phase"] = "play"
				STATE.state_changed.emit()
				enter_game()
			else:
				LOG.notify("Autosave failed to load.")))
	m["v"].add_child(_danger_btn("Quit", func(): get_tree().quit()))

var pending_seed: String = ""
var creator_ex: Dictionary = {}
var creator_cls_label: Label
var creator_org_label: Label

func _pick_class(cid: String) -> void:
	creator_ex["cls"] = cid
	for c in DATA.classes["classes"]:
		if c["id"] == cid:
			creator_cls_label.text = str(c["name"])

func _pick_origin(oid: String) -> void:
	creator_ex["org"] = oid
	for o in DATA.classes["origins"]:
		if o["id"] == oid:
			creator_org_label.text = str(o["name"])

func show_mode_select() -> void:
	if modal_open():
		close_modal()
	var m := _modal_base("Choose your journey")
	var modes := [
		["easy", "Easy — forgiving needs, weaker foes, wake at checkpoint on death."],
		["normal", "Normal — the standard journey; death rolls back to the last checkpoint."],
		["hard", "Hard — enemies x1.35, needs drain x1.3, richer loot."],
		["nightmare", "Nightmare — enemies x1.8, permadeath."],
		["roleplay", "Roleplay — everyone starts neutral or friendly; talk-first runs."],
	]
	for mode in modes:
		var mid: String = mode[0]
		if Ach.mode_unlocked(mid):
			m["v"].add_child(_btn(str(mode[1]), func(): _pick_mode(mid)))
		else:
			m["v"].add_child(_label(str(mode[1]) + " — locked: " + Ach.mode_lock_txt(mid), 12, C_MUT))
	var seed_row := HBoxContainer.new()
	seed_row.add_theme_constant_override("separation", 8)
	m["v"].add_child(seed_row)
	seed_row.add_child(_label("Seed (optional): ", 12))
	var seed_edit := LineEdit.new()
	seed_edit.placeholder_text = "random"
	seed_edit.custom_minimum_size = Vector2(200, 0)
	seed_edit.add_theme_font_override("font", mono_font)
	seed_edit.add_theme_font_size_override("font_size", 13)
	seed_edit.add_theme_color_override("font_color", C_INK)
	var se_style := StyleBoxFlat.new()
	se_style.bg_color = C_CARD2
	se_style.border_color = C_LINE2
	se_style.set_border_width_all(1)
	se_style.set_corner_radius_all(0)
	se_style.content_margin_left = 8
	se_style.content_margin_right = 8
	se_style.content_margin_top = 5
	se_style.content_margin_bottom = 5
	seed_edit.add_theme_stylebox_override("normal", se_style)
	seed_edit.add_theme_stylebox_override("focus", se_style)
	seed_row.add_child(seed_edit)
	seed_edit.text_changed.connect(func(t): pending_seed = t)

func _pick_mode(mid: String) -> void:
	close_modal()
	show_creator(mid)

func show_creator(mode: String) -> void:
	if modal_open():
		close_modal()
	var m := _modal_base("Shape your wanderer — " + mode)
	creator_ex = {"name": "", "cls": "sword", "race": "human", "org": "reborn", "body": 1, "age": "28", "sex": "male", "pts": {}}
	m["v"].add_child(_section_header("NAME"))
	var name_edit := LineEdit.new()
	name_edit.placeholder_text = "Leave blank for a world name"
	name_edit.add_theme_font_override("font", mono_font)
	name_edit.add_theme_font_size_override("font_size", 13)
	name_edit.add_theme_color_override("font_color", C_INK)
	var ne_style := StyleBoxFlat.new()
	ne_style.bg_color = C_CARD2
	ne_style.border_color = C_LINE2
	ne_style.set_border_width_all(1)
	ne_style.set_corner_radius_all(0)
	ne_style.content_margin_left = 8
	ne_style.content_margin_right = 8
	ne_style.content_margin_top = 5
	ne_style.content_margin_bottom = 5
	name_edit.add_theme_stylebox_override("normal", ne_style)
	name_edit.add_theme_stylebox_override("focus", ne_style)
	m["v"].add_child(name_edit)
	m["v"].add_child(_section_header("CLASS"))
	var cls_row := HFlowContainer.new()
	cls_row.add_theme_constant_override("h_separation", 4)
	cls_row.add_theme_constant_override("v_separation", 4)
	cls_row.custom_minimum_size = Vector2(520, 0)
	m["v"].add_child(cls_row)
	creator_cls_label = _label("Blade Adept", 12)
	for c in DATA.classes["classes"]:
		if int(c.get("hero", 0)) != 1:
			continue
		var cid := str(c["id"])
		cls_row.add_child(_btn(str(c["name"]), func(): _pick_class(cid)))
	m["v"].add_child(creator_cls_label)
	m["v"].add_child(_section_header("ORIGIN"))
	var org_row := HFlowContainer.new()
	org_row.add_theme_constant_override("h_separation", 4)
	org_row.add_theme_constant_override("v_separation", 4)
	org_row.custom_minimum_size = Vector2(520, 0)
	m["v"].add_child(org_row)
	creator_org_label = _label("Reborn", 12)
	for o in DATA.classes["origins"]:
		if o.has("lock"):
			continue
		var oid := str(o["id"])
		org_row.add_child(_btn(str(o["name"]), func(): _pick_origin(oid)))
	m["v"].add_child(creator_org_label)
	m["v"].add_child(_section_header("BODY"))
	var body_row := HFlowContainer.new()
	body_row.add_theme_constant_override("h_separation", 4)
	body_row.add_theme_constant_override("v_separation", 4)
	m["v"].add_child(body_row)
	for bi in range(DATA.tree["bodies"].size()):
		var b: Dictionary = DATA.tree["bodies"][bi]
		var body_idx := bi
		body_row.add_child(_btn(str(b["name"]), func(): creator_ex["body"] = body_idx))
	m["v"].add_child(_section_header("AGE (18-90)"))
	var age_edit := LineEdit.new()
	age_edit.text = "28"
	age_edit.add_theme_font_override("font", mono_font)
	age_edit.add_theme_font_size_override("font_size", 13)
	age_edit.add_theme_color_override("font_color", C_INK)
	age_edit.add_theme_stylebox_override("normal", ne_style)
	age_edit.add_theme_stylebox_override("focus", ne_style)
	m["v"].add_child(age_edit)
	var ne := name_edit
	var ae := age_edit
	var mode_v := mode
	m["v"].add_child(_pri_btn("BEGIN", func(): _begin_run(mode_v, ne.text, ae.text)))

func _begin_run(mode: String, hero_name: String, hero_age: String) -> void:
	creator_ex["name"] = hero_name
	creator_ex["age"] = hero_age
	close_modal()
	Store.start_run({"mode": mode, "origin": str(creator_ex["org"]), "cls": str(creator_ex["cls"]), "race": str(creator_ex["race"]), "ex": Rng.clone(creator_ex), "seed": pending_seed})
	pending_seed = ""
	enter_game()

func enter_game() -> void:
	close_sheet()
	refresh()
	_rebuild_act_bar()
	WORLD.fov()
	BGM.set_kind("game")
	refresh()
