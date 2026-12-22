# Pre-Bac videos

Teaching videos for physics, chemistry, maths, biology and English, sorted by subject and topic. They work without internet.

- **Phone:** open https://ismailovsub-netizen.github.io/prebac-videos/, add it to your Home Screen, open it from the icon, then tap **Save all for offline**, or open one subject and save only that.
- **Computer:** choose Code, then Download ZIP, unzip it and open `index.html`.

## Adding a video

1. Put `NN.mp4` (H.264 and AAC, under 50 MB) in `videos/<subject>/`, with subtitles as `NN.vtt` if you have them.
2. Add it to `videos/<subject>/list.json`: `{"file": "01.mp4", "title": "...", "section": "topic name"}`.
3. Run `python3 build.py`, commit, then publish with `git push origin main && git push origin main:gh-pages`.
