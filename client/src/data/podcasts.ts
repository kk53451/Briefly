// Source: docs/design/mimikyu/figma-data.json, frames 8201:28654–29605.
// Podcast metadata is separate from Briefly's playable edition 024.
export const podcastShows = [
  { id: "curiosity", title: "알아두면 좋은 것들", publisher: "아이하트", cover: require("../../assets/design/podcasts/stuff-you-should-know.webp") },
  { id: "daily", title: "더 데일리", publisher: "뉴욕타임스", cover: require("../../assets/design/podcasts/the-daily.webp") },
  { id: "loudest", title: "세상에서 가장 시끄러운 소녀", publisher: "푸시킨 인더스트리스", cover: require("../../assets/design/podcasts/loudest-girl-in-the-world.webp") },
  { id: "rogan", title: "파워풀 JRE", publisher: "조 로건", cover: require("../../assets/design/podcasts/joe-rogan-experience.png") },
  { id: "letters", title: "사랑을 담아, 자네사", publisher: "", cover: require("../../assets/design/podcasts/dear-hank-and-john.png") },
  { id: "culture", title: "사랑을 담아, 자네사", publisher: "", cover: require("../../assets/design/podcasts/h3-podcast.png") },
  { id: "office", title: "오피스 레이디스", publisher: "", cover: require("../../assets/design/podcasts/office-ladies.webp") },
  { id: "heights", title: "뉴 하이츠", publisher: "", cover: require("../../assets/design/podcasts/new-heights.webp") },
  { id: "american", title: "디스 아메리칸 라이프", publisher: "", cover: require("../../assets/design/podcasts/this-american-life.png") },
] as const;
export type PodcastShow = (typeof podcastShows)[number];
export const suggestedShows = podcastShows.slice(0, 6);
export const forYouShows = [podcastShows[6], podcastShows[7], podcastShows[8], podcastShows[1], podcastShows[0]];
export function findPodcastShow(id: string | string[] | undefined) {
  return podcastShows.find(show => show.id === id) ?? podcastShows[2];
}
const summary = "이번 기고에서 슈퍼와이즈의 데이터·머신러닝 엔지니어 리오르 두라흘리가 새로운 엘레메타를 소개합니다…";
const common = { summary, publisher: "월스트리트저널", duration: 1260, date: "2024.05.06 22:00", comments: 24, audioUrl: null };
export const podcastEpisodeCatalog = [
  { ...common, id: "mccartney", title: "함께 들으면 좋은 이야기: 매카트니, 가사 속 인생", cover: podcastShows[2].cover },
  { ...common, id: "susan", title: "수전 테 카후랑기 킹의 잊힐 뻔한 예술", date: "2024.05.03 22:00", comments: 52, cover: podcastShows[2].cover },
  { ...common, id: "shakespeare", title: "윌이 있는 곳에서: 셰익스피어를 찾아서", date: "2024.02.10 22:00", cover: podcastShows[2].cover },
  { ...common, id: "chelsea", title: "첼시 울프, 일상의 트랜스젠더·자폐인 BMX 올림피언", cover: podcastShows[1].cover },
  { ...common, id: "katherine", title: "자폐와 함께 걷는 캐서린 메이", cover: podcastShows[0].cover },
  { ...common, id: "ladyhawke", title: "구토가 무서운 레이디호크", cover: podcastShows[0].cover },
  { ...common, id: "sweetheart", title: "9 – 사랑해, 자기야", cover: podcastShows[0].cover },
  { ...common, id: "conference", title: "미국을 바꾼 1977년 전국 여성 회의", summary: "1970년대 미국은 여성의 시대였습니다. 여성과 남성이 동등하다는 인식이 퍼졌고, 정부는 여성의 권리를 위한 회의를 열었습니다. 이에 맞선 반대 움직임은 미국 사회를 바꾸었습니다.", cover: podcastShows[0].cover },
] as const;
export type PodcastEpisode = (typeof podcastEpisodeCatalog)[number];
export const podcastEpisodes = podcastEpisodeCatalog.slice(0, 3);
export const playlistEpisodes = [podcastEpisodeCatalog[0], podcastEpisodeCatalog[4], podcastEpisodeCatalog[5], podcastEpisodeCatalog[3], podcastEpisodeCatalog[1], podcastEpisodeCatalog[6]];
export function findPodcastEpisode(id?: string | string[]) {
  return podcastEpisodeCatalog.find(episode => episode.id === id) ?? podcastEpisodeCatalog[2];
}
