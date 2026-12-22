import * as T from "three";
export function decode(raw) {
  const g = new T.BufferGeometry();
  if (!raw?.position || !raw.normal) throw Error("Missing geometry");
  for (const k of ["position", "normal", "uv"]) {
    const value = raw[k];
    if (k === "uv" && value === undefined) continue;
    if (typeof value !== "string" || value.length > 9600000)
      throw Error("Invalid mesh data");
    const array = new Float32Array(
      Uint8Array.from(atob(value), (c) => c.charCodeAt(0)).buffer,
    );
    const width = k === "uv" ? 2 : 3;
    if (
      !array.length ||
      array.length % (width * 3) ||
      !array.every(Number.isFinite) ||
      (k !== "position" && array.length / width !== g.attributes.position.count)
    )
      throw Error("Invalid mesh attribute");
    g.setAttribute(k, new T.BufferAttribute(array, width));
  }
  return g;
}
