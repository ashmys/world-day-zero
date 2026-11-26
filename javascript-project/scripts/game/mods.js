var MODLIST = [];
var MOD_FOLDER_FALLBACK = ["starter"];
var MOD_BUILTIN_IDS = ["file_starter", "file_starter_structures"];
var MODS_FOLDER_PENDING = false;

function mods_user_list() {
  return MODLIST.filter((wx) => !wx.builtin);
}

function mods_save() {
  ls_set("mods", MODLIST);
}

function mods_load() {
  var tmp_m = ls_get("mods");
  if (tmp_m) {
    tmp_m.forEach((wx) => {
      if (MOD_BUILTIN_IDS.indexOf(wx.id) >= 0) {
        wx.builtin = true;
        wx.on = true;
      }
    });
    MODLIST = tmp_m;
  } else if (typeof window != "undefined" && window.MODS) {
    for (var key in window.MODS) {
      var tmp_d = window.MODS[key];
      var errs = mod_validate(tmp_d);
      if (errs.length == 0)
        MODLIST.push({
          id: "file_" + key,
          name: tmp_d.name || key,
          on: true,
          data: tmp_d,
          src: "file",
          builtin: key == "starter_structures",
        });
    }
    mods_save();
  }
  mods_load_folders();
}

function mods_load_folders() {
  if (typeof fetch != "function") {
    mods_inject_folders();
    return;
  }
  MODS_FOLDER_PENDING = true;
  try {
    fetch("mods/mods.json")
      .then((res) => {
        if (!res || !res.ok) throw new Error("mods.json unavailable");
        return res.json();
      })
      .then((list) => {
        var names = list;
        if (names && !Array.isArray(names) && names.mods) names = names.mods;
        if (!Array.isArray(names)) throw new Error("mods.json malformed");
        names.forEach((folder_name) => {
          if (typeof folder_name == "string") mods_fetch_folder(folder_name);
        });
        MODS_FOLDER_PENDING = false;
      })
      .catch(() => {
        MODS_FOLDER_PENDING = false;
        mods_inject_folders();
      });
  } catch (err) {
    MODS_FOLDER_PENDING = false;
    mods_inject_folders();
  }
}

function mods_fetch_folder(folder_name) {
  try {
    fetch("mods/" + folder_name + "/mod.json")
      .then((res) => {
        if (!res || !res.ok) throw new Error("mod.json unavailable");
        return res.json();
      })
      .then((data) => {
        mod_register(folder_name, data, MOD_FOLDER_FALLBACK.indexOf(folder_name) >= 0);
      })
      .catch(() => {});
  } catch (err) {}
}

function mods_inject_folders() {
  if (typeof document == "undefined" || !document || !document.head || !document.createElement) return;
  MOD_FOLDER_FALLBACK.forEach((folder_name) => {
    var tag = document.createElement("script");
    tag.src = "mods/" + folder_name + "/mod.js";
    document.head.appendChild(tag);
  });
}

function mod_register(folder_name, data, builtin) {
  if (!folder_name || typeof folder_name != "string") return false;
  var errs = mod_validate(data);
  if (errs.length) return false;
  var mod_id = "file_" + folder_name;
  var is_builtin = !!builtin;
  var existing = null;
  MODLIST.forEach((wx) => {
    if (wx.id == mod_id) existing = wx;
  });
  if (existing) {
    existing.name = data.name || folder_name;
    existing.data = data;
    existing.src = "folder";
    existing.builtin = is_builtin;
    if (is_builtin) existing.on = true;
  } else {
    MODLIST.push({
      id: mod_id,
      name: data.name || folder_name,
      on: true,
      data: data,
      src: "folder",
      builtin: is_builtin,
    });
  }
  if (typeof build_pools == "function") build_pools();
  return true;
}

function mod_validate(tmp_d) {
  var errs = [];
  if (!tmp_d || typeof tmp_d != "object" || Array.isArray(tmp_d))
    return ["mod must be an object"];
  if (tmp_d.enemies && !Array.isArray(tmp_d.enemies))
    errs.push("enemies must be an array");
  if (tmp_d.enemies)
    tmp_d.enemies.forEach((ev, idx) => {
      if (!ev || !ev.name) errs.push("enemies[" + idx + "] needs name");
      if (!ev.danger || typeof ev.danger != "number")
        errs.push("enemies[" + idx + "].danger must be a number");
      if (!ev.hp || typeof ev.hp != "number")
        errs.push("enemies[" + idx + "].hp must be a number");
      if (!ev.atk || typeof ev.atk != "number")
        errs.push("enemies[" + idx + "].atk must be a number");
    });
  if (tmp_d.items && !Array.isArray(tmp_d.items)) errs.push("items must be an array");
  if (tmp_d.items)
    tmp_d.items.forEach((ev, idx) => {
      if (!ev || !ev.name) errs.push("items[" + idx + "] needs name");
      if (["weapon", "armor", "trinket", "use"].indexOf(ev.kind) < 0)
        errs.push("items[" + idx + "].kind must be weapon/armor/trinket/use");
    });
  if (tmp_d.classes && !Array.isArray(tmp_d.classes))
    errs.push("classes must be an array");
  if (tmp_d.classes)
    tmp_d.classes.forEach((ev, idx) => {
      if (!ev || !ev.name || !ev.mods)
        errs.push("classes[" + idx + "] needs name and mods");
    });
  if (tmp_d.origins && !Array.isArray(tmp_d.origins))
    errs.push("origins must be an array");
  if (tmp_d.origins)
    tmp_d.origins.forEach((ev, idx) => {
      if (!ev || !ev.name || !ev.txt)
        errs.push("origins[" + idx + "] needs name and txt");
    });
  if (tmp_d.races && !Array.isArray(tmp_d.races)) errs.push("races must be an array");
  if (tmp_d.races)
    tmp_d.races.forEach((ev, idx) => {
      if (!ev || !ev.name || !ev.id)
        errs.push("races[" + idx + "] needs id and name");
    });
  if (tmp_d.biomes && !Array.isArray(tmp_d.biomes))
    errs.push("biomes must be an array");
  if (tmp_d.biomes)
    tmp_d.biomes.forEach((ev, idx) => {
      if (!ev || !ev.name) errs.push("biomes[" + idx + "] needs name");
      if (["fan", "grim", "sys"].indexOf(ev.flav) < 0)
        errs.push("biomes[" + idx + "].flav must be fan/grim/sys");
    });
  if (tmp_d.events && !Array.isArray(tmp_d.events))
    errs.push("events must be an array");
  if (tmp_d.events)
    tmp_d.events.forEach((ev, idx) => {
      if (!ev || !ev.txt || !Array.isArray(ev.opts) || !ev.opts.length)
        errs.push("events[" + idx + "] needs txt and opts array");
    });
  if (tmp_d.names && typeof tmp_d.names != "object")
    errs.push("names must be an object");
  if (tmp_d.structures && !Array.isArray(tmp_d.structures))
    errs.push("structures must be an array");
  if (tmp_d.structures)
    tmp_d.structures.forEach((ev, idx) => {
      if (!ev || !ev.name) errs.push("structures[" + idx + "] needs name");
      if (!Array.isArray(ev.rows) || !ev.rows.length) {
        errs.push("structures[" + idx + "] needs rows (array of strings)");
        return;
      }
      ev.rows.forEach((row, ry) => {
        if (typeof row != "string") errs.push("structures[" + idx + "].rows[" + ry + "] must be a string");
      });
      if (ev.pal && typeof ev.pal != "object") errs.push("structures[" + idx + "].pal must be an object");
      if (ev.pal)
        for (var sym in ev.pal) {
          var ch = ev.pal[sym];
          if (ch != null && ch != "" && !DATA.tile_idx[ch])
            errs.push("structures[" + idx + "].pal." + sym + " maps to unknown tile '" + ch + "'");
        }
      if (ev.spawn) {
        if (typeof ev.spawn != "object") errs.push("structures[" + idx + "].spawn must be an object");
        else {
          if (ev.spawn.chance != null && (typeof ev.spawn.chance != "number" || ev.spawn.chance <= 0 || ev.spawn.chance > 0.5))
            errs.push("structures[" + idx + "].spawn.chance must be 0 < n <= 0.5");
          var wheres = ["wild", "coast", "forest", "hills", "snow", "sand", "ash", "marsh"];
          if (ev.spawn.where != null && wheres.indexOf(ev.spawn.where) < 0)
            errs.push("structures[" + idx + "].spawn.where must be " + wheres.join("/"));
          if (ev.spawn.loot != null && (typeof ev.spawn.loot != "number" || ev.spawn.loot < 1 || ev.spawn.loot > 6))
            errs.push("structures[" + idx + "].spawn.loot must be 1..6");
        }
      }
    });
  return errs;
}

function mod_add(name, data) {
  var errs = mod_validate(data);
  if (errs.length) return errs;
  MODLIST.push({
    id: "mod_" + Date.now(),
    name: name || data.name || "Unnamed Mod",
    on: true,
    data: data,
    src: "user",
  });
  mods_save();
  build_pools();
  ach_earn("mod1");
  return [];
}

function mod_toggle(id) {
  var tmp_m = MODLIST.find((wx) => wx.id == id);
  if (!tmp_m) return;
  tmp_m.on = !tmp_m.on;
  mods_save();
  build_pools();
}

function mod_remove(id) {
  MODLIST = MODLIST.filter((wx) => wx.id != id);
  mods_save();
  build_pools();
}
