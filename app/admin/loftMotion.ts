// Coordinates are floor contacts on the 1536 × 1024 plate, in the same order as rooms.
// Desk, first and last resting positions, facing, phase of the working animation.
export const places = [
  [903, 345, 969, 386, 894, 363, -1, 20],
  [585, 542, 505, 485, 470, 421, 1, 28],
  [836, 453, 776, 355, 669, 377, -1, 24],
  [931, 521, 1002, 553, 959, 469, -1, 24],
  [1135, 352, 1084, 291, 1120, 275, 1, 28],
  [1226, 769, 1270, 744, 1209, 786, -1, 28],
  [692, 611, 742, 664, 827, 643, 1, 28],
  [993, 837, 1070, 826, 1001, 859, -1, 28],
] as const;

export function actor(i: number) {
  const [, , x, y] = places[i];
  return {
    i,
    x: x as number,
    y: y as number,
    flip: places[i][6] as number,
    frame: 16,
    distance: 0,
    last: "",
    brief: 0,
  };
}
type Actor = ReturnType<typeof actor>;
export function advance(
  a: Actor,
  seconds: number,
  dt: number,
  working: boolean,
  brief: string,
  still: boolean,
) {
  const [deskX, deskY, nearX, nearY, farX, farY, facing, pose] = places[a.i];
  if (brief && brief !== a.last) {
    a.last = brief;
    a.brief = seconds + 2.35;
  }
  const onDuty = working || seconds < a.brief;
  const phase = (seconds + a.i * 4.3) % 18;
  const away = phase >= 7 && phase < 13;
  const x = onDuty ? deskX : away ? farX : nearX;
  const y = onDuty ? deskY : away ? farY : nearY;
  const dx = x - a.x,
    dy = y - a.y;
  const length = Math.hypot(dx, dy * 1.6);
  const step = dt * 122;
  if (length > step && !still) {
    a.x += (dx * step) / length;
    a.y += (dy * step) / length;
    a.distance += step;
    a.flip = dx < 0 ? -1 : 1;
    a.frame = (dy < 0 ? 8 : 0) + (Math.floor(a.distance / 11) % 8);
  } else {
    a.x = x;
    a.y = y;
    a.distance = 0;
    a.flip = onDuty ? facing : away ? -facing : facing;
    const gesture = phase < 1.6 || (phase > 14 && phase < 15.6);
    const base = onDuty ? pose : gesture ? 20 : 16;
    a.frame = still
      ? working
        ? pose
        : 16
      : base + (Math.floor(seconds * (onDuty ? 5 : gesture ? 3 : 1.5)) % 4);
  }
}

export function paint(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  a: Actor,
) {
  const { x, y, i, frame, flip } = a;
  const scale = 0.79 + (y - 300) * 0.00021;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip * scale, scale);
  ctx.fillStyle = "#120d2470";
  ctx.beginPath();
  ctx.ellipse(0, 2, 39, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(
    sheet,
    (frame % 8) * 160,
    (i * 4 + Math.floor(frame / 8)) * 208,
    160,
    208,
    -80,
    -179,
    160,
    208,
  );
  ctx.restore();
}

// Restore the parts of the desk and low walls in front of seated characters.
export const foreground = [
  "",
  "",
  "M737 392L794 366L796 402L851 447L801 457L751 427Z",
  "M834 450L868 479L869 494L944 527L941 537L887 552L833 511Z",
  "M1026 242L1153 315L1153 415L1027 329Z",
  "M1110 754L1275 700L1275 850L1110 886Z",
  "",
  "M824 852L1072 772L1072 900L835 957Z",
];
