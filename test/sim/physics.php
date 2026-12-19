<?php
// Simulated fans: each fake tachometer follows its output, as a real fan would a few seconds
// after a change. Loaded by FanFlow through FANFLOW_SIM_HOOK; ff_sleep() calls ff_sim_tick().

function sim_step(string $root): void {
  $sim = json_decode((string)@file_get_contents("$root/sim.json"), true);
  if (!$sim) return;
  $base = "$root/sys/class/hwmon";
  foreach ($sim['fans'] as $f) {
    $dir = "$base/{$f['dir']}";
    // 'clamp': a chip that reads back less than written. 'fight': another program keeps changing
    // the output (a new value at each tick). 'takeover': it puts the output back in automatic mode.
    if (isset($f['fight'])) { file_put_contents("$dir/pwm{$f['pwm']}_enable", "1\n"); $n = (int)@file_get_contents("$root/fight") + 1; file_put_contents("$root/fight", $n); file_put_contents("$dir/pwm{$f['pwm']}", (100 + $n * 53 % 150) . "\n"); }
    // 'takeover' true: for good; a number: until the (fake) clock reaches it.
    if (isset($f['takeover']) && ($f['takeover'] === true || ff_now() < $f['takeover'])) file_put_contents("$dir/pwm{$f['pwm']}_enable", "5\n");
    // 'ramp': the chip moves its output step by step towards the value written (smooth ramp).
    if (isset($f['ramp'])) {
      $file = "$dir/pwm{$f['pwm']}"; $mem = "$root/ramp-{$f['pwm']}.json";
      $now = (int)trim((string)@file_get_contents($file));
      $r = json_decode((string)@file_get_contents($mem), true) ?: ['target' => $now, 'shown' => $now];
      if ($now !== $r['shown']) $r['target'] = $now; // FanFlow wrote a new value
      $r['shown'] += max(-$f['ramp'], min($f['ramp'], $r['target'] - $r['shown']));
      file_put_contents($file, "{$r['shown']}\n");
      file_put_contents($mem, json_encode($r));
    }
    if (isset($f['clamp'])) {
      $now = (int)trim((string)@file_get_contents("$dir/pwm{$f['pwm']}"));
      if ($now > $f['clamp']) file_put_contents("$dir/pwm{$f['pwm']}", "{$f['clamp']}\n");
    }
    $enable = (int)trim((string)@file_get_contents("$dir/pwm{$f['pwm']}_enable"));
    $pwm = (int)trim((string)@file_get_contents("$dir/pwm{$f['pwm']}"));
    $pct = match ($enable) { 1 => $pwm / 2.55, 0 => 100, default => $f['bios'] };
    $rpm = (!empty($f['stuck']) || $pct < $f['stop']) ? 0 : (int)round($f['min'] + ($f['max'] - $f['min']) * $pct / 100);
    file_put_contents("$dir/fan{$f['tach']}_input", "$rpm\n");
  }
  foreach ($sim['fixed'] as $f) file_put_contents("$base/{$f['dir']}/fan{$f['tach']}_input", "{$f['rpm']}\n");
}

function ff_sim_tick(float $seconds): void {
  // 'clock' in sim.json: simulated seconds per real second of sleep (FANFLOW_CLOCK moves on).
  $sim = json_decode((string)@file_get_contents(ff_root() . '/sim.json'), true);
  if (!empty($sim['clock'])) putenv('FANFLOW_CLOCK=' . ((float)(getenv('FANFLOW_CLOCK') ?: 1800000000) + $seconds * $sim['clock']));
  sim_step(ff_root());
}
