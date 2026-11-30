import { useLocalSearchParams } from "expo-router";
import { ArticleScreen, type DesignArticle } from "../ui/ArticleScreen";

export const article: DesignArticle = {
  id: "chatgpt", logo: require("../../assets/figma-article/cnn.png"), audioHref: "/article-player",
  publisher: "CNN", date: "2024년 8월 10일 발행",
  title: "오픈AI, GPT-4 공개\n미국 수능에서 인간 90%보다\n높은 성적 거둘 수 있다",
  image: require("../../assets/figma-article/chatgpt.webp"),
  paragraphs: [
    "오픈AI는 화요일 자사의 대규모 언어 모델 최신 버전인 GPT-4를 공개했습니다. 여러 전문 시험에서 ‘인간 수준의 성능’을 보인다고 설명했습니다.",
    "ChatGPT-4는 이전 버전보다 더 큰 모델입니다. 더 많은 데이터로 학습했고 모델 파일에 더 많은 가중치를 담아 실행 비용도 높아졌습니다.",
  ],
  caption: "목요일 라하이나를 빠져나가는 차량 행렬. 산불이 마을 대부분을 휩쓸었습니다. 마르코 가르시아 / 로이터",
};
const related = [
  { ...article, title: "인도 시가총액, 향후 20년간 10배 성장할 수 있다", image: require("../../assets/figma-article/washington-post-paper.webp"), href: null },
  { ...article, title: "2023년 싱가포르 기술직 연봉 하락… 일부 직무는 상승", image: require("../../assets/figma-article/glass-bottle.webp"), href: null },
  { ...article, title: "가상화폐의 데자뷔… 비트코인, 최고치 기록 후 다시 급락", image: require("../../assets/figma-article/desert-road.webp"), href: "/stories/bitcoin" },
];
export default function Article() {
  const { related: bottom } = useLocalSearchParams<{ related?: string }>();
  const content = bottom === "1" ? { ...article, title: "비트코인, 사상 최고치 기록 후 다시 하락", paragraphs: ["캘리포니아의 외딴 사막, 로스앤젤레스 동쪽 조슈아트리는 팬데믹 기간 가장 뜨거운 부동산 시장이었습니다.", "이번 주 초 섬을 휩쓴 산불로 최소 55명이 목숨을 잃었습니다. 불길을 키운 바람은 잦아들고 있지만 마우이는 여전히 위기 상황입니다. 이번 주 초 섬을 휩쓴 산불로 최소 55명이 목숨을 잃었습니다. 바람은 잦아들고 있지만 마우이는 여전히 위기 상황입니다.", "여전히 위기 상황입니다."] } : article;
  return <ArticleScreen article={content} related={related} scrollToRelated={bottom === "1"} />;
}
