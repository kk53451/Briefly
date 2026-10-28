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
// Fictional editorial fixtures for local browsing; these are not published reports.
const categorySamples = [
  {
    "key": "science",
    "topic": "과학",
    "rows": [
      [
        "도시의 불빛을 낮추자 돌아온 별빛… 밤하늘 지도가 달라졌다",
        "planeWindow",
        "조명 방향과 밝기를 조절한 지역에서 야간 관측 환경을 비교했습니다. 도심에서도 별을 관찰할 수 있는 공간의 조건을 살펴봅니다."
      ],
      [
        "우주 사진의 색은 누가 정할까, 관측 데이터가 이미지가 되기까지",
        "planeMoon",
        "망원경이 보낸 신호는 여러 차례의 보정 과정을 거쳐 한 장의 사진이 됩니다. 연구자와 시각화 담당자가 함께 만드는 우주 이미지의 작업실을 찾았습니다."
      ],
      [
        "배터리 다음은 저장 기술… 재생에너지의 빈 시간을 채우다",
        "tesla",
        "전력 생산이 많은 시간과 소비가 집중되는 시간 사이에는 간격이 있습니다. 다양한 에너지 저장 방식이 이 간격을 어떻게 줄이는지 비교합니다."
      ],
      [
        "꽃이 피는 시기가 달라졌다, 시민들의 기록으로 읽는 계절",
        "handsAndFlowers",
        "동네에서 촬영한 꽃 사진이 계절 변화를 관찰하는 자료로 모이고 있습니다. 오랜 기록을 같은 기준으로 비교하는 과정이 관측의 정확도를 좌우합니다."
      ],
      [
        "조용한 비행기를 향한 실험, 날개 끝의 작은 변화",
        "airlinePassengers",
        "항공기 소음을 줄이려는 연구가 기체의 세부 구조까지 이어지고 있습니다. 바람의 흐름을 바꾸는 설계와 새로운 소재의 가능성을 살펴봅니다."
      ],
      [
        "해안에 놓인 작은 센서, 바다의 변화를 실시간으로 읽다",
        "poolsideHat",
        "수온과 물결을 기록하는 관측 장비가 해안 곳곳에 설치되고 있습니다. 센서가 모은 자료를 연구 현장과 지역사회가 함께 활용하는 방식을 알아봅니다."
      ],
      [
        "과학관 밖으로 나온 실험실, 동네 도서관에서 만나는 연구자들",
        "painting",
        "연구자와 주민이 일상 속 질문을 함께 풀어보는 프로그램이 열렸습니다. 전문 장비 대신 익숙한 물건으로 원리를 설명하는 현장을 담았습니다."
      ]
    ]
  },
  {
    "key": "health",
    "topic": "건강",
    "rows": [
      [
        "잠을 줄여 만든 아침 시간, 하루의 리듬은 어떻게 달라질까",
        "silhouettePortrait",
        "기상 시간만 앞당기는 생활이 저녁의 휴식에도 영향을 주고 있습니다. 수면 시간과 일정을 함께 기록하는 사람들의 하루를 따라갔습니다."
      ],
      [
        "점심시간 20분 산책, 직장인들이 회의실 대신 공원을 찾는 이유",
        "handsAndFlowers",
        "짧은 휴식 시간을 야외에서 보내는 직장인 모임이 생겨나고 있습니다. 걷기 자체뿐 아니라 동료와 대화하는 방식에도 변화가 나타납니다."
      ],
      [
        "병원 예약부터 복약 기록까지, 가족 돌봄을 나누는 앱들",
        "tesla",
        "가족이 함께 일정을 확인하고 돌봄 정보를 공유하는 서비스가 늘고 있습니다. 편리함과 함께 개인정보 접근 범위를 정하는 문제도 중요해졌습니다."
      ],
      [
        "멀리 떠나지 않아도 쉬는 방법, 동네에서 보내는 주말",
        "poolsideHat",
        "집 근처 공원과 문화 공간을 찾아 휴일을 보내는 사람들이 있습니다. 이동 시간을 줄이고 익숙한 장소를 새롭게 즐기는 생활을 들여다봅니다."
      ],
      [
        "화면을 보는 시간이 길어진 하루, 눈의 휴식을 챙기는 사무실",
        "planeWindow",
        "업무와 여가가 모두 화면으로 이어지면서 휴식 환경에 대한 관심이 높아졌습니다. 조명과 책상 배치를 바꿔보는 사무실의 시도를 소개합니다."
      ],
      [
        "혼자 먹던 저녁에서 함께 만드는 식탁으로",
        "roses",
        "지역 주민이 모여 요리하고 식사를 나누는 공간이 문을 열었습니다. 식생활 이야기와 이웃 간 교류가 한 식탁에서 이어집니다."
      ],
      [
        "운동 기록의 숫자보다 꾸준함, 생활 체육 모임의 새로운 기준",
        "footballStadium",
        "순위 경쟁보다 참여 횟수와 지속성을 중시하는 동호회가 있습니다. 서로 다른 체력과 일정을 가진 구성원이 함께 움직이는 방법을 찾고 있습니다."
      ]
    ]
  },
  {
    "key": "world",
    "topic": "세계",
    "rows": [
      [
        "야간열차가 다시 잇는 유럽 도시들, 여행의 속도가 달라졌다",
        "planeWindow",
        "도시 중심을 연결하는 철도 여행이 새로운 선택지로 주목받고 있습니다. 이동 시간과 숙박을 함께 고려하는 여행자들의 계산법을 살펴봅니다."
      ],
      [
        "빈 사무실을 주택으로, 도심을 다시 채우려는 도시들의 실험",
        "desertHouse",
        "업무 공간 수요가 바뀌면서 오래된 사무실 건물의 활용 문제가 떠올랐습니다. 주거 공간으로 바꾸는 과정에서는 구조와 생활 기반 시설이 관건입니다."
      ],
      [
        "관광객이 늘어난 작은 마을, 주민들은 일상을 어떻게 지킬까",
        "statueOfLiberty",
        "방문객 증가가 지역 상권에 활기를 주는 동시에 생활 환경을 바꾸고 있습니다. 주민과 상인이 함께 관광의 속도를 조절하는 방법을 논의합니다."
      ],
      [
        "항공 노선이 바뀌면 물류도 움직인다, 새로운 환승 거점의 조건",
        "airlineCabin",
        "여객 수요 변화는 화물 운송 경로에도 영향을 미칩니다. 항공사와 물류 기업이 주목하는 공항의 연결망을 살펴봅니다."
      ],
      [
        "책을 빌리러 갔다가 이웃을 만나다, 세계의 열린 도서관",
        "painting",
        "도서관이 독서 공간을 넘어 모임과 배움의 장소로 넓어지고 있습니다. 건물의 개방 시간과 운영 방식이 지역의 일상에 변화를 만듭니다."
      ],
      [
        "전기차 충전소를 따라 달라지는 장거리 여행 지도",
        "sportsCar",
        "도로 주변 충전 시설이 늘면서 운전자의 휴식 장소도 바뀌고 있습니다. 충전 시간과 주변 편의시설이 새로운 이동 경로를 만듭니다."
      ],
      [
        "대도시 밖에서 일하는 사람들, 원격근무가 바꾼 지역의 풍경",
        "poolsideHat",
        "도심을 떠나 일하는 사람들이 지역의 주거와 상업 공간을 새롭게 이용하고 있습니다. 일자리와 생활 기반을 함께 준비하는 도시의 과제를 짚습니다."
      ]
    ]
  },
  {
    "key": "sports",
    "topic": "스포츠",
    "rows": [
      [
        "경기장 밖에서도 이어지는 응원, 동네 상권의 주말 풍경",
        "footballSupporters",
        "홈경기가 열리는 날이면 경기장 주변의 가게들도 분주해집니다. 팬들의 이동과 소비가 지역에 남기는 변화를 살펴봅니다."
      ],
      [
        "후반을 바꾸는 벤치의 선택, 교체 전술을 읽는 방법",
        "footballStadium",
        "선수 교체는 공격과 수비의 균형을 조정하는 중요한 순간입니다. 경기 흐름과 선수 역할을 함께 보면 벤치의 의도가 드러납니다."
      ],
      [
        "처음 공을 잡는 어른들, 퇴근 후 생활 체육 리그가 열린다",
        "football",
        "실력보다 함께 뛰는 경험을 중시하는 성인 입문 리그가 생겨나고 있습니다. 일정과 경기 규칙을 조정해 참여의 문턱을 낮췄습니다."
      ],
      [
        "가족과 찾는 야구장, 관람석의 경험이 달라진다",
        "footballSupporters",
        "경기장을 찾는 관객의 요구가 다양해지면서 관람 공간도 바뀌고 있습니다. 시야와 이동 동선, 휴식 공간을 함께 고려하는 설계를 들여다봅니다."
      ],
      [
        "작은 구장의 큰 변화, 지역 유소년 팀을 지키는 사람들",
        "footballStadium",
        "지역 팀의 훈련 공간을 꾸준히 관리하는 이들의 노력이 이어집니다. 선수 성장 뒤에서 시설과 운영을 맡는 사람들의 이야기를 전합니다."
      ],
      [
        "기록을 넘어 경기의 맥락으로, 데이터로 보는 축구의 움직임",
        "football",
        "공을 가진 시간만으로는 팀의 모든 움직임을 설명할 수 없습니다. 위치와 공간 활용을 함께 읽는 경기 분석의 방식을 알아봅니다."
      ]
    ]
  },
  {
    "key": "business",
    "topic": "경제",
    "rows": [
      [
        "구독을 줄이는 소비자들, 기업들이 다시 묻는 서비스의 가치",
        "bitcoin",
        "매달 결제하는 서비스가 늘면서 소비자는 이용 빈도를 다시 따져보고 있습니다. 기업들은 가격과 구성, 해지 경험을 함께 손보고 있습니다."
      ],
      [
        "동네 가게의 온라인 주문, 작은 사업자의 디지털 전환",
        "desertHouse",
        "소규모 매장이 주문과 재고 관리를 온라인으로 연결하고 있습니다. 도구를 도입하는 비용보다 운영 방식을 바꾸는 일이 더 큰 과제가 되기도 합니다."
      ],
      [
        "수리해서 오래 쓰는 시장, 제품 판매 이후의 사업이 커진다",
        "sportsCar",
        "제품을 고쳐 쓰거나 부품을 교체하려는 수요에 기업들이 주목하고 있습니다. 수리 접근성과 부품 공급이 서비스 경쟁력으로 이어집니다."
      ],
      [
        "출장이 달라졌다, 기업들이 이동 비용을 다시 계산하는 이유",
        "airlineCabin",
        "대면 회의와 온라인 협업을 섞는 방식이 기업의 출장 계획을 바꾸고 있습니다. 이동 횟수뿐 아니라 방문 목적과 체류 일정을 함께 조정합니다."
      ]
    ]
  },
  {
    "key": "culture",
    "topic": "문화",
    "rows": [
      [
        "오래된 극장에 다시 불이 켜졌다, 동네 영화관의 두 번째 시작",
        "painting",
        "한동안 문을 닫았던 상영 공간이 지역 프로그램과 함께 돌아왔습니다. 영화와 관객의 만남을 이어가는 운영자들의 이야기를 담았습니다."
      ],
      [
        "앨범 한 장을 끝까지 듣는 밤, 음악 감상실을 찾는 사람들",
        "recordPlayer",
        "추천 목록을 넘기는 대신 한 곡씩 집중해 듣는 공간이 생겨나고 있습니다. 좋은 음향뿐 아니라 함께 듣는 분위기가 방문의 이유가 됩니다."
      ],
      [
        "전시장을 벗어난 그림들, 일상 공간으로 들어온 예술",
        "handsAndFlowers",
        "카페와 공원, 빈 상가가 새로운 전시 장소로 쓰이고 있습니다. 작품을 만나는 방식이 달라지며 관객의 범위도 넓어집니다."
      ],
      [
        "독립서점의 서가는 어떻게 만들어질까, 책을 고르는 사람들",
        "roses",
        "작은 서점의 책 배치에는 운영자의 관심과 독자의 반응이 함께 담깁니다. 한 권을 소개하는 말과 모임이 서점의 개성을 만들어갑니다."
      ]
    ]
  }
]
  .flatMap(group => group.rows.map(([title, imageKey, summary], index) => story({
    id: `sample-${group.key}-${index + 1}`, node: `mock-${group.key}-${index + 1}`,
    title, summary, image: image[imageKey as keyof typeof image], topic: group.topic,
    publisher: "Briefly", logo: image.earth, time: `10:${String(56 - index * 7).padStart(2, "0")}`,
  })));

export const categoryStories: Record<string, FeedStory[]> = {
  hot: [news.seats, news.housing, news.dementia, news.eclipse, news.trade, news.arts, news.electric, news.travel],
  recent: [news.trade, news.eclipse, { ...news.housing, logo: image.bbc, publisher: "BBC", time: "5:02" }, news.electric, news.arts, news.travel, news.tesla, news.dementia],
  science: [news.eclipse, ...categorySamples.filter(item => item.topic === "과학")],
  health: [news.dementia, ...categorySamples.filter(item => item.topic === "건강")],
  world: [news.tesla, ...categorySamples.filter(item => item.topic === "세계")],
  sports: [news.padel, news.mercedes, ...categorySamples.filter(item => item.topic === "스포츠")],
  business: [news.trade, news.housing, news.electric, news.bitcoin, ...categorySamples.filter(item => item.topic === "경제")],
  culture: [news.arts, news.record, news.travel, news.seats, ...categorySamples.filter(item => item.topic === "문화")],
};
export const allFeedStories = [...Object.values(news), ...categorySamples];
export const headlineTitles = ["부유한 민주주의 국가에서 영향력을 키우는 고령 유권자들", "‘커브 유어 엔수지애즘’의 결말은 어떻게 ‘사인펠드’를 뒤집었나", "스위스 여성들, 유럽인권재판소에서 역사적인 기후 판결을 이끌다"];
