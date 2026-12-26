/** The gear table, with what each wheel does in plain words and its size and weight taken off the solid model. */
import table from "../../public/data/gears.json";
import kernel from "../assets/cad-parts.json";
import { TRAINS } from "../../src/ui/inspector";

export interface Gear { id: string; teeth: number; arbor: string; module: number; z: number; thick: number; status: string }
export const GEARS = table.gears as unknown as Gear[];
export const MESHES = table.meshes as [string, string][];
export const gear = (id: string) => GEARS.find((g) => g.id === id);
export const FOUND = GEARS.filter((g) => g.status === "surviving").map((g) => g.id);

/** Outside diameter and thickness in mm and weight in grams, from the solid (CAD) copy of the machine; bronze taken at 8.8 g/cm3. */
export const size = (id: string): { grams: number; across: number; thick: number } | undefined => (kernel as Record<string, { grams: number; across: number; thick: number }>)[id];

const JOB: Record<string, string> = {
  "Input": "Takes the turn of the hand to the main wheel, which goes round once a year.",
  "Sidereal Moon": "Carries the Moon round the zodiac 254 times in 19 years.",
  "Lunar anomaly": "Makes the Moon speed up and slow down through the month.",
  "Apsides carrier": "Turns the Moon's fast spot slowly round the zodiac, once in 8.88 years.",
  "Metonic": "Drives the 19-year calendar on the upper back dial.",
  "Games": "Counts the four-year cycle of the games, Olympia among them.",
  "Callippic": "Counts four 19-year cycles, 76 years. An inscription names the cycle, but nothing of this dial was found.",
  "Saros": "Drives the 223-month eclipse spiral.",
  "Exeligmos": "Counts three eclipse cycles, to fix the hour.",
  "Phase ball": "Turns the little half-black ball that shows the Moon's phase.",
  "Nodes (Dragon hand)": "Turns the Dragon Hand, which points to where eclipses can happen. The hand is a suggestion of the 2021 team: nothing of it survives.",
  "Mercury": "Moves Mercury, loops included.",
  "Venus": "Moves Venus, loops included.",
  "True Sun": "Gives the Sun its slightly uneven year.",
  "Mars": "Moves Mars, loops included.",
  "Jupiter": "Moves Jupiter, loops included.",
  "Saturn": "Moves Saturn, loops included.",
};
export const TRAIN_NAMES: Record<string, string> = {
  "Input": "The year: main wheel", "Sidereal Moon": "The Moon's month", "Lunar anomaly": "The Moon's pin and slot", "Apsides carrier": "Turntable for the pin and slot",
  "Metonic": "19-year calendar", "Games": "Games dial", "Callippic": "76-year dial", "Saros": "Eclipse spiral", "Exeligmos": "Eclipse hour dial", "Phase ball": "Moon phase",
  "Nodes (Dragon hand)": "Eclipse season hand", "Mercury": "Mercury", "Venus": "Venus", "True Sun": "Sun", "Mars": "Mars", "Jupiter": "Jupiter", "Saturn": "Saturn",
};
export const job = (train: string): string => JOB[train];
/** What the paper says of a wheel that is more than its train's job. */
const OWN: Record<string, string> = { r1: "Found on its own, in Fragment D. In the 2021 model it moves Venus, loops included.",
  e3: "Carries the Moon's pin and slot slowly round, once in 8.88 years. A foot of the bridge that held those wheels on its back is still there." };
export const jobs = (id: string): string[] => OWN[id] ? [OWN[id]] : TRAINS.filter((t) => t.gears.includes(id)).map((t) => JOB[t.name]);

const FOLLOWERS: Record<string, string> = { mercury_ptr: "Mercury's arm", venus_ptr: "Venus's arm", true_sun_ptr: "The Sun's arm" };
/** The wheels found, and the lettered ones behind them, go by what they do and the name the papers use. The rest have no name, so they go by what they turn. */
const ROLE: [RegExp, string][] = [[/^a1$/, "Crown wheel"], [/^b1$/, "Main wheel"], [/^(b0|q1)$/, "Moon phase wheel"], [/^r1$/, "Venus's wheel"], [/^(e3|m3)$/, "Turntable wheel"], [/^(e4|[f-i]\d)$/, "Eclipse wheel"], [/^(n3|o1)$/, "Games wheel"], [/^([lmnp]\d|cal1)$/, "Calendar wheel"], [/^[b-ek]\d$/, "Moon's wheel"]];
const role = (id: string) => ROLE.find(([r]) => r.test(id))?.[1] ?? "Wheel";
const FAMILY: [RegExp, string][] = [[/^ju64$/, "Mars and Jupiter's wheel"], [/^sa52$/, "The Sun and Saturn's wheel"], [/^fix/, "Fixed wheel"], [/^me/, "Mercury's wheel"], [/^ve/, "Venus's wheel"], [/^su/, "The Sun's wheel"], [/^ma/, "Mars's wheel"], [/^ju/, "Jupiter's wheel"], [/^sa/, "Saturn's wheel"], [/^nod/, "Dragon Hand's wheel"]];
const family = (id: string) => FAMILY.find(([r]) => r.test(id) && gear(id)?.status !== "surviving")?.[1];
export const wheelName = (id: string): string => family(id) ?? `${role(id)}, ${id}`;
export const partName = (id: string): string => FOLLOWERS[id] ?? `${family(id) ?? `${role(id)} ${id}`}, ${gear(id)?.teeth} teeth`;
