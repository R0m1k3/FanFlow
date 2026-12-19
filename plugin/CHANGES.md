###@@VERSION@@
- A fan taken back by the BIOS (ASUS Q-Fan) or another program no longer stops FanFlow from driving all the others. Only that fan is left alone and shown as "BIOS"; the others stay driven by their curves.
- FanFlow tries that fan again after 5, 10, 20 and 40 minutes, then every hour, or as soon as you save the settings. It sends only one notification, instead of one every 30 minutes, and tells you how to stop it: set that fan to BIOS, or turn Q-Fan off for its header.
- A write refused by the driver is now logged as such instead of being taken for another program.

###2026.12.08.0908
- Smoother Dashboard: the tile used to be rebuilt from scratch every 3 seconds, which made the fan icons jump and the Dashboard stutter. It is now built once; each reading only changes the numbers, bars and curves that moved.
- Fan icons change speed without jumping back to their starting position, and stop while the tile is off screen or the tab is hidden. No reading is requested then either.
- The tile shows its last reading at once when the Dashboard opens, instead of appearing a moment later and pushing the tiles below it.
- If the service stops answering, the last readings stay on screen, greyed, instead of disappearing.
- Look: five or six temperatures wrap in even rows, new fan icon, bars and gauges that glide, speeds that no longer shift the bars when they cross 1000 rpm.
- Settings: dragging a curve point is lighter and shows its temperature and speed while you hold it; clearer hover and keyboard focus on fields and buttons; the bar at the bottom is outlined when changes wait to be applied.

###2026.11.30.1136
- Fix: the "another program drives the fans" banner could still come back with no other program installed. Some chips move their output step by step towards the value written, which FanFlow took for someone else changing it. Now only an output put back out of manual mode (by the BIOS or a program) counts; a value that moved is simply written again and FanFlow keeps driving the fan.
- Fix: on the Dashboard (Glacier theme), a long banner stayed on one line and pushed the fan speeds out of the tile. Texts now wrap inside the tile.
- When a fan is taken back, the banner and the notification say so in one plain sentence.

###2026.11.28.1316
- Fix: FanFlow could say "another program drives the fans" with no other program installed, then stop driving them until the settings were saved. Some sensor chips read back a slightly different value than the one written; FanFlow now takes the chip's answer as the reference, writes its value again when in doubt, and only gives up after five passes in a row. Even then it tries again every 5 minutes, and the banner names the fan concerned (details in the system log).
- Only one copy of the service can run at a time.

###2026.11.25.1953
- 3-pin fans (not drivable) are always shown on the Dashboard tile and the settings page, stopped ones included, with "running since 14:32" / "stopped since 14:40". A fan FanFlow does not know is added as soon as it turns, even after detection.

###2026.11.25.1945
- Fix: a fan plugged on a header that was empty at detection was never seen. FanFlow now notices a fan it does not know turning, tests the empty headers again (at start and while running) and drives the new fan.

###2026.11.25.1912
- Fix: after a reboot the fans were "no longer found" and stayed with the BIOS, because the sensor chip driver loaded during detection was not loaded again. The service now loads it at start (and tries again every 10 minutes while fans are missing).

###2026.11.24.1001
- First release. Detects the fans by itself (sensor chip driver, CPU, graphics cards and disk temperatures, which output drives which fan, each fan's speed range) and drives them from the CPU, graphics card and disk temperatures. Graphics cards keep their own fans.
- Dashboard tile: temperatures with their last ten minutes, each fan with its speed and what drives it.
- Settings page: profiles (Silent, Balanced, Performance), curves with draggable points, fixed speed or BIOS per fan, full-speed limits, notifications. French and English.
- Safety: full speed when the CPU sensor stops answering, past a critical temperature or if the service stops unexpectedly; the BIOS gets the fans back when FanFlow is stopped or removed.
