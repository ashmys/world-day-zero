class_name Enums
extends RefCounted

enum Faction {
	PLAYER,
	TOWNFOLK,
	FREE_DRIFTERS,
	WANDERERS,
	BEASTS,
	BANDITS,
	UNDEAD,
	RIFTSPAWN
}

enum ItemKind {
	WEAPON,
	ARMOR,
	POTION,
	FOOD,
	AMMO,
	MATERIAL
}

const DIRECTIONS: Dictionary = {
	"up": Vector2i(0, -1),
	"down": Vector2i(0, 1),
	"left": Vector2i(-1, 0),
	"right": Vector2i(1, 0),
	"up_left": Vector2i(-1, -1),
	"up_right": Vector2i(1, -1),
	"down_left": Vector2i(-1, 1),
	"down_right": Vector2i(1, 1)
}
