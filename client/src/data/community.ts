export const topics = [
  { id: "business", name: "비즈니스", image: require("../../assets/design/community/briefcase.png") },
  { id: "culture", name: "엔터테인먼트", image: require("../../assets/design/community/hand-horns.png") },
  { id: "sport", name: "스포츠", image: require("../../assets/design/community/football.png") },
  { id: "science", name: "과학", image: require("../../assets/design/community/microscope.png") },
  { id: "health", name: "건강", image: require("../../assets/design/community/heart.png") },
  { id: "food", name: "요리", image: require("../../assets/design/community/poultry-leg.png") },
  { id: "style", name: "패션", image: require("../../assets/design/community/dress.png") },
  { id: "science-extra", name: "과학", image: require("../../assets/design/community/microscope.png") },
  { id: "law", name: "법률", image: require("../../assets/design/community/scroll.png") },
  { id: "life", name: "라이프", image: require("../../assets/design/community/beach.png") },
] as const;

export const publishers = [
  { id: "cbs", name: "CBS 뉴스", image: require("../../assets/design/community/cbs-news.png") },
  { id: "nyt", name: "뉴욕타임스", image: require("../../assets/design/community/new-york-times.png") },
  { id: "guardian", name: "가디언", image: require("../../assets/design/community/the-guardian.png") },
  { id: "cnn", name: "CNN", image: require("../../assets/design/community/cnn.png") },
  { id: "cnbc", name: "CNBC", image: require("../../assets/design/community/cnbc.png") },
  { id: "post", name: "워싱턴포스트", image: require("../../assets/design/community/washington-post.png") },
  { id: "wsj", name: "월스트리트저널", image: require("../../assets/design/community/wall-street-journal.png") },
  { id: "fox", name: "폭스 뉴스", image: require("../../assets/design/community/fox-news.png") },
  { id: "bbc", name: "BBC 뉴스", image: require("../../assets/design/community/bbc-news.png") },
] as const;

export const avatars = {
  jorge: require("../../assets/design/community/memoji-thinking.png"),
  milke: require("../../assets/design/community/memoji-facepalm.png"),
  trung: require("../../assets/design/community/memoji-shushing.webp"),
} as const;
export type LocalComment = { id: string; issueId: string; author: string; body: string; parentId?: string; liked: boolean; local: boolean; avatar?: keyof typeof avatars; minutes?: number; mention?: string; likes?: number };
export const seedComments: LocalComment[] = [
  { id: "sample-1", issueId: "chatgpt", author: "Jorge", avatar: "jorge", minutes: 60, likes: 3, body: "제가 도시주의를 믿는 이유예요. 자동차가 거의 필요 없는 도시를 만드는 것이 유일한 해결책입니다. 교통은 미국 탄소 배출의 주요 원인이니까요. 아직 보지 않았다면 Strong Towns, Not Just Bikes, Congress for the New Urbanism을 살펴보세요.", liked: true, local: false },
  { id: "sample-2", issueId: "chatgpt", parentId: "sample-1", author: "Milke", avatar: "milke", minutes: 43, mention: "@Erik", body: "도시의 아파트에서 살고 싶다면 그렇게 하세요. 저는 작은 땅 위에 지은 넓은 교외의 집이 좋습니다. 미국에는 선택의 자유가 있어요. 누군가 그 자유를 빼앗으려 해도 말이죠.", liked: false, local: false },
  { id: "sample-3", issueId: "chatgpt", parentId: "sample-2", author: "Jorge", avatar: "jorge", minutes: 40, mention: "@Erik", body: "언제나 그랬어요. 정확하고 유익한 정보 감사합니다!", liked: false, local: false },
];
