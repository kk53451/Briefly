import Head from "../ui/Head";
import { edition } from "../data/catalog";

// The persistent root sheet presents this route without mounting a second player.
export default function Player() {
  return <Head><title>{`듣기 · ${edition.title} · Briefly`}</title></Head>;
}
