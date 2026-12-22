export function log(tag, msg) {
  console.log(`[${tag}] ${msg}`);
}

export function stepLog(index, total, label) {
  const i = String(index).padStart(2, "0");
  const t = String(total).padStart(2, "0");
  console.log(`[${i}/${t}] ${label}`);
}
