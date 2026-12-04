import {describe, expect, it} from "vitest";
import {ReleaseVersion} from "../tools/release/ReleaseVersion";

describe("ReleaseVersion", () => {
    it("releases the version of package.json when nothing was released yet", () => {
        expect(ReleaseVersion.next("0.1.0", [])).toBe("0.1.0");
        expect(ReleaseVersion.next("0.1.0", [""])).toBe("0.1.0");
    });

    it("increments the patch segment of the latest release", () => {
        expect(ReleaseVersion.next("0.1.0", ["v0.1.0"])).toBe("0.1.1");
        expect(ReleaseVersion.next("0.1.0", ["v0.1.0", "v0.1.1", "v0.1.2"])).toBe("0.1.3");
    });

    it("orders the releases by number, not by text or position", () => {
        expect(ReleaseVersion.next("0.1.0", ["v0.1.10", "v0.1.9", "v0.1.2"])).toBe("0.1.11");
        expect(ReleaseVersion.next("0.1.0", ["v0.9.0", "v0.10.0"])).toBe("0.10.1");
        expect(ReleaseVersion.next("0.1.0", ["v2.0.0", "v10.0.0", "v9.5.5"])).toBe("10.0.1");
    });

    it("starts a new minor or major version when package.json is raised above the latest release", () => {
        expect(ReleaseVersion.next("0.2.0", ["v0.1.7"])).toBe("0.2.0");
        expect(ReleaseVersion.next("1.0.0", ["v0.2.3", "v0.1.7"])).toBe("1.0.0");
        expect(ReleaseVersion.next("1.0.0", ["v1.0.0", "v0.2.3"])).toBe("1.0.1");
    });

    it("keeps incrementing while package.json stays behind the latest release", () => {
        expect(ReleaseVersion.next("0.1.0", ["v0.1.4"])).toBe("0.1.5");
        expect(ReleaseVersion.next("0.1.5", ["v0.1.5"])).toBe("0.1.6");
    });

    it("reads the tags the way `git ls-remote --tags` lists them", () => {
        const lines = [
            "4b825dc642cb6eb9a060e54bf8d69288fbee4904\trefs/tags/v0.1.0",
            "9c3f0a7d1e2b4c5d6e7f8091a2b3c4d5e6f70812\trefs/tags/v0.1.1\r",
            "",
        ];
        expect(ReleaseVersion.next("0.1.0", lines)).toBe("0.1.2");
    });

    it("ignores the tags that are not releases", () => {
        const tags = ["nightly", "v1", "v1.2", "v9.9.9-beta", "release-v8.0.0", "xv7.0.0", "v0.1.0.1", "refs/tags/demo/v6.0.0"];
        expect(ReleaseVersion.next("0.1.0", tags)).toBe("0.1.0");
        expect(ReleaseVersion.next("0.1.0", [...tags, "refs/tags/v0.1.3"])).toBe("0.1.4");
    });

    it("refuses a package.json version it cannot count from", () => {
        expect(() => ReleaseVersion.next("1.0", [])).toThrow('The version in package.json is not MAJOR.MINOR.PATCH: "1.0"');
        expect(() => ReleaseVersion.next("1.0.0-beta.1", ["v0.1.0"])).toThrow("MAJOR.MINOR.PATCH");
    });
});
