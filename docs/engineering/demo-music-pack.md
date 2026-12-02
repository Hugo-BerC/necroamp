# Demo music pack (Workstream B)

Status: built locally, not published. Superseded in part: the current pack has 12 tracks, the zip is `necroamp-demo-music.zip`, and playback was verified by `tests/e2e/demo-pack.spec.ts` (see `docs/release/release-checklist.md` section 4). The table and counts below describe the first 10-track build. Nothing was uploaded, tagged or released (decision D6, rule 13). Publication needs explicit human authorization.

## Decisions applied

- D2: the pack is a folder for File > Open Folder. No importer was added. `playlist.m3u` (relative paths) is included for other players; NecroAmp does not load M3U files.
- D5: FFmpeg and FFprobe were installed for the current user only, no system changes, no security controls changed. They are not part of any installer.
- D6: prepared as a separate Release asset, not published.

## Artifacts (outside the repository, nothing audio is committed)

| Item | Value |
|---|---|
| Zip | `necroamp-demo-pack-1.0.0-beta.1.zip` (version read from `package.json`) |
| Size | 65309335 bytes |
| Build directory | `C:\Users\hberm\necroamp-demo-pack-build\` (local, untracked) |
| Zip SHA-256 | `ce3839e6f0d2d23db5c82d96f06de1ec1127c65ac4de696b771ec37a298ca5d0` |
| Sidecar | `necroamp-demo-pack-1.0.0-beta.1.zip.sha256` |
| Contents | `tracks/` (10 files), `LICENSES.md`, `README.md`, `playlist.m3u`, `SHA256SUMS.txt` |

## Tooling used

- FFmpeg and FFprobe 9.1 essentials build, from `https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip`.
- The download SHA-256 matched the value published next to it: `b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd`.
- Installed under `%LOCALAPPDATA%\necroamp-tools\ffmpeg-9.1-essentials_build\bin`. Used for ffprobe inspection and for one derived file (track 10: first 30 s decoded to 16-bit PCM WAV). All other files are unmodified originals.

## Selection and licence method

1. Sources limited to the author's own site (Kevin MacLeod, incompetech.com, whose FAQ states Creative Commons Attribution 4.0 for his music) and Wikimedia Commons files where the uploader is the stated author. Fields are copied from the Commons API (`extmetadata`) as returned.
2. Dropped after review: Alex-Productions "Deep" (extra restrictive terms beyond CC BY), Scott Buckley "The Long Dark" (uploaded by a third party, Commons says CC BY 3.0 while the author says CC-BY 4.0), "Execration - Ambient" (uploader is not the author), Versus "Introspection" (uploader is not the author), Paul Kuniholm "Ambient Seattle 2024" (uploader and composer are named differently), and files with MIGUEL ANGEL FLORES HERRADA (uploader is not the author).
3. Instrumental, varied spectrum: sparse ambient (07), dark ambient and horror (04, 06), industrial and noise (01, 03, 08, 09), action (02), world percussion (05).

## Verification performed

- ffprobe on every file: codec, sample rate, channels and duration recorded in the register. All four target formats are present: MP3 (6), FLAC (1), OGG Vorbis (2), WAV (1).
- Zip extracted to a temporary directory: all 13 entries in `SHA256SUMS.txt` match, and the zip hash equals the sidecar.
- The file extensions (`.mp3`, `.flac`, `.ogg`, `.wav`) are in the app's `AUDIO_EXTENSIONS` allow list (`src/main/protocol/media-handler.ts`).

## Not verified

- The pack was not opened or played in NecroAmp. The plan's Windows playback smoke is pending for the QA step.
- macOS and Linux playback is not verified.
- Track licences for the Kevin MacLeod files rest on the author's site-wide statement (FAQ) and the author's own download URLs. The per-track pages are JavaScript-rendered and were not captured.
- Track 08 ("Black Water") is "Public domain" only by the uploader's declaration; the Commons page shows no CC deed. Treat it as the weakest licence and drop it if the human reviewer is not satisfied.
- Track 09 is an OGG made from a 128 kbit/s MP3 (its own tag says so). Its licence is CC BY-SA 3.0, so adaptations of that file must stay CC BY-SA.
- Tags are the sources' own; none were rewritten except track 10.
- The independent licence review (plan step 8) has not happened.

## Register (copy of `LICENSES.md` inside the pack)

This pack is separate from the NecroAmp application. It is not bundled in any installer and is not covered by the MIT licence of the NecroAmp source code or by `docs/assets.md`. Each track keeps its own licence below. Credits are required for every Creative Commons track.

Audio is not relicensed by NecroAmp. Track 09 is CC BY-SA 3.0: keep the same licence on adaptations of that file.

### Credits

- "Crypto" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/
- "Machinations" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/
- "Aggressor" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/
- "Dark Fog" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/
- "Rites" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/
- "Ossuary 1 - A Beginning" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/
- "Ambient music test, Yamaha CK61" by Wilfredor. CC0 (http://creativecommons.org/publicdomain/zero/1.0/deed.en). Source: https://commons.wikimedia.org/wiki/File:Ambient_music_test%2C_Yamaha_CK61.flac
- "Black Water" by Mikael Orgillon. Public domain. Source: https://commons.wikimedia.org/wiki/File:Black_Water.ogg
- "01 Erkenntnis.coinside" by Coinside. CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0). Source: https://commons.wikimedia.org/wiki/File:01_Erkenntnis.coinside.ogg
- Excerpt of "Machinations" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ . Changes: first 30 seconds, decoded to 16-bit PCM WAV.

### Per-track register

#### 01-crypto.mp3

| Field | Value |
|---|---|
| Title | Crypto |
| Author (verbatim from source) | Kevin MacLeod (incompetech.com) |
| Source file | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Crypto.mp3 |
| Licence (verbatim from source) | Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated by the author at https://incompetech.com/music/royalty-free/faq.html |
| Required credit | "Crypto" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ |
| Format | mp3, 44100 Hz, 2 ch, 3:24, 6.2 MB |
| Embedded tags read from file | title=Crypto; artist=Kevin MacLeod; TCM=Kevin MacLeod; album=Royalty Free; comment-iTunSMPB-eng=00000000 00000210 000009C0 0000000000894630 00000000 00638A74 00000000 00000000 ; TBP=80; genre=Soundtrack; comment-eng=ISRC: USUAN1600013 incompetech.com; comment-iTunPGAP-eng=0; encoded_by=iTunes 12.3.2.35; comment-iTunNORM-eng=00000086 00000097 000005C3 00000AC7 0000CCE5 0001E829 000046DD 0000473F 000104D0; date=2016 |
| SHA-256 | f09ba8bff00baca85fcdcde3b7f5d6b34a09c2c0b44b007a9123ee42f7d1bcf2 |
| Notes | Unmodified file as distributed by the author. |

#### 02-machinations.mp3

| Field | Value |
|---|---|
| Title | Machinations |
| Author (verbatim from source) | Kevin MacLeod (incompetech.com) |
| Source file | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Machinations.mp3 |
| Licence (verbatim from source) | Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated by the author at https://incompetech.com/music/royalty-free/faq.html |
| Required credit | "Machinations" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ |
| Format | mp3, 44100 Hz, 2 ch, 1:45, 4.1 MB |
| Embedded tags read from file | TSS=Logic Pro 8.0.2; comment-iTunNORM-eng=00000039 0000004C 00000C7F 000008BB 000169D6 000169D6 00006AFE 00007904 000169BC; comment-iTunSMPB-eng=00000000 00000210 00000AE0 0000000000465E10 00000000 003FBE5E 00000000 00000000 ; title=Machinations; genre=Soundtrack; album=Scoring: Action; TKE=C; TBP=140; artist=Kevin MacLeod; TCM=Kevin MacLeod; date=2008-08-31 03:05 |
| SHA-256 | a9dfc78dccf68107c258a55dfee9efd82b48833745c06bead27d2b937783807e |
| Notes | Unmodified file as distributed by the author. |

#### 03-aggressor.mp3

| Field | Value |
|---|---|
| Title | Aggressor |
| Author (verbatim from source) | Kevin MacLeod (incompetech.com) |
| Source file | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Aggressor.mp3 |
| Licence (verbatim from source) | Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated by the author at https://incompetech.com/music/royalty-free/faq.html |
| Required credit | "Aggressor" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ |
| Format | mp3, 44100 Hz, 2 ch, 3:59, 7.3 MB |
| Embedded tags read from file | title=Aggressor; artist=Kevin MacLeod; TCM=Kevin MacLeod; album=Destruction Device; comment-iTunSMPB-eng=00000000 00000210 000008E8 0000000000A0B108 00000000 007487D7 00000000 00000000 ; TBP=150; genre=Soundtrack; comment-eng=ISRC: USUAN1700051; comment-iTunPGAP-eng=0; encoded_by=iTunes 12.6.1.25; comment-iTunNORM-eng=00000821 00000974 000092D8 00007631 00003592 000035AC 000089E7 00008C0D 0002F953; date=2017 |
| SHA-256 | a2b2fd8ada27a8fc448353dc14b5f759ee84a94e7cca63b3bd339fd18afaac30 |
| Notes | Unmodified file as distributed by the author. |

#### 04-dark-fog.mp3

| Field | Value |
|---|---|
| Title | Dark Fog |
| Author (verbatim from source) | Kevin MacLeod (incompetech.com) |
| Source file | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Dark%20Fog.mp3 |
| Licence (verbatim from source) | Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated by the author at https://incompetech.com/music/royalty-free/faq.html |
| Required credit | "Dark Fog" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ |
| Format | mp3, 44100 Hz, 2 ch, 3:59, 9.1 MB |
| Embedded tags read from file | title=Dark Fog; artist=Kevin MacLeod; TCM=Kevin MacLeod; album=Royalty Free; comment-iTunSMPB-eng=00000000 00000210 000009F6 0000000000A0CF7A 00000000 0091C65E 00000000 00000000 ; TBP=71; genre=Soundtrack; comment-iTunPGAP-eng=0; encoded_by=iTunes 11.0.2; comment-iTunNORM-eng=000000E7 000000FB 00000FDD 00000C3D 0002BD39 0001E500 00007FFF 00007FFF 000124DB; date=2013 |
| SHA-256 | a357b85ec02c52c17e4c677ca19037d742985045993db8f2226c7eab646ae86e |
| Notes | Unmodified file as distributed by the author. |

#### 05-rites.mp3

| Field | Value |
|---|---|
| Title | Rites |
| Author (verbatim from source) | Kevin MacLeod (incompetech.com) |
| Source file | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Rites.mp3 |
| Licence (verbatim from source) | Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated by the author at https://incompetech.com/music/royalty-free/faq.html |
| Required credit | "Rites" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ |
| Format | mp3, 48000 Hz, 2 ch, 2:07, 4.8 MB |
| Embedded tags read from file | comment-iTunPGAP-eng=0; encoded_by=iTunes 9.1.1; comment-iTunNORM-eng=00000022 0000002F 0000015D 00000147 00005550 000054D8 0000217B 00002140 00005550; comment-iTunSMPB-eng=00000000 00000210 0000083A 00000000005CE9B6 00000000 004D5800 00000000 00000000 ; artist=Kevin MacLeod; TCM=Kevin MacLeod; album=Royalty Free; title=Rites; genre=World; date=2010 |
| SHA-256 | 269fbc51c8866b674e557ca570671b8ca5658c62965ba9b69853dd210c372646 |
| Notes | Unmodified file as distributed by the author. |

#### 06-ossuary-1-a-beginning.mp3

| Field | Value |
|---|---|
| Title | Ossuary 1 - A Beginning |
| Author (verbatim from source) | Kevin MacLeod (incompetech.com) |
| Source file | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Ossuary%201%20-%20A%20Beginning.mp3 |
| Licence (verbatim from source) | Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated by the author at https://incompetech.com/music/royalty-free/faq.html |
| Required credit | "Ossuary 1 - A Beginning" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ |
| Format | mp3, 44100 Hz, 2 ch, 3:08, 5.7 MB |
| Embedded tags read from file | title=Ossuary 1 - A Beginning; artist=Kevin MacLeod; TCM=Kevin MacLeod; album=Ossuary; track=1/7; comment-iTunSMPB-eng=00000000 00000210 00000780 00000000007E81F0 00000000 005BB8D2 00000000 00000000 ; TBP=54; genre=Horror; comment-eng=ISRC: USUAN1500043 - incompetech.com; comment-iTunPGAP-eng=0; encoded_by=iTunes 12.0.1.26; comment-iTunNORM-eng=000000B3 0000008C 00000E8D 0000072C 00021424 00012AFA 00005204 00004528 000105D6; date=2015 |
| SHA-256 | 2c3140481edd0c6ab5ff21b46198a97755822e74e5fd0c78f2e7b456cece3cf8 |
| Notes | Unmodified file as distributed by the author. |

#### 07-ambient-music-test-yamaha-ck61.flac

| Field | Value |
|---|---|
| Title | Ambient music test, Yamaha CK61 |
| Author (verbatim from source) | Wilfredor |
| Source file | https://upload.wikimedia.org/wikipedia/commons/4/49/Ambient_music_test%2C_Yamaha_CK61.flac |
| Source page | https://commons.wikimedia.org/wiki/File:Ambient_music_test%2C_Yamaha_CK61.flac |
| Uploader | Wilfredor |
| Source credit field | Own work |
| Source description | Ambient music test, Yamaha CK61 keyboard |
| Licence (verbatim from source) | CC0 (http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| Required credit | "Ambient music test, Yamaha CK61" by Wilfredor. CC0 (http://creativecommons.org/publicdomain/zero/1.0/deed.en). Source: https://commons.wikimedia.org/wiki/File:Ambient_music_test%2C_Yamaha_CK61.flac |
| Format | flac, 48000 Hz, 2 ch, 3:18, 9.7 MB |
| Embedded tags read from file | (none) |
| SHA-256 | 713d2fee28e9bd5df5882e0d62109c2570f034e4c6aefe3a4ac616e3048f0bfd |
| Notes | Unmodified original FLAC. |

#### 08-black-water.ogg

| Field | Value |
|---|---|
| Title | Black Water |
| Author (verbatim from source) | Mikael Orgillon |
| Source file | https://upload.wikimedia.org/wikipedia/commons/d/de/Black_Water.ogg |
| Source page | https://commons.wikimedia.org/wiki/File:Black_Water.ogg |
| Uploader | Morgillon |
| Source credit field | Morgillon |
| Source description | S.E.M;I's 2002 noise album "electric cell" |
| Licence (verbatim from source) | Public domain |
| Required credit | "Black Water" by Mikael Orgillon. Public domain. Source: https://commons.wikimedia.org/wiki/File:Black_Water.ogg |
| Format | vorbis, 44100 Hz, 2 ch, 7:30, 6.7 MB |
| Embedded tags read from file | COMMENT=Made with Sony ACID Pro 6.0 |
| SHA-256 | 65ea55fbcb469da45590626ca1565085ffa7941a8067e3c04f59bd31d2114dce |
| Notes | Unmodified original OGG. Licence is the uploader's own "Public domain" declaration on Wikimedia Commons; no CC deed. |

#### 09-erkenntnis-coinside.ogg

| Field | Value |
|---|---|
| Title | 01 Erkenntnis.coinside |
| Author (verbatim from source) | Coinside |
| Source file | https://upload.wikimedia.org/wikipedia/commons/4/4c/01_Erkenntnis.coinside.ogg |
| Source page | https://commons.wikimedia.org/wiki/File:01_Erkenntnis.coinside.ogg |
| Uploader | Coinside |
| Source credit field | Own work |
| Source description | Erkenntnis Coinside ELF Electronic Body Music |
| Licence (verbatim from source) | CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0) |
| Required credit | "01 Erkenntnis.coinside" by Coinside. CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0). Source: https://commons.wikimedia.org/wiki/File:01_Erkenntnis.coinside.ogg |
| Format | vorbis, 44100 Hz, 2 ch, 5:22, 6.5 MB |
| Embedded tags read from file | transcoded=mp3;128 |
| SHA-256 | d247e7503d640233daa27c5e63cc20185c833372e1416e5b1bc4ebd1de68cdcb |
| Notes | Unmodified original OGG. Its own tag says "transcoded=mp3;128", so it was made from a 128 kbit/s MP3 (lossy to lossy). Share-alike applies to this file and adaptations of it. |

#### 10-machinations-excerpt-30s.wav

| Field | Value |
|---|---|
| Title | Machinations (30 s excerpt) |
| Author (verbatim from source) | Kevin MacLeod (incompetech.com) |
| Source file | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Machinations.mp3 |
| Licence (verbatim from source) | Creative Commons: By Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/), as stated by the author at https://incompetech.com/music/royalty-free/faq.html |
| Required credit | Excerpt of "Machinations" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 https://creativecommons.org/licenses/by/4.0/ . Changes: first 30 seconds, decoded to 16-bit PCM WAV. |
| Format | pcm_s16le, 44100 Hz, 2 ch, 0:30, 5.0 MB |
| Embedded tags read from file | artist=Kevin MacLeod; title=Machinations (30 s excerpt); encoder=Lavf63.16.100 |
| SHA-256 | 9711e0da43a49cafb4c8d7e8c567d014846156e07ac9a4a12e59b0af431d82ce |
| Notes | Derived by NecroAmp: first 30 s of the MP3 decoded to 16-bit 44.1 kHz stereo WAV with ffmpeg. Decoded from a lossy source; it is NOT lossless provenance. It exists to exercise WAV playback. |

