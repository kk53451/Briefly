package kr.briefly.app

internal data class AccountItem(val id: String, val name: String, val file: String)

internal val accountTopics =
    listOf(
        AccountItem("business", "비즈니스", "briefcase.png"),
        AccountItem("culture", "엔터테인먼트", "hand-horns.png"),
        AccountItem("sport", "스포츠", "football.png"),
        AccountItem("science", "과학", "microscope.png"),
        AccountItem("health", "건강", "heart.png"),
        AccountItem("food", "요리", "poultry-leg.png"),
        AccountItem("style", "패션", "dress.png"),
        AccountItem("science-extra", "과학", "microscope.png"),
        AccountItem("law", "법률", "scroll.png"),
        AccountItem("life", "라이프", "beach.png"),
    )
internal val accountPublishers =
    listOf(
        AccountItem("cbs", "CBS 뉴스", "cbs-news.png"),
        AccountItem("nyt", "뉴욕타임스", "new-york-times.png"),
        AccountItem("guardian", "가디언", "the-guardian.png"),
        AccountItem("cnn", "CNN", "cnn.png"),
        AccountItem("cnbc", "CNBC", "cnbc.png"),
        AccountItem("post", "워싱턴포스트", "washington-post.png"),
        AccountItem("wsj", "월스트리트저널", "wall-street-journal.png"),
        AccountItem("fox", "폭스 뉴스", "fox-news.png"),
        AccountItem("bbc", "BBC 뉴스", "bbc-news.png"),
    )
