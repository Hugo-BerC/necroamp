# FFmpeg and FFprobe developer tooling

FFmpeg and FFprobe are used only as local developer tools (for example media probing and demo video work). They are **not bundled, not committed and not redistributed** by NecroAmp. The build is the user's own download. FFmpeg "essentials" builds are GPL-licensed (see https://ffmpeg.org/legal.html); NecroAmp does not ship them, so the MIT licence of this repository is unaffected.

## Source

- Distributor: gyan.dev, `ffmpeg-release-essentials.zip` (official build linked from ffmpeg.org).
- Download URL: https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip
- Published checksum: https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip.sha256
- Version: 9.1 (`9.1-essentials_build-www.gyan.dev`)
- SHA-256: `b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd`
- Verification: SHA-256 of the downloaded zip, computed with `Get-FileHash`, matched the published value.

## Install location

Portable, user-scope, no administrator rights, outside the repository:

- `C:\Users\hberm\tools\ffmpeg\bin\ffmpeg.exe`
- `C:\Users\hberm\tools\ffmpeg\bin\ffprobe.exe`

The PATH is not modified.

## Reuse

```powershell
$ff = 'C:\Users\hberm\tools\ffmpeg\bin'
& "$ff\ffmpeg.exe" -version
& "$ff\ffprobe.exe" -v error -show_format -show_streams <file>
# or, for the current shell only:
$env:Path = "$ff;$env:Path"
```

## Reinstall

Download the zip and the `.sha256` file from the URLs above, compare with `Get-FileHash <zip> -Algorithm SHA256`, then expand the archive to `C:\Users\hberm\tools\ffmpeg`. Update the version and hash in this file when upgrading.
