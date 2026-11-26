var VFS = {
  mode: "ls",
  root: null,
  label: "",
  ready: false,
  chain: Promise.resolve(),
};

function vfs_idb() {
  if (VFS._db) return Promise.resolve(VFS._db);
  if (typeof indexedDB == "undefined" || !indexedDB) return Promise.resolve(null);
  return new Promise((res) => {
    var rq;
    try {
      rq = indexedDB.open("uw_vfs", 1);
    } catch (tmp_err) {
      res(null);
      return;
    }
    rq.onupgradeneeded = () => {
      var db = rq.result;
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files");
      if (!db.objectStoreNames.contains("handles")) db.createObjectStore("handles");
    };
    rq.onsuccess = () => {
      VFS._db = rq.result;
      res(VFS._db);
    };
    rq.onerror = () => res(null);
    rq.onblocked = () => res(null);
  });
}

function vfs_idb_op(store, op, key, val) {
  return vfs_idb().then((db) => {
    if (!db) return null;
    return new Promise((res) => {
      var tx = db.transaction(store, op == "get" || op == "keys" ? "readonly" : "readwrite");
      var st = tx.objectStore(store);
      var rq = null;
      if (op == "get") rq = st.get(key);
      else if (op == "keys") rq = st.getAllKeys();
      else if (op == "del") rq = st.delete(key);
      else rq = st.put(val, key);
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
    });
  });
}

function vfs_supported() {
  return typeof window != "undefined" && typeof window.showDirectoryPicker == "function";
}

function vfs_split(path) {
  var idx = path.lastIndexOf("/");
  if (idx < 0) return { dir: "", name: path };
  return { dir: path.slice(0, idx), name: path.slice(idx + 1) };
}

function vfs_sub(dir) {
  if (!dir) return Promise.resolve(VFS.root);
  var parts = dir.split("/");
  return parts.reduce((tmp_p, name) => tmp_p.then((tmp_d) => (tmp_d ? tmp_d.getDirectoryHandle(name, { create: true }) : null)), Promise.resolve(VFS.root)).catch(() => null);
}

function vfs_fs_write(path, text) {
  var sp = vfs_split(path);
  return vfs_sub(sp.dir).then((tmp_d) => {
    if (!tmp_d) return null;
    return tmp_d.getFileHandle(sp.name, { create: true }).then((fh) => fh.createWritable().then((tmp_w) => tmp_w.write(text).then(() => tmp_w.close())));
  });
}

function vfs_fs_read(path) {
  var sp = vfs_split(path);
  return vfs_sub(sp.dir).then((tmp_d) => {
    if (!tmp_d) return null;
    return tmp_d.getFileHandle(sp.name)
      .then((fh) => fh.getFile())
      .then((tmp_f) => tmp_f.text())
      .catch(() => null);
  });
}

function vfs_fs_del(path) {
  var sp = vfs_split(path);
  return vfs_sub(sp.dir).then((tmp_d) => {
    if (!tmp_d) return null;
    return tmp_d.removeEntry(sp.name).catch(() => null);
  });
}

function vfs_fs_list(dir) {
  return vfs_sub(dir).then((tmp_d) => {
    if (!tmp_d) return [];
    var out = [];
    var it = tmp_d.values();
    var step = () =>
      it.next().then((tmp_r) => {
        if (tmp_r.done) return out;
        out.push(tmp_r.value.name + (tmp_r.value.kind == "directory" ? "/" : ""));
        return step();
      });
    return step().catch(() => out);
  });
}

function vfs_enqueue(fn) {
  VFS.chain = VFS.chain.then(fn).catch(() => null);
  return VFS.chain;
}

function vfs_ls_idb_put(key, text) {
  return vfs_idb_op("files", "put", key, text);
}

function vfs_ls_idb_get(key) {
  return vfs_idb_op("files", "get", key).then((val) => (val == null ? null : val));
}

function vfs_write(path, data) {
  var text = "";
  try {
    text = JSON.stringify(data);
  } catch (err) {
    return Promise.resolve(null);
  }
  return vfs_enqueue(() => {
    if (VFS.mode == "fs") return vfs_fs_write(path, text);
    if (VFS.mode == "idb") return vfs_idb_op("files", "put", path, text);
    var wrote = false;
    try {
      localStorage.setItem(path, text);
      wrote = true;
    } catch (err) {
      wrote = false;
    }
    if (!wrote) return vfs_ls_idb_put(path, text);
    return Promise.resolve(null);
  });
}

function vfs_read(path) {
  return vfs_enqueue(() => {
    if (VFS.mode == "fs") return vfs_fs_read(path);
    if (VFS.mode == "idb") return vfs_idb_op("files", "get", path).then((val) => (val == null ? null : val));
    var raw = null;
    try {
      raw = localStorage.getItem(path);
      if (raw == null) raw = localStorage.getItem("UW_file_" + path);
    } catch (err) {}
    if (raw == null) return vfs_ls_idb_get(path);
    return Promise.resolve(raw);
  }).then((raw) => {
    if (raw == null || typeof raw != "string") return null;
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  });
}

function vfs_del(path) {
  return vfs_enqueue(() => {
    if (VFS.mode == "fs") return vfs_fs_del(path);
    var legacy = typeof VFS_LEGACY == "string" ? VFS_LEGACY : "UW_file_";
    var del_paths = [path, legacy + path];
    del_paths.forEach((tmp_p) => {
      try {
        localStorage.removeItem(tmp_p);
      } catch (err) {}
    });
    var dels = del_paths.map((tmp_p) => vfs_idb_op("files", "del", tmp_p));
    return Promise.all(dels);
  });
}

function vfs_rmdir(dir) {
  if (VFS.mode != "fs" || !dir) return Promise.resolve(null);
  return vfs_enqueue(() =>
    vfs_sub(dir)
      .then((tmp_d) => {
        if (!tmp_d) return null;
        return vfs_sub("saves").then((tmp_p) => {
          if (!tmp_p) return null;
          return tmp_p.removeEntry(dir.split("/").pop()).catch(() => null);
        });
      })
      .catch(() => null),
  );
}

function vfs_list(dir) {
  return vfs_enqueue(() => {
    if (VFS.mode == "fs") return vfs_fs_list(dir);
    if (VFS.mode == "idb")
      return vfs_idb_op("files", "keys").then((keys) => {
        var out = [];
        (keys || []).forEach((key) => {
          if (key.indexOf(dir + "/") == 0) out.push(key.slice(dir.length + 1));
        });
        return out;
      });
    var out = [];
    try {
      for (var idx = 0; idx < localStorage.length; idx++) {
        var key = localStorage.key(idx);
        if (key.indexOf(dir + "/") == 0)
          out.push(key.slice((dir + "/").length));
        else if (key.indexOf("UW_file_" + dir + "/") == 0)
          out.push(key.slice(("UW_file_" + dir + "/").length));
      }
    } catch (err) {}
    return vfs_idb_op("files", "keys").then((keys) => {
      (keys || []).forEach((key) => {
        if (key.indexOf(dir + "/") != 0) return;
        var nm = key.slice(dir.length + 1);
        if (out.indexOf(nm) < 0) out.push(nm);
      });
      return out;
    });
  });
}

function vfs_pick_root() {
  if (!vfs_supported()) return Promise.resolve(false);
  return window
    .showDirectoryPicker({ id: "uw-root", mode: "readwrite", startIn: "documents" })
    .then((hero_ent) => vfs_use_root(hero_ent, true))
    .catch(() => false);
}

function vfs_use_root(handle, save) {
  VFS.root = handle;
  VFS.mode = "fs";
  VFS.label = handle.name || "folder";
  return vfs_idb_op("handles", "put", "root", handle).then(() => {
    if (save) return vfs_write("saves/.savefolder", { made: Date.now() });
    return null;
  });
}

function vfs_unlink() {
  VFS.root = null;
  VFS.mode = "ls";
  VFS.label = "";
  return vfs_idb_op("handles", "del", "root").then(() => {
    if (typeof indexedDB != "undefined" && indexedDB && VFS._db) {
      try {
        indexedDB.deleteDatabase("uw_vfs");
        VFS._db = null;
      } catch (err) {}
    }
  });
}

function vfs_init() {
  return vfs_idb_op("handles", "get", "root").then((hero_ent) => {
    if (!hero_ent || !hero_ent.queryPermission) return "ls";
    return hero_ent.queryPermission({ mode: "readwrite" }).then((val) => {
      if (val == "granted") return vfs_use_root(hero_ent, false).then(() => "fs");
      if (val != "prompt") return "ls";
      return hero_ent.requestPermission({ mode: "readwrite" }).then((v2) => {
        if (v2 != "granted") return "ls";
        return vfs_use_root(hero_ent, false).then(() => "fs");
      }).catch(() => "ls");
    });
  }).catch(() => "ls").then((mob_ent) => {
    VFS.ready = true;
    VFS.mode = mob_ent;
    return mob_ent;
  });
}

function vfs_retry_init() {
  if (!vfs_supported() || VFS.mode == "fs") return Promise.resolve(false);
  return vfs_idb_op("handles", "get", "root")
    .then((hero_ent) => {
      if (!hero_ent || !hero_ent.queryPermission) return false;
      return hero_ent.queryPermission({ mode: "readwrite" }).then((val) => {
        if (val == "granted") return vfs_use_root(hero_ent, false).then(() => true);
        if (val != "prompt") return false;
        return hero_ent.requestPermission({ mode: "readwrite" }).then((v2) => {
          if (v2 != "granted") return false;
          return vfs_use_root(hero_ent, false).then(() => true);
        }).catch(() => false);
      });
    })
    .catch(() => false)
    .then((ok) => {
      if (ok && typeof vfs_push_all == "function") vfs_push_all();
      return ok;
    });
}

function vfs_status() {
  return { mode: VFS.mode, label: VFS.label, supported: vfs_supported() };
}
