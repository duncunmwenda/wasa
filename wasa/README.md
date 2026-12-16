# Wasa (prototype v2)

Flask + SQLite backend with the original Wasa orange look. Real upload, playback (with seeking), likes, comments, search, trending, Data Saver and a Studio dashboard.

## Run on Windows with VS Code
1. Unzip, then in VS Code: File > Open Folder > the `wasa` folder.
2. Open a terminal (Ctrl+`) and run:
   ```
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   python app.py
   ```
   (PowerShell blocks activate? Run `Set-ExecutionPolicy -Scope Process Bypass` first.)
3. Open http://localhost:5000
4. Phone test: same Wi-Fi, find your PC's IPv4 with `ipconfig`, open `http://<that-ip>:5000`. Allow Python through Windows Firewall if asked.

Press F5 in VS Code to run with the debugger instead.
Reset everything: stop the app, delete `wasa.db` and the files in `uploads/`.

## Notes
- The 6 demo videos stream two small sample clips from the internet. Videos you upload are stored in `uploads/` and play offline.
- Data Saver: no thumbnail downloads, no autoplay, video loads only on play. It does not transcode to lower quality yet.
- Studio earnings are a demo estimate (`EST_KES_PER_1000_VIEWS` in app.py).
- Not built yet: accounts/OTP login, M-Pesa, live streaming, 360p transcoding, ads, moderation.
