window.MODS = window.MODS || {};
window.MODS["starter_structures"] = {
	name: "Starter Structures",
	structures: [
		{
			name: "Old Watchtower",
			rows: [
				" bb ",
				"bFFb",
				"bFFb",
				"bF$b",
				" bD ",
			],
			pal: { b: "b", F: "F", D: "D" },
			spawn: { where: "wild", chance: 0.04, loot: 2 },
		},
		{
			name: "Roadside Shrine",
			rows: [
				"tWt",
				"tFt",
			],
			pal: { t: "t", F: "F", W: "W" },
			spawn: { where: "wild", chance: 0.05, loot: 1 },
		},
	],
};
