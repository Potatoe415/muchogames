// The characters of the kids level: Piou, apprentice sorcerers and flying
// puppies. All original, drawn on the canvas around the origin, facing right.
import { drawBird, ellipse } from "./art.js";

const INK = "#1b2433";

export const CHARACTERS = [
  { id: "piou", name: "Piou", draw: drawBird },
  sorcerer("mirabelle", "Mirabelle", "#8a5fd1", "#ffe08a", "#f6cfae", "#c4572e"),
  sorcerer("ondin", "Ondin", "#1fa3a3", "#ffffff", "#8d5a3b", "#2b1c16"),
  sorcerer("braise", "Braise", "#e8604c", "#ffd23f", "#e8b48a", "#3a2a22"),
  sorcerer("sylve", "Sylve", "#5a9e3f", "#ffc4dd", "#fbdcc4", "#f0c75e"),
  puppy("biscotte", "Biscotte", "#e0a060", "#a8652f", "#7b5bd6"),
  puppy("nouka", "Nouka", "#f7f3ea", "#5b6472", "#ff7a59"),
  puppy("pepin", "Pépin", "#8a5a3c", "#57351f", "#35b58a"),
  puppy("plume", "Plume", "#cfd6e4", "#8c97ad", "#f2588c")
];

function shape(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function drawEye(ctx, r, x) {
  ellipse(ctx, x, r * 0.02, r * 0.15, r * 0.2, INK);
  ellipse(ctx, x + r * 0.05, -r * 0.06, r * 0.05, r * 0.06, "#ffffff");
}

// A cape or scarf trailing behind, raised or lowered by the flap.
function drawTrail(ctx, r, flap, color, width) {
  const lift = flap ? 0.45 : -0.25;
  shape(ctx, color, [
    [-r * 0.2, r * (0.75 - width)],
    [-r * 1.6, r * (0.55 + lift - width)],
    [-r * 1.45, r * (0.75 + lift)],
    [-r * 0.2, r * 0.9]
  ]);
}

function drawStar(ctx, x, y, size, color) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const reach = i % 2 ? size * 0.45 : size;
    return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
  });
  shape(ctx, color, points);
}

function sorcerer(id, name, cloth, star, skin, hair) {
  const draw = (ctx, r, flap) => {
    drawTrail(ctx, r, flap, cloth, 0.6);
    ellipse(ctx, -r * 0.15, r * 0.1, r * 0.95, r * 0.85, hair);
    ellipse(ctx, r * 0.15, r * 0.15, r * 0.78, r * 0.75, skin);
    drawEye(ctx, r, r * 0.12);
    drawEye(ctx, r, r * 0.62);
    ellipse(ctx, r * 0.38, r * 0.5, r * 0.2, r * 0.1, "#b8433f");
    shape(ctx, cloth, [
      [-r * 0.75, -r * 0.4],
      [-r * 0.55, -r * 1.65],
      [r * 0.7, -r * 0.4]
    ]);
    ellipse(ctx, 0, -r * 0.42, r * 1.1, r * 0.2, cloth);
    drawStar(ctx, -r * 0.15, -r * 0.8, r * 0.28, star);
  };
  return { id, name, draw };
}

function puppy(id, name, fur, ear, scarf) {
  const draw = (ctx, r, flap) => {
    drawTrail(ctx, r, flap, scarf, 0.3);
    ellipse(ctx, 0, 0, r, r * 0.92, fur);
    ellipse(ctx, r * 0.55, r * 0.35, r * 0.52, r * 0.38, "#fffaf0");
    drawEye(ctx, r, r * 0.12);
    drawEye(ctx, r, r * 0.66);
    ellipse(ctx, r * 0.88, r * 0.2, r * 0.18, r * 0.14, INK);
    ellipse(ctx, r * 0.6, r * 0.6, r * 0.14, r * 0.14, "#f07f8f");
    ctx.save();
    ctx.translate(-r * 0.45, -r * 0.55);
    ctx.rotate(flap ? 1.2 : 0.3);
    ellipse(ctx, 0, r * 0.45, r * 0.3, r * 0.62, ear);
    ctx.restore();
    ellipse(ctx, -r * 0.1, r * 0.86, r * 0.6, r * 0.16, scarf);
  };
  return { id, name, draw };
}

export function drawCharacter(ctx, id, r, flap) {
  CHARACTERS.find((character) => character.id === id).draw(ctx, r, flap);
}

// A picker button: the character's picture and its name.
export function characterButton({ id, name, draw }) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pi-character";
  button.dataset.character = id;
  button.dataset.id = `piou-character-${id}`;
  button.setAttribute("aria-label", name);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384; // sharp on a 4K TV
  const ctx = canvas.getContext("2d");
  ctx.translate(210, 220);
  draw(ctx, 112, false);
  const label = document.createElement("span");
  label.textContent = name;
  button.append(canvas, label);
  return button;
}
