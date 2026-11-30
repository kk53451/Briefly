import fixture from "./edition.json";
import manifest from "./audio-manifest.json";
import { validateEdition } from "../domain/edition";

validateEdition(fixture, manifest);
export const edition = fixture;
export const audio = manifest;
export const cover = require("../../assets/design/cover.webp");
export const audioSource = require("../../assets/audio/edition-024.mp3");
export const photos: Record<string, number> = {
  seat: require("../../assets/design/seat.webp"),
  music: require("../../assets/design/music.webp"),
  city: require("../../assets/design/city.webp"),
};
export const dateLabel = `${Number(edition.date.slice(5, 7))}월 ${Number(edition.date.slice(8, 10))}일`;
