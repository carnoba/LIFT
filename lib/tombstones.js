import { readLocal, writeLocal } from "./local-store";

export const TOMBSTONES = {
  routines: "deletedRoutineIds",
  scans: "deletedScanIds",
  chats: "deletedChatIds",
};

export const readTombstones = (key) => new Set(readLocal(key, []));

export const addTombstone = (key, id) => {
  if (!id) return;
  const set = readTombstones(key);
  set.add(id);
  writeLocal(key, [...set]);
};

export const removeTombstone = (key, id) => {
  const set = readTombstones(key);
  set.delete(id);
  writeLocal(key, [...set]);
};

export const isTombstoned = (key, id) => readTombstones(key).has(id);

export const filterTombstoned = (key, list = []) => {
  const set = readTombstones(key);
  return list.filter((item) => !set.has(item.id));
};
