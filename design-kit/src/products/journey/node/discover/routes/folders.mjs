// Shared by the folder-based route readers: a file's folder path as an app address.
// "(group)" folders drop out, "[id]" / "[id=matcher]" / "[[id]]" become ":id", "[...rest]" becomes "*", a last "index"
// names its folder. Not addresses (undefined): files in "_private", "@slot" or "(.)intercepting" folders.
import { relative, sep } from 'node:path';

export const addressOfFolders = (root, file, { fileIsSegment = false } = {}) => {
  const parts = relative(root, file).split(sep);
  const last = parts.pop().replace(/\.\w+$/, '');
  if (fileIsSegment && last !== 'index') parts.push(last);
  if (parts.some((p) => /^(_|@)/.test(p) || /^\(\.+\)/.test(p))) return undefined;
  const kept = parts
    .filter((p) => !/^\(.*\)$/.test(p))
    .map((p) => p.replace(/^\[\[?\.\.\.[^\]]+\]\]?$/, '*').replace(/^\[\[([^\]=]+)(=\w+)?\]\]$/, ':$1').replace(/^\[([^\]=]+)(=\w+)?\]$/, ':$1'));
  return `/${kept.join('/')}`;
};
