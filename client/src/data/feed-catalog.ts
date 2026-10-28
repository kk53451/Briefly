import { feedImages as image } from "./feed-assets";

export type FeedStory = {
  id: string; title: string; summary: string; paragraphs: string[];
  image: number; topic: string; publisher: string; logo: number; time: string;
  href: `/stories/${string}`; node: string; fadedText?: string;
};

// Korean translations of the saved Figma copy. Images and order follow the raw
// contract; the unrelated edition-024 fixture is not substituted here.
function story(data: Omit<FeedStory, "href" | "paragraphs">): FeedStory {
  return { ...data, href: `/stories/${data.id}`, paragraphs: [data.summary + (data.fadedText || "")] };
}
export const news = {
  seats: story({ id: "swapping-seats", node: "I8201:26060;6203:48619", title: "비행기에서 가장 의견이 갈리는 말, ‘자리 바꿔 주실래요?’", summary: "좌석 요금이 오르고 기본 이코노미석이 늘어나면서, 자리를 바꾸는 일에 대한 승객들의 생각도 한층 뚜렷해졌습니다.", image: image.airlineIllustration, topic: "여행", publisher: "The Wall Street Journal", logo: image.wallStreetJournal, time: "13:24" }),
  housing: story({ id: "joshua-tree", node: "I8201:25865;6203:48551", title: "캘리포니아에서 가장 뜨거웠던 주택 시장, 조슈아트리", summary: "로스앤젤레스 동쪽, 캘리포니아의 외딴 사막에 자리한 조슈아트리는 팬데믹 동안 주에서 가장 뜨거운 부동산 시장이었습니다.", image: image.poolsideHat, topic: "경제", publisher: "CNBC", logo: image.cnbc, time: "15:02" }),
  dementia: story({ id: "preventing-dementia", node: "I8201:26063;6203:48551", title: "중년부터 시작하는 치매 예방, 지금 무엇을 할 수 있을까", summary: "중년의 사람들이 앞으로의 치매 예방을 위해 지금 할 수 있는 일을 살펴봅니다.", image: image.silhouettePortrait, topic: "건강", publisher: "CNN", logo: image.cnn, time: "13:02" }),
  arts: story({ id: "los-angeles-arts", node: "8201:25877", title: "로스앤젤레스 도심, 예술에 다시 큰 기대를 걸다", summary: "로스앤젤레스 도심이 예술에 또 한 번 큰 기대를 걸고 있습니다.", image: image.painting, topic: "문화", publisher: "CNN", logo: image.cnn, time: "16:02" }),
  electric: story({ id: "electric-car-factory", node: "8201:25888", title: "독일 자동차 공장이 전기차 생산으로 전환한 뒤 일어난 변화", summary: "독일 자동차 공장이 생산 라인을 전기차로 완전히 전환한 뒤의 변화를 살펴봅니다.", image: image.sportsCar, topic: "경제", publisher: "BBC", logo: image.bbc, time: "16:36" }),
  travel: story({ id: "meeting-locals", node: "I8201:25889;6203:48551", title: "다음 여행에서는 편안한 울타리를 벗어나 현지인을 만나 보세요", summary: "다음 휴가에는 여행의 편안한 울타리에서 벗어나 현지 사람들을 만나는 방법을 시도해 보세요.", image: image.handsAndFlowers, topic: "여행", publisher: "The Wall Street Journal", logo: image.wallStreetJournal, time: "16:22" }),
  trade: story({ id: "mexico-trade", node: "8201:26249", title: "미·중 무역 전쟁이 멕시코에 큰 기회가 된 이유", summary: "미국의 대중국 무역 적자가 약 15년 만에 가장 낮은 수준입니다. 하지만 미국인들이 중국산 제품을 덜 사기 때문만은 아닙니다…", image: image.desertHouse, topic: "경제", publisher: "CNBC", logo: image.cnbc, time: "5:02" }),
  eclipse: story({ id: "eclipse-flights", node: "8201:26259", title: "일식 관광 비행기로 붐빈 공항, ‘주차하려 활주로까지 닫았어요’", summary: "일식을 보러 온 비행기들이 공항에 몰리면서 주차 공간을 확보하기 위해 활주로를 닫기도 했습니다.", image: image.planeMoon, topic: "과학", publisher: "The Guardian", logo: image.guardian, time: "5:02" }),
  tesla: story({ id: "tesla-robotaxi", node: "8201:26582", title: "일론 머스크, ‘테슬라 로보택시 8월 8일 공개’ 발표", summary: "일론 머스크는 오랫동안 자율주행차가 테슬라의 가장 중요한 제품 중 하나가 될 것이라고 말해 왔습니다. 그러나 큰 약속에도 불구하고…", image: image.tesla, topic: "세계", publisher: "CNN", logo: image.cnn, time: "13:07" }),
  padel: story({ id: "padel", node: "I8201:27850;6203:48619", title: "테니스·피클볼·스쿼시, 자리를 내주세요. 파델이 옵니다", summary: "테니스와 피클볼, 스쿼시 사이에서 파델이 새로운 관심을 받고 있습니다.", image: image.footballStadium, topic: "스포츠", publisher: "CNN", logo: image.cnn, time: "" }),
  mercedes: story({ id: "mercedes-union", node: "I8201:27851;6203:48619", title: "앨라배마 벤츠 노동자들, 노조 설립 투표 요청", summary: "앨라배마에 있는 메르세데스벤츠 공장 노동자들이 노동조합 설립을 위한 투표를 요청했습니다.", image: image.footballSupporters, topic: "스포츠", publisher: "CNN", logo: image.cnn, time: "" }),
  bitcoin: story({ id: "bitcoin", node: "8201:25794", title: "가상자산의 ‘반복되는 하루’, 비트코인 최고가 뒤 다시 급락", summary: "로스앤젤레스 동쪽, 캘리포니아의 외딴 사막에 자리한 조슈아트리는 주에서 가장 뜨거운 부동산 시장이었습니다…", fadedText: " 이번 주 초 섬에서 발생한 대형 산불을 일으킨 바람은 잦아들고 있었습니다. 적어도 55명이 숨졌지만, 마우이는 여전히 위기 상황이었습니다.", image: image.bitcoin, topic: "경제", publisher: "", logo: image.coindesk, time: "" }),
  roses: story({ id: "england-medication", node: "8201:25784", title: "영국, 청소년 성별 관련 약물 제한… 유럽의 큰 변화", summary: "로스앤젤레스 동쪽, 캘리포니아의 외딴 사막에 자리한 조슈아트리는 주에서 가장 뜨거운 부동산 시장이었습니다…", fadedText: " 이번 주 초 섬에서 대형 산불을 일으킨 바람은 잦아들고 있었지만, 마우이는 여전히 위기 상황이었습니다.", image: image.roses, topic: "세계", publisher: "", logo: image.cnn, time: "" }),
  record: story({ id: "khruangbin", node: "8201:27057", title: "크루앙빈의 사운드는 어떻게 새로운 무드 음악이 되었을까", summary: "‘분위기’라는 말이 너무 자주 쓰이는 건 아닐까 걱정되지만, 이 이야기에서는 피할 수 없습니다. 휴스턴 출신 3인조 밴드 크루앙빈이 큰 인기를 얻으면서, 이제는 ‘크루앙빈 분위기’라고 불리는 음악의 하위 장르까지 생겼습니다.", fadedText: " 최근 대도시든 작은 도시든 제법 멋진 카페에 들어가 봤다면, 아마 이 분위기를 만났을 겁니다. 잔잔하고 잔향이 풍부하며 기타를 앞세운 연주곡은 리듬감 있고 편안합니다. 낯설지만 익숙하고, 듣자마자 특정한 소리의 공간을 떠올리게 합니다. 말 그대로 하나의 분위기입니다.", image: image.recordPlayer, topic: "문화", publisher: "", logo: image.wallStreetJournal, time: "" }),
};
// Keep the reference cards first, then reuse the existing article catalogue for
// the ten-card browsing example requested by the user.
export const recommendedStories = [
  news.bitcoin, news.roses, { ...news.housing, image: image.desertHouse },
  news.seats, news.dementia, news.arts, news.electric, news.travel, news.eclipse, news.tesla,
];
export const followingStories = [
  news.record, { ...news.housing, image: image.desertHouse },
  news.arts, news.travel, news.seats, news.dementia, news.electric, news.trade, news.eclipse, news.tesla,
];
export const allFeedStories = Object.values(news);
export const headlineTitles = ["부유한 민주주의 국가에서 영향력을 키우는 고령 유권자들", "‘커브 유어 엔수지애즘’의 결말은 어떻게 ‘사인펠드’를 뒤집었나", "스위스 여성들, 유럽인권재판소에서 역사적인 기후 판결을 이끌다"];
