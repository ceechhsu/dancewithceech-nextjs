import { drawAvatar, type AvatarPose } from "../../studio/renderer";

// A still group pose for the invitation. During practice all three dancers
// perform the same Two-Step, using Studio's joint order and 400-unit artboard.
function pose(points: number[][]): AvatarPose {
  return points.map(([x, y, z = 0]) => [x / 400, y / 400, z / 400]);
}

const cast = [
  {
    id: "sol", x: 149, floor: 349, size: 335,
    still: pose([
      [190, 63], [235, 102], [160, 117], [269, 149], [115, 81], [234, 186, -40], [91, 24],
      [232, 199], [188, 200], [249, 268], [146, 264], [274, 342], [153, 340],
      [270, 351], [157, 351], [296, 358], [130, 357],
    ]),
  },
  {
    id: "dex", x: 491, floor: 349, size: 339,
    still: pose([
      [209, 75], [244, 124], [167, 111], [292, 153], [136, 161], [320, 111], [179, 148, -80],
      [216, 211], [172, 208], [267, 223, -52], [157, 274], [249, 284], [129, 341],
      [244, 296], [127, 351], [277, 300], [102, 356],
    ]),
  },
  {
    id: "sky", x: 319, floor: 398, size: 405,
    still: pose([
      [212, 64], [247, 116], [173, 105], [297, 94], [121, 129], [318, 42], [153, 173, -48],
      [207, 207], [167, 197], [253, 264, -22], [133, 262], [235, 340], [110, 340],
      [232, 350], [115, 350], [260, 357], [84, 357],
    ]),
  },
];

export function drawStage(canvas: HTMLCanvasElement, movement?: AvatarPose) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.save();
  ctx.scale(canvas.width / 640, canvas.height / 420);
  ctx.clearRect(0, 0, 640, 420);
  for (const { id, x, floor, size, still } of cast) {
    ctx.save();
    ctx.translate(x - size / 2, floor - size * 0.92);
    ctx.fillStyle = "rgba(34, 12, 54, .38)";
    ctx.beginPath();
    ctx.ellipse(size * .5, size * .91, size * .255, size * .036, 0, 0, 2 * Math.PI);
    ctx.fill();
    drawAvatar(ctx, id, movement ?? still, size, size);
    ctx.restore();
  }
  ctx.restore();
}
