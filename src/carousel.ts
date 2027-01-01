// Give the name and its hit target the same projected center and height.
export function carouselRow(distance: number, pitch: number) {
  const angle = Math.min(1.25, Math.abs(distance) * 0.25);
  const scale = Math.cos(angle);
  const y = Math.sign(distance) * pitch * 4 * Math.sin(angle);
  const edge = Math.min(1, Math.max(0, Math.abs(distance) - 4));
  const opacity = (0.42 + 0.58 * scale) * (1 - edge);
  return { y, scale, opacity };
}

// A dialog can vanish beneath a pointer. Only a fresh visit to the wheel
// should be allowed to preview a row. Explicit clicks and scrolls bypass dwell.
export class WheelIntent {
  private blocked = false;
  private candidate = -1;
  private since = 0;
  private quietUntil = 0;

  dismiss(overWheel: boolean, now: number) {
    this.cancel();
    this.blocked = overWheel;
    this.quietUntil = now + 450;
  }
  leave() {
    this.blocked = false;
    this.cancel();
  }
  cancel() {
    this.candidate = -1;
  }
  point(index: number, now: number) {
    if (this.blocked || now < this.quietUntil || index === this.candidate) return;
    this.candidate = index;
    this.since = now;
  }
  get pending() {
    return this.candidate >= 0;
  }
  take(now: number) {
    if (!this.pending || now - this.since < 140) return -1;
    const next = this.candidate;
    this.cancel();
    return next;
  }
}
