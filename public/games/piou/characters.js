// The characters of the kids level: Piou (drawn on the canvas), apprentice
// sorcerers and flying puppies (images cut by scripts/piou_slice.py).
import { drawBird } from "./art.js";

const IMAGE_SIZE = 2.7; // side of an image, in radii of the character

export const CHARACTERS = [
  { id: "piou", name: "Piou", draw: drawBird, picture: piouPicture },
  sprite("lune", "Lune"),
  sprite("ondin", "Ondin"),
  sprite("braise", "Braise"),
  sprite("sylve", "Sylve"),
  sprite("rayon", "Rayon"),
  sprite("hibou", "Hibou"),
  sprite("petale", "Pétale"),
  sprite("girolle", "Girolle"),
  sprite("biscotte", "Biscotte"),
  sprite("nouka", "Nouka"),
  sprite("pepin", "Pépin"),
  sprite("plume", "Plume"),
  sprite("mistral", "Mistral"),
  sprite("ombrelle", "Ombrelle"),
  sprite("origami", "Origami"),
  sprite("zephyr", "Zéphyr")
];

function piouPicture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384; // sharp on a 4K TV
  const ctx = canvas.getContext("2d");
  ctx.translate(195, 200);
  drawBird(ctx, 140, false);
  return canvas;
}

// The picker's own <img> is what the match draws: one download, and only
// once the picker is shown (lazy), so the normal level loads none.
function sprite(id, name) {
  const image = new Image();
  image.loading = "lazy";
  image.alt = "";
  image.src = `assets/characters/${id}.webp`;
  const draw = (ctx, r, flap) => {
    image.loading = "eager"; // resumed before the picker showed it
    if (!image.naturalWidth) return drawBird(ctx, r, flap);
    const side = r * IMAGE_SIZE;
    ctx.drawImage(image, -side / 2, -side / 2, side, side);
  };
  return { id, name, draw, picture: () => image };
}

export function drawCharacter(ctx, id, r, flap) {
  CHARACTERS.find((character) => character.id === id).draw(ctx, r, flap);
}

// A picker button: the picture alone; the pitch shows the chosen name.
export function characterButton({ id, name, picture }) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pi-character";
  button.dataset.character = id;
  button.dataset.id = `piou-character-${id}`;
  button.setAttribute("aria-label", name);
  button.append(picture());
  return button;
}
