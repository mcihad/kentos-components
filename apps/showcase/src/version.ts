import { version } from "@kentos/components/package.json";

/** The version of the kit that this showcase draws: "v0.4". */
export const kitVersion = `v${version.split(".").slice(0, 2).join(".")}`;

/** What an application writes in its package.json to follow it. */
export const kitRange = `^${version}`;
