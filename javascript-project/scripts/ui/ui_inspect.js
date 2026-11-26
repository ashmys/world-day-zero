function build_menu() {
  if (!STATE || STATE.phase != "play") return;
  var hero_ent = hero();
  var body = elv("div");
  body.appendChild(
    elv(
      "div",
      "mini",
      "Pick what to raise, then tap a tile next to you. Far tiles auto-walk you there first — the build finishes on arrival.",
    ),
  );
  DATA.builds.forEach((tmp_b) => {
    var cost = [];
    var ok = true;
    for (var nm in tmp_b.cost) {
      cost.push(tmp_b.cost[nm] + " " + nm);
      if (count_mat(hero_ent, nm) < tmp_b.cost[nm]) ok = false;
    }
    var row = elv("div", "li");
    var head = elv("div", "row");
    head.appendChild(icon_el(tmp_b.icon, 16));
    var nm_el = elv("div", "nm", tmp_b.name);
    head.appendChild(nm_el);
    head.appendChild(elv("span", "sp"));
    var bt = elv("button", ok ? "pri" : null, ok ? "Build" : "Missing mats");
    bt.disabled = !ok;
    bt.onclick = () => {
      close_modal();
      build_begin(tmp_b.id);
    };
    head.appendChild(bt);
    row.appendChild(head);
    row.appendChild(elv("div", "ds", tmp_b.desc + " Costs " + cost.join(" + ") + "."));
    body.appendChild(row);
  });
  modal("Build", body, [{ t: "Close", pri: 1 }]);
}

function bld_chip_show(def) {
  if (typeof document == "undefined") return;
  bld_chip_hide();
  var bar = elv("div", "tgtchip");
  bar.id = "bldchip";
  bar.appendChild(elv("span", null, "Building " + def.name + " — tap a tile"));
  var cx = elv("button", "pbtn", "Cancel");
  cx.onclick = () => build_cancel("Build cancelled.");
  bar.appendChild(cx);
  var elm = document.getElementById("game");
  if (elm) elm.appendChild(bar);
}

function bld_chip_hide() {
  if (typeof document == "undefined") return;
  var old = document.getElementById("bldchip");
  if (old) old.remove();
}

function ins_row(body, label, val) {
  var elm = elv("div", "kv");
  elm.appendChild(elv("span", null, label));
  elm.appendChild(elv("b", null, String(val)));
  body.appendChild(elm);
  return elm;
}

function ins_btns(body, defs) {
  var row = elv("div", "row");
  defs.forEach((tmp_d) => {
    var elm = elv("button", tmp_d.pri ? "pri" : null, tmp_d.t);
    elm.onclick = () => {
      close_modal();
      tmp_d.fn();
    };
    row.appendChild(elm);
  });
  body.appendChild(row);
}

function ins_portrait(body, icon, col, name, sub, pic_el) {
  var head = elv("div", "inshead");
  var pic = elv("div", "inspic");
  if (pic_el) pic.appendChild(pic_el);
  else pic.appendChild(icon_el(icon, 44, col || "var(--gold)"));
  head.appendChild(pic);
  var tx = elv("div", "instx");
  tx.appendChild(elv("div", "nm", name));
  if (sub) tx.appendChild(elv("div", "ds", sub));
  head.appendChild(tx);
  body.appendChild(head);
  return head;
}

function ins_tile_pic(wx, wy, ch) {
  var cv = elv("canvas");
  cv.width = 48;
  cv.height = 48;
  var c2 = cv.getContext("2d");
  var off_x = (wx % 8) * 6;
  var off_y = (wy % 8) * 6;
  c2.save();
  c2.translate(-off_x, -off_y);
  try {
    tile_tex(c2, ch, wx, wy, off_x, off_y, 48, DATA.tile_idx[ch]);
  } catch (err) {}
  c2.restore();
  return cv;
}

function ent_job_line(ent) {
  var job = job_of(ent);
  var jd = DATA.jobs[job];
  if (!jd) return "none";
  return jd.name + " (" + jd.skill.name + ")";
}

function ins_stats_toggle(body, fill_rows) {
  var box = elv("div", "instats");
  box.style.display = "none";
  fill_rows(box);
  var st_btn = elv("button", null, "Stats");
  st_btn.onclick = () => {
    var open = box.style.display != "none";
    box.style.display = open ? "none" : "";
    st_btn.textContent = open ? "Stats" : "Hide stats";
  };
  var bar = elv("div", "row");
  bar.appendChild(elv("span", "sp"));
  bar.appendChild(st_btn);
  body.appendChild(bar);
  body.appendChild(box);
  return box;
}

function inspect_tile(wx, wy) {
  if (!STATE || STATE.phase != "play") return;
  var hero_ent = STATE.hero;
  var dist_val = dist(wx, wy, hero_ent.pos.x, hero_ent.pos.y);
  var seen = seen_at(wx, wy);
  var vis = VIS.get(wx + "," + wy);
  var body = elv("div");
  var ch = tile_at(wx, wy);
  var tile_ent = DATA.tile_idx[ch];
  var tile_pic = seen ? ins_tile_pic(wx, wy, ch) : null;
  ins_portrait(
    body,
    DATA.tile_inspect[ch] || DATA.tile_icon[ch] || "map",
    tile_ent ? tile_ent.ink : "#888",
    "Tile " + wx + ", " + wy + " — " + (tile_ent ? tile_ent.name : "unknown"),
    desc_tile(ch) + " · Distance " + dist_val + " · danger " + Math.round(danger_at(wx, wy)) + (seen ? "" : " · unexplored"),
    tile_pic,
  );
  var tacts = [];
  if (dist_val == 0) {
    if (ch == "p" || ch == "P" || ch == "r" || ch == "d" || ch == "E" || ch == "W" || ch == "D" || ch == "c" || ch == "v")
      tacts.push({
        t: "Interact",
        fn: () => {
          player_act("interact");
        },
      });
    tacts.push({
      t: "Wait 1 turn",
      fn: () => {
        player_act("wait");
      },
    });
  } else if (dist_val == 1 && tile_interactable(wx, wy) && !ground_at(wx, wy)) {
    var verb_lbl = "Interact";
    if (ch == "D") verb_lbl = door_state_closed(wx, wy) ? "Open the door" : "Close the door";
    if (ch == "W") verb_lbl = "Drink from the well";
    if (ch == "c") verb_lbl = STATE.hero.bag.some((wx3) => wx3 && wx3.raw) ? "Cook over the campfire" : "Warm hands";
    tacts.push({
      t: verb_lbl,
      pri: 1,
      fn: () => {
        stop_walk();
        if (interact_at(wx, wy)) {
          end_turn();
          refresh();
        }
      },
    });
    if (ch == "c")
      tacts.push({
        t: "Open campfire items",
        fn: () => {
          close_all_modals();
          container_open(wx, wy, "campfire");
        },
      });
    tacts.push({
      t: "Auto-walk here",
      fn: () => {
        start_walk(wx, wy);
      },
    });
  } else {
    tacts.push({
      t: "Auto-walk here",
      pri: 1,
      fn: () => {
        start_walk(wx, wy);
      },
    });
  }
  if (tacts.length) ins_btns(body, tacts);
  if (wx == hero_ent.pos.x && wy == hero_ent.pos.y) {
    var pd = calc_derived(hero_ent);
    var pb = elv("div", "li");
    ins_portrait(pb, hero_ent.icon || "comp", "var(--gold)", "You — " + hero_ent.name, "Level " + hero_ent.lvl + " · tap rows below or open the stats panel");
    ins_row(pb, "HP", Math.max(0, hero_ent.hp) + "/" + pd.hp_max);
    ins_row(pb, "MP", hero_ent.mp + "/" + pd.mp_max);
    ins_row(pb, "Stamina", Math.round(hero_ent.stam || 0) + "/" + pd.stam_max);
    ins_row(pb, "Carrying", fmt_kg(bag_weight(hero_ent)) + " of " + fmt_kg(carry_caps(hero_ent).w));
    ins_row(pb, "Hunger", Math.round(hero_ent.feed == null ? 90 : hero_ent.feed) + "/100");
    ins_row(pb, "Thirst", Math.round(hero_ent.hydr == null ? 90 : hero_ent.hydr) + "/100");
    ins_row(pb, "Gold", hero_ent.gold + " coins");
    ins_btns(pb, [
      {
        t: "Open stats panel",
        pri: 1,
        fn: () => {
          close_all_modals();
          panel_sheet("hero");
        },
      },
      {
        t: "Open inventory",
        fn: () => {
          close_all_modals();
          UI.equip_tab = "inv";
          panel_sheet("equip");
        },
      },
      {
        t: "Wait 1 turn",
        fn: () => {
          player_act("wait");
        },
      },
    ]);
    body.appendChild(pb);
  }
  var mob_ent = mob_at(wx, wy);
  if (mob_ent && (vis || mob_ent.mark > 0)) {
    var mb = elv("div", "li");
    ins_portrait(
      mb,
      mob_icon(mob_ent.name),
      ent_base_color(mob_ent),
      mob_ent.name,
      desc_mob(mob_ent),
    );
    ins_stats_toggle(mb, (box) => {
      ins_row(box, "HP", Math.max(0, mob_ent.hp) + "/" + mob_ent.hp_max);
      ins_row(box, "Attack", mob_ent.atk);
      ins_row(box, "Defense", mob_ent.def);
      ins_row(box, "Crit rating", ent_crit_rating(mob_ent));
      ins_row(box, "Dodge rating", ent_dodge_rating(mob_ent));
      ins_row(box, "Sex", mob_ent.sex || "unknown");
      ins_row(box, "Age", age_text(mob_ent));
      ins_row(box, "Faction", fac_label(mob_ent.fac) + " (" + stance_desc(stance(mob_ent.fac, "player")) + ")");
      box.appendChild(elv("div", "ds", desc_fac(mob_ent.fac)));
      ins_row(box, "Class", ent_job_line(mob_ent));
      ins_row(box, "Danger tier", mob_ent.danger);
      if (mob_ent.range > 0) ins_row(box, "Ranged", "range " + mob_ent.range + " · ammo " + (mob_ent.ammo || 0));
      if (mob_ent.inv && mob_ent.inv.length) ins_row(box, "Pack", mob_ent.inv.map((wx_2) => wx_2.name + (wx_2.n ? " x" + wx_2.n : "")).join(", "));
      if (mob_ent.stun > 0) ins_row(box, "Stunned", mob_ent.stun + " turns");
      if (mob_ent.pois) ins_row(box, "Poisoned", mob_ent.pois.t + " turns");
    });
    var acts = [];
    if (dist_val <= 1)
      acts.push({
        t: "Attack",
        pri: 1,
        fn: () => {
          swing(mob_ent);
          end_turn();
          refresh();
        },
      });
    if (stance(mob_ent.fac, "player") >= 0)
      acts.push({
        t: "Swap places",
        fn: () => {
          stop_walk();
          player_act("swap", mob_ent.x - hero_ent.pos.x, mob_ent.y - hero_ent.pos.y);
        },
      });
    else
      acts.push({
        t: "Auto-walk here",
        fn: () => {
          start_walk(wx, wy);
        },
      });
    if (seen)
      acts.push({
        t: "Mark",
        fn: () => {
          mob_ent.mark = 10;
          refresh();
        },
      });
    ins_btns(mb, acts);
    body.appendChild(mb);
  }
  var npc_ent = npc_at(wx, wy);
  if (npc_ent && vis) {
    var nb = elv("div", "li");
    ins_portrait(
      nb,
      DATA.npc_icon[npc_ent.role] || "comp",
      ent_base_color(npc_ent),
      npc_ent.name,
      desc_npc(npc_ent),
    );
    ins_stats_toggle(nb, (box) => {
      ins_row(box, "Faction", fac_label(npc_ent.fac) + " (" + stance_desc(stance(npc_ent.fac, "player")) + ")");
      box.appendChild(elv("div", "ds", desc_fac(npc_ent.fac)));
      ins_row(box, "Role", npc_ent.role);
      ins_row(box, "Sex", npc_ent.sex || "unknown");
      ins_row(box, "Age", age_text(npc_ent));
      ins_row(box, "Class", ent_job_line(npc_ent));
      ins_row(box, "HP", Math.max(0, npc_ent.hp == null ? 1 : npc_ent.hp) + "/" + (npc_ent.hp_max || 1));
      ins_row(box, "Crit rating", ent_crit_rating(npc_ent));
      ins_row(box, "Dodge rating", ent_dodge_rating(npc_ent));
      if (npc_ent.inv && npc_ent.inv.length) ins_row(box, "Pack", npc_ent.inv.map((wx_2) => wx_2.name + (wx_2.n ? " x" + wx_2.n : "")).join(", "));
    });
    var nacts = [];
    if (dist_val <= 1) {
      if (stance(npc_ent.fac, "player") < 0 || npc_ent.player_aggressor)
        nacts.push({
          t: "Attack",
          pri: 1,
          fn: () => {
            swing_npc(npc_ent);
            end_turn();
            refresh();
          },
        });
      else
        nacts.push({
          t: "Interact",
          pri: 1,
          fn: () => {
            interact_npc(npc_ent);
            refresh();
          },
        });
      if (stance(npc_ent.fac, "player") >= 0 && typeof trade_open == "function")
        nacts.push({
          t: "Trade",
          fn: () => {
            close_all_modals();
            trade_open(npc_ent);
          },
        });
      if (stance(npc_ent.fac, "player") >= 0)
        nacts.push({
          t: "Swap places",
          fn: () => {
            stop_walk();
            player_act("swap", npc_ent.x - hero_ent.pos.x, npc_ent.y - hero_ent.pos.y);
          },
        });
    } else
      nacts.push({
        t: "Auto-walk here",
        fn: () => {
          start_walk(wx, wy);
        },
      });
    ins_btns(nb, nacts);
    body.appendChild(nb);
  }
  var tmp_g = seen ? ground_at(wx, wy) : null;
  if (tmp_g) {
    var gb = elv("div", "li");
    var gname = "gold x" + tmp_g.n;
    if (tmp_g.kind == "item" || tmp_g.kind == "plant") gname = tmp_g.it.name;
    if (tmp_g.kind == "chest") gname = "Chest: " + tmp_g.it.name;
    ins_portrait(
      gb,
      tmp_g.it ? item_icon(tmp_g.it) : DATA.ground_icon[tmp_g.kind] || "pack",
      "#ffd76b",
      "On the ground: " + gname,
      tmp_g.it ? desc_item(tmp_g.it) : "Loose coins scattered on the ground.",
    );
    if (tmp_g.it) gb.appendChild(elv("div", "ds", item_stats(tmp_g.it)));
    var gacts = [];
    if (dist_val == 0)
      gacts.push({
        t: "Open ground items",
        pri: 1,
        fn: () => {
          close_all_modals();
          container_open(wx, wy, "ground");
        },
      });
    else
      gacts.push({
        t: "Walk and pick up",
        fn: () => {
          start_walk(wx, wy);
          if (MAP.walk) MAP.walk.then_pick = 1;
        },
      });
    ins_btns(gb, gacts);
    body.appendChild(gb);
  }
  var ws = seen ? work_site(wx, wy) : null;
  if (ws) {
    var ob = elv("div", "li");
    ins_portrait(ob, ws.icon, "#c9b28a", ws.name, ws.kind == "obj" ? DATA.objs[ws.o.k].desc : "Part of the terrain. Break it down with the right tool.");
    ins_row(ob, "Condition", Math.max(0, ws.hp - ws.dmg) + "/" + ws.hp);
    var wacts = [];
    if (dist_val <= 1) {
      var lock_owner =
        ws.kind == "obj" && ws.o.k == "chest" && typeof town_chest_owner_at == "function"
          ? town_chest_owner_at(extra_obj_key(wx, wy))
          : null;
      if (ws.tool == null && lock_owner) {
        wacts.push({
          t: "Locked",
          fn: () => {
            log(lock_owner.name + " keeps this chest locked — the key hangs at their belt.", "warn");
            refresh();
          },
        });
      } else if (ws.tool == null) {
        var verb_txt = ws.verb || "use";
        wacts.push({
          t: verb_txt.charAt(0).toUpperCase() + verb_txt.slice(1) + " " + ws.name,
          pri: 1,
          fn: () => {
            work_tile(wx, wy, true);
            refresh();
          },
        });
      } else {
        var tool_ok = !!work_tool_for(STATE.hero, ws.tool, true);
        if (tool_ok)
          wacts.push({
            t: ws.verb.charAt(0).toUpperCase() + ws.verb.slice(1) + " (" + work_tool_name(ws.tool) + ")",
            pri: 1,
            fn: () => {
              work_tile(wx, wy, false, true);
              refresh();
            },
          });
        else
          wacts.push({
            t: "Needs a " + work_tool_name(ws.tool),
            fn: () => {},
          });
        if (ws.verb && verb_interacts(ws.verb)) {
          var use_pri = null;
          if (!tool_ok) use_pri = "pri";
          wacts.push({
            t: ws.verb.charAt(0).toUpperCase() + ws.verb.slice(1) + " " + ws.name,
            pri: use_pri,
            fn: () => {
              work_tile(wx, wy, true);
              refresh();
            },
          });
        }
      }
    }
    if (wacts.length) ins_btns(ob, wacts);
    body.appendChild(ob);
  }
  if (seen && dist_val <= 1 && ch == "A") {
    var cab = elv("div", "li");
    ins_btns(cab, [
      {
        t: "Climb down",
        pri: 1,
        fn: () => {
          close_all_modals();
          player_act("interact");
        },
      },
    ]);
    body.appendChild(cab);
  }
  if (seen && dist_val <= 1 && ch == "Y") {
    var cub = elv("div", "li");
    ins_btns(cub, [
      {
        t: "Climb up",
        pri: 1,
        fn: () => {
          close_all_modals();
          player_act("interact");
        },
      },
    ]);
    body.appendChild(cub);
  }
  modal("Inspect tile", body, [{ t: "Close", pri: 1 }]);
}
