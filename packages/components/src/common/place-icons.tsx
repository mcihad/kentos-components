import { createLucideIcon } from "lucide-react";

/*
 * Pictograms of outdoor places that lucide-react does not have, drawn on its
 * grid with its lines, so they stand beside its icons: in a menu, on a button,
 * and as the `icon` of a shape on a MapView.
 *
 *   <MapView layers={[{ id: "saha", label: "Sahalar", shapes: courts, icon: BasketballIcon }]} />
 */

/** Swings on their frame, such as for a playground. */
export const SwingIcon = createLucideIcon("Swing", [
  ["path", { d: "M3 21 7 3h10l4 18", key: "frame" }],
  ["path", { d: "M10 3v12", key: "left" }],
  ["path", { d: "M14 3v12", key: "right" }],
  ["path", { d: "M8.5 15h7", key: "seat" }],
]);

/** A slide with its ladder, such as for a set of play equipment. */
export const SlideIcon = createLucideIcon("Slide", [
  ["path", { d: "M4 21V5a2 2 0 0 1 4 0v16", key: "ladder" }],
  ["path", { d: "M4 11h4", key: "upper" }],
  ["path", { d: "M4 16h4", key: "lower" }],
  ["path", { d: "M8 5c6 1 3 14 13 14", key: "slide" }],
]);

/** A board on its middle, on which two children go up and down. */
export const SeesawIcon = createLucideIcon("Seesaw", [
  ["path", { d: "m2 15 20-6", key: "board" }],
  ["path", { d: "m12 12-4 8h8z", key: "stand" }],
  ["path", { d: "M5 14v-4", key: "left" }],
  ["path", { d: "M19 10V6", key: "right" }],
]);

/** A net to climb. */
export const ClimbingNetIcon = createLucideIcon("ClimbingNet", [
  ["path", { d: "M12 3 2 21h20z", key: "frame" }],
  ["path", { d: "M8.5 9.5h7", key: "upper" }],
  ["path", { d: "M5.5 15h13", key: "lower" }],
  ["path", { d: "m12 3-3 18", key: "left" }],
  ["path", { d: "m12 3 3 18", key: "right" }],
]);

/** A football, for a football pitch. */
export const FootballIcon = createLucideIcon("Football", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "ball" }],
  ["path", { d: "m12 7.5 4.3 3.1-1.7 5H9.4l-1.7-5z", key: "patch" }],
  ["path", { d: "M12 7.5V2", key: "top" }],
  ["path", { d: "m16.3 10.6 5.2-1.7", key: "right" }],
  ["path", { d: "m14.6 15.6 3.2 4.5", key: "lower-right" }],
  ["path", { d: "m9.4 15.6-3.2 4.5", key: "lower-left" }],
  ["path", { d: "M7.7 10.6 2.5 8.9", key: "left" }],
]);

/** A basketball, for a basketball court. */
export const BasketballIcon = createLucideIcon("Basketball", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "ball" }],
  ["path", { d: "M12 2v20", key: "upright" }],
  ["path", { d: "M2 12h20", key: "across" }],
  ["path", { d: "M5 5c4 4 4 10 0 14", key: "left" }],
  ["path", { d: "M19 5c-4 4-4 10 0 14", key: "right" }],
]);

/** A racket with its ball, for a tennis court. */
export const TennisIcon = createLucideIcon("Tennis", [
  ["circle", { cx: "14.5", cy: "8.5", r: "6.5", key: "head" }],
  ["path", { d: "M10 13 3 20", key: "grip" }],
  ["path", { d: "m10.5 7 5.5 7.5", key: "one" }],
  ["path", { d: "m14 2.5 5.5 8", key: "other" }],
  ["circle", { cx: "19", cy: "20", r: "1.5", key: "ball" }],
]);

/** A skateboard, for a skate park. */
export const SkateboardIcon = createLucideIcon("Skateboard", [
  ["path", { d: "M2 8c1 3 2.5 4 5 4h10c2.5 0 4-1 5-4", key: "board" }],
  ["circle", { cx: "7.5", cy: "16", r: "2", key: "front" }],
  ["circle", { cx: "16.5", cy: "16", r: "2", key: "back" }],
]);

/** A bench. */
export const BenchIcon = createLucideIcon("Bench", [
  ["path", { d: "M4 5h16", key: "back" }],
  ["path", { d: "M4 9.5h16", key: "rest" }],
  ["path", { d: "M2 14h20", key: "seat" }],
  ["path", { d: "M5.5 5v14", key: "left" }],
  ["path", { d: "M18.5 5v14", key: "right" }],
]);

/** A table with its benches. */
export const PicnicTableIcon = createLucideIcon("PicnicTable", [
  ["path", { d: "M5 6h14", key: "table" }],
  ["path", { d: "M2 13h20", key: "seat" }],
  ["path", { d: "M8.5 6 5 20", key: "left" }],
  ["path", { d: "M15.5 6 19 20", key: "right" }],
]);

/** A roof on posts to sit under. */
export const GazeboIcon = createLucideIcon("Gazebo", [
  ["path", { d: "M2 10 12 3l10 7z", key: "roof" }],
  ["path", { d: "M5 10v11", key: "left" }],
  ["path", { d: "M19 10v11", key: "right" }],
  ["path", { d: "M9 21v-5h6v5", key: "bench" }],
]);

/** A mast with lights that shine on a pitch or a square. */
export const FloodlightIcon = createLucideIcon("Floodlight", [
  ["path", { d: "M6 3h12v6H6z", key: "head" }],
  ["path", { d: "M12 3v18", key: "mast" }],
  ["path", { d: "M8 21h8", key: "foot" }],
  ["path", { d: "m4 12-2 2", key: "left" }],
  ["path", { d: "m20 12 2 2", key: "right" }],
]);

/** A light in the ground. */
export const GroundLightIcon = createLucideIcon("GroundLight", [
  ["path", { d: "M3 20h18", key: "ground" }],
  ["path", { d: "M7 20v-2a5 5 0 0 1 10 0v2", key: "light" }],
  ["path", { d: "M12 8V4", key: "up" }],
  ["path", { d: "m6 10-2.5-2.5", key: "left" }],
  ["path", { d: "m18 10 2.5-2.5", key: "right" }],
]);
