import { ANSI_101 } from "../packages/keybr-keyboard/lib/geometry/ansi_101.ts";
import { KeyShape } from "../packages/keybr-keyboard/lib/keyshape.ts";

export function fingerGuide(key) {
  if (key == null) return null;
  const code = key === " " ? "Space" : "Key" + key.toUpperCase();
  const zones = ANSI_101[code]?.zones;
  if (!zones) return null;
  const hand = KeyShape.handZones.find((zone) => zones.includes(zone));
  const zone = KeyShape.fingerZones.find((zone) => zones.includes(zone));
  if (!hand || !zone) return null;
  const finger = zone.endsWith("Index") ? "index" : zone;
  const name = hand === "left" ? "Left" : "Right";
  return {
    label: finger === "thumb" ? name + " thumb" : `${name} ${finger} finger`,
    id: `${hand}-${finger}`,
  };
}
