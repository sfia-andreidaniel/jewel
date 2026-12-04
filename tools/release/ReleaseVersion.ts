type Version = [major: number, minor: number, patch: number];

/**
 * Picks the version of the next release.
 *
 * The releases already made are the `vX.Y.Z` tags of the repository. The next one is the latest
 * of them with its patch segment incremented. The version in package.json is where the numbering
 * starts: it is released as it is the first time, and again each time it is raised by hand above
 * the latest release, which is how a new minor or major version is started.
 */
export class ReleaseVersion {

    /** A release tag, alone ("v1.2.3") or at the end of a `git ls-remote --tags` line. */
    private static readonly TAG = /^(?:.*\t)?(?:refs\/tags\/)?v(\d+)\.(\d+)\.(\d+)$/;
    private static readonly VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

    /**
     * @param packageVersion the `version` of package.json
     * @param tags the tags of the repository; the ones that are not releases are ignored
     */
    public static next(packageVersion: string, tags: string[]): string {
        const base = ReleaseVersion.parse(ReleaseVersion.VERSION, packageVersion);
        if (base === null) {
            throw new Error(`The version in package.json is not MAJOR.MINOR.PATCH: "${packageVersion}"`);
        }

        let latest: Version | null = null;
        for (const tag of tags) {
            const released = ReleaseVersion.parse(ReleaseVersion.TAG, tag.trim());
            if (released !== null && (latest === null || ReleaseVersion.compare(released, latest) > 0)) {
                latest = released;
            }
        }

        if (latest === null || ReleaseVersion.compare(base, latest) > 0) {
            return base.join(".");
        }
        return [latest[0], latest[1], latest[2] + 1].join(".");
    }

    private static parse(pattern: RegExp, text: string): Version | null {
        const match = pattern.exec(text);
        return match === null ? null : [Number(match[1]), Number(match[2]), Number(match[3])];
    }

    private static compare(a: Version, b: Version): number {
        return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    }

}
