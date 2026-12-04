import {readFileSync} from "node:fs";
import {ReleaseVersion} from "./ReleaseVersion.ts";

/*
 * Prints the version of the next release. Run from the repository root, with the tags of the
 * repository on standard input:
 *
 *   git ls-remote --tags --refs origin | node tools/release/next-version.ts
 */
const packageVersion: string = JSON.parse(readFileSync("package.json", "utf8")).version;
const tags = readFileSync(0, "utf8").split("\n");

console.log(ReleaseVersion.next(packageVersion, tags));
