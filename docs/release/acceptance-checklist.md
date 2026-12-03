# Manual acceptance checklist (1.0.0-beta.2, Windows)

Human acceptance of a locally built Windows package with GitHub sign-in enabled. Record the tester, date, build path and the result of each item. Agents do not tick these boxes.

Build: run `pnpm package --win --x64` with `NECROAMP_GITHUB_CLIENT_ID` set in the environment (never committed). The output goes to `dist/`. The build is unsigned, so Windows SmartScreen shows a warning: choose "More info", then "Run anyway".

## Installation

- [ ] `NecroAmp-Setup-1.0.0-beta.2-win-x64.exe` installs and NecroAmp launches from the Start menu. Alternatively, `NecroAmp-1.0.0-beta.2-win-x64-portable.exe` launches directly.

## Automatic demo music loading

- [ ] On first launch, the playlist shows the 12 demo tracks and the first track is selected but not playing.
- [ ] After restarting, the playlist has no duplicate tracks.
- [ ] After clearing the playlist and restarting, it stays empty. File > Load Demo Music restores the 12 tracks.

## Audible playback

- [ ] Play produces audible sound. Pause, seek and next work, and the visualizer moves during playback.
- [ ] At least one MP3, one FLAC, one WAV and one OGG track play.

## Switching skins

- [ ] Each of the five skins applies: Foundation, Analog 1984, Morgul Revenant, Biomechanical Nightmare, Necrotic Laboratory. Playback continues during the switch.

## Public repository browsing (signed out)

- [ ] In NecroGit, search for `necroamp`, open `Hugo-BerC/necroamp`, browse folders, then open the README and a source file.
- [ ] The Actions tab lists workflow runs.

## GitHub sign-in

- [ ] The NecroGit sign-in entry point is available. It must not say "Sign-in is not set up in this build".
- [ ] Sign-in shows a device code and opens `github.com/login/device` in the system browser. After authorization, the app shows the account name.
- [ ] Repeat the sign-in with a second GitHub account that is not the app owner.
- [ ] Public browsing still works while signed in.

## Sign-out

- [ ] After sign-out, the account name disappears. Public browsing still works. After restarting, the app remains signed out.
